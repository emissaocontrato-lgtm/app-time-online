// Configuracao publica do App do Time Online.
// Tudo aqui pode ficar no GitHub: a chave "publishable" e feita pra ir no
// navegador (quem protege os dados sao as regras RLS do banco). A chave
// SECRETA nunca entra aqui - ela fica so no cofre do PC (ponte).
window.APP_CONFIG = {
  supabaseUrl: "https://xcqsdwlhvwbymubcamea.supabase.co",
  supabaseKey: "sb_publishable_EX7Nrbza18NkpX4DR8l7Ug__UoJq8x_",
  // Login Google para "Enviar gravacao". Client "App Time Online (web)" do
  // projeto Google Cloud ldp-automacao-planilhas, tela de consentimento EXTERNA em modo teste: so entra quem estiver na lista de
  // "Usuarios de teste" (Google Auth Platform > Publico). Origens liberadas:
  // https://emissaocontrato-lgtm.github.io e http://localhost:8766. Nao e segredo.
  googleClientId: "822154171753-0p1s10fff38p9837n0a89hfvhnbfh2eb.apps.googleusercontent.com",
};
