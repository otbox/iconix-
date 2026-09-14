use std::sync::{Arc, Mutex};
use tauri::Manager;
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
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

    // Catch Ctrl+C / SIGTERM (e.g. stopping `tauri dev` from a terminal) so the
    // sidecar doesn't outlive the app and hold onto its port. A SIGKILL can
    // never be intercepted by any process, so that path still leaks the child.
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
            let db_path = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data dir")
                .join("pdv-local.sqlite");
            std::fs::create_dir_all(db_path.parent().unwrap())
                .expect("failed to create app data dir");

            let (mut rx, child) = app
                .shell()
                .sidecar("pdv-local-api")
                .expect("failed to create pdv-local-api sidecar command")
                .current_dir(resource_dir)
                .args([main_js.to_string_lossy().to_string()])
                .env("LOCAL_DB_PATH", db_path.to_string_lossy().to_string())
                .spawn()
                .expect("failed to spawn pdv-local-api sidecar");

            tauri::async_runtime::spawn(async move {
                while let Some(event) = rx.recv().await {
                    match event {
                        CommandEvent::Stdout(line) | CommandEvent::Stderr(line) => {
                            eprint!("[pdv-local-api] {}", String::from_utf8_lossy(&line));
                        }
                        CommandEvent::Error(err) => {
                            eprintln!("[pdv-local-api] spawn error: {err}");
                        }
                        CommandEvent::Terminated(payload) => {
                            eprintln!("[pdv-local-api] exited: {payload:?}");
                        }
                        _ => {}
                    }
                }
            });

            app.state::<LocalApiProcess>().0.lock().unwrap().replace(child);

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|app_handle, event| {
        // On macOS, quitting via the Dock menu / Cmd+Q goes through AppKit's
        // `terminate:`, which calls `exit()` directly and never reaches
        // `RunEvent::Exit` (that one only fires when the event loop unwinds
        // naturally, e.g. after closing the window). `ExitRequested` fires
        // earlier, before that raw exit, so it catches both paths.
        match event {
            tauri::RunEvent::Exit | tauri::RunEvent::ExitRequested { .. } => {
                kill_local_api(&app_handle.state::<LocalApiProcess>().0);
            }
            _ => {}
        }
    });
}
