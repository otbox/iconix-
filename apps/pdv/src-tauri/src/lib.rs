use std::fs::OpenOptions;
use std::io::Write;
use std::path::Path;
use std::sync::{Arc, Mutex};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::Manager;
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

/// Anexa uma linha ao log do sidecar. O arquivo fica em `app_data_dir`, ao
/// lado do banco: `%APPDATA%\com.iconix.pdv\sidecar.log` no Windows. Sem isso,
/// quando o sidecar não sobe só resta o banner "Serviço local fora do ar",
/// sem indicar se ele não foi iniciado, se encerrou ou se recusou a porta.
fn log_sidecar(path: &Path, message: &str) {
    if let Ok(mut file) = OpenOptions::new().create(true).append(true).open(path) {
        let _ = writeln!(file, "{message}");
    }
}

fn now_millis() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_millis())
        .unwrap_or_default()
}

struct LocalApiProcess(Arc<Mutex<Option<CommandChild>>>);

fn kill_local_api(local_api: &Mutex<Option<CommandChild>>) {
    if let Some(child) = local_api.lock().unwrap().take() {
        let _ = child.kill();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let local_api: Arc<Mutex<Option<CommandChild>>> = Arc::new(Mutex::new(None));

    // Captura Ctrl+C / SIGTERM (ex: parar `tauri dev` pelo terminal) para que
    // o sidecar não sobreviva ao app e fique preso na porta. Um SIGKILL nunca
    // pode ser interceptado por nenhum processo, então esse caminho ainda
    // deixa o processo filho vazando.
    {
        let local_api = local_api.clone();
        ctrlc::set_handler(move || {
            kill_local_api(&local_api);
            std::process::exit(0);
        })
        .expect("failed to set Ctrl+C handler");
    }

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .manage(LocalApiProcess(local_api))
        .invoke_handler(tauri::generate_handler![greet])
        .setup(|app| {
            let resource_dir = app
                .path()
                .resource_dir()
                .expect("failed to resolve resource dir")
                .join("resources/pdv-local-api");
            let main_js = resource_dir.join("dist/main.js");
            let data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data dir");
            std::fs::create_dir_all(&data_dir).expect("failed to create app data dir");
            let db_path = data_dir.join("pdv-local.sqlite");
            let log_path = data_dir.join("sidecar.log");
            let sidecar_exe = std::env::current_exe().ok().and_then(|exe| {
                exe.parent().map(|dir| {
                    dir.join(format!(
                        "pdv-local-api{}",
                        std::env::consts::EXE_SUFFIX
                    ))
                })
            });

            log_sidecar(
                &log_path,
                &format!("\n=== launch {} ===", now_millis()),
            );
            log_sidecar(
                &log_path,
                &format!(
                    "resource_dir={} exists={}",
                    resource_dir.display(),
                    resource_dir.is_dir()
                ),
            );
            log_sidecar(
                &log_path,
                &format!("main.js={} exists={}", main_js.display(), main_js.is_file()),
            );
            log_sidecar(
                &log_path,
                &format!(
                    "sidecar={} exists={}",
                    sidecar_exe
                        .as_deref()
                        .map(|path| path.display().to_string())
                        .unwrap_or_else(|| "(desconhecido)".into()),
                    sidecar_exe.as_deref().is_some_and(Path::is_file)
                ),
            );
            log_sidecar(
                &log_path,
                &format!(
                    "db={} PORT={:?} PDV_LOCAL_API_PORT={:?}",
                    db_path.display(),
                    std::env::var("PORT").ok(),
                    std::env::var("PDV_LOCAL_API_PORT").ok()
                ),
            );

            let spawned = app
                .shell()
                .sidecar("pdv-local-api")
                .expect("failed to create pdv-local-api sidecar command")
                .current_dir(resource_dir)
                .args([main_js.to_string_lossy().to_string()])
                .env("LOCAL_DB_PATH", db_path.to_string_lossy().to_string())
                .spawn();

            match spawned {
                Ok((mut rx, child)) => {
                    let log_path = log_path.clone();
                    tauri::async_runtime::spawn(async move {
                        while let Some(event) = rx.recv().await {
                            match event {
                                CommandEvent::Stdout(line) | CommandEvent::Stderr(line) => {
                                    let text = String::from_utf8_lossy(&line);
                                    log_sidecar(&log_path, &format!("[sidecar] {}", text.trim_end()));
                                    eprint!("[pdv-local-api] {text}");
                                }
                                CommandEvent::Error(err) => {
                                    log_sidecar(&log_path, &format!("[sidecar] erro: {err}"));
                                    eprintln!("[pdv-local-api] spawn error: {err}");
                                }
                                CommandEvent::Terminated(payload) => {
                                    log_sidecar(
                                        &log_path,
                                        &format!(
                                            "[sidecar] encerrou: code={:?} signal={:?}",
                                            payload.code, payload.signal
                                        ),
                                    );
                                    eprintln!("[pdv-local-api] exited: {payload:?}");
                                }
                                _ => {}
                            }
                        }
                    });
                    app.state::<LocalApiProcess>()
                        .0
                        .lock()
                        .unwrap()
                        .replace(child);
                }
                // Não derruba o app: a janela abre e o banner avisa que as
                // vendas ficam só neste computador. O motivo vai para o log.
                Err(err) => {
                    log_sidecar(
                        &log_path,
                        &format!("[sidecar] FALHA ao iniciar: {err}"),
                    );
                    eprintln!("[pdv-local-api] failed to start: {err}");
                }
            }

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|app_handle, event| {
        // No macOS, sair pelo menu do Dock / Cmd+Q passa pelo `terminate:` do
        // AppKit, que chama `exit()` diretamente e nunca chega no
        // `RunEvent::Exit` (esse só dispara quando o event loop termina
        // naturalmente, ex: depois de fechar a janela). `ExitRequested`
        // dispara antes, antes desse exit bruto, então cobre os dois casos.
        match event {
            tauri::RunEvent::Exit | tauri::RunEvent::ExitRequested { .. } => {
                kill_local_api(&app_handle.state::<LocalApiProcess>().0);
            }
            _ => {}
        }
    });
}
