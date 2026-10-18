// Quem está usando o ERP: o topo da moldura mostra estes dados em todas as
// páginas.

export interface User {
  name: string; // ex.: "Sergio"
  role: string; // perfil, como aparece no topo: "Administrador"
}

// Resposta do login e do refresh. O refresh token não aparece aqui: ele fica
// num cookie httpOnly, que o JavaScript da página não lê.
export interface AuthSession {
  accessToken: string;
  user: User;
}
