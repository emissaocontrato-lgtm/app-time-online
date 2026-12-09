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
  // Chave PUBLICA (RSA-OAEP) para cifrar a senha do Deep de cada pessoa no
  // proprio aparelho. A privada so existe no PC da ponte (DPAPI,
  // APP_ONLINE_DEEP_CHAVE). Nao e segredo.
  deepChavePublica: "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAs/189sPwhIyH97gOGts8E5gQQIbgZ/JjebABKiSmJWUAbtUP1Cimhrw5evvEBRA12HBw8DxEc5i3NLXnwAksNeziHpuNAruq0Scbx5cfpzQ5nEn4V/7Ys2Cagg//R1q6cOBUVD5bfDUQ1e+/pY1SazzYbmW1hVAf6OFSKcQ8H/ANVwAQLtiAh+V2WabenF4xqkX8k2L/h6dhRJU4f8bm0h76eonxw4Pi7hIRolkXz87fWe49Paf8WKvuFloh1FhJdlJHIICWIanKREsOfxnlFLZRCE70/lERWPLF/eeckEUCUDbCXeyXbltYzt9nQOhEgwHbXq6RqkIqFJKe7FGsbQIDAQAB",
  // Chave PUBLICA (VAPID) dos avisos no celular. A privada so existe no PC da
  // ponte (cofre do Windows, APP_ONLINE_VAPID). Nao e segredo.
  vapidPublica: "BDPgRqVtpq7nvAAU3sM_WQwA2v1fCFjzOu7Gep7PFMilisF-V2QH5mTL6iZ3JPeDNbMH0RijD4ty6eH0YiHSa1c",
  googleClientId:"822154171753-0p1s10fff38p9837n0a89hfvhnbfh2eb.apps.googleusercontent.com",
};
