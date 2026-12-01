// Deixa o Águias Online instalável no celular/computador (mesmo esquema do app
// Agro Pet): registra o service worker, mostra o botão "Instalar app" no topo
// (Android/Chrome/Edge) e uma dica de como instalar no iPhone (Safari não tem botão).
(function () {
  "use strict";
  const CHAVE_DICA = "aguias_dica_ios_fechada";
  const instalado = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const botao = document.getElementById("btn-instalar");
  let pedido = null;

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  window.addEventListener("beforeinstallprompt", (ev) => {
    ev.preventDefault(); // guarda o pedido e mostra o nosso botão
    pedido = ev;
    if (botao && !instalado) botao.hidden = false;
  });

  if (botao) {
    botao.addEventListener("click", async () => {
      if (!pedido) return;
      pedido.prompt();
      await pedido.userChoice.catch(() => {});
      pedido = null;
      botao.hidden = true;
    });
  }

  window.addEventListener("appinstalled", () => {
    if (botao) botao.hidden = true;
    const aviso = document.getElementById("aviso");
    if (aviso) {
      aviso.textContent = "App instalado! Procure a águia na tela inicial.";
      aviso.hidden = false;
      setTimeout(() => { aviso.hidden = true; }, 5000);
    }
  });

  // iPhone/iPad: o Safari não tem botão de instalar, então ensina o caminho
  const ehIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let fechada = false;
  try { fechada = localStorage.getItem(CHAVE_DICA) === "1"; } catch (e) { /* sem storage */ }
  if (ehIOS && !instalado && !fechada) {
    const dica = document.createElement("div");
    dica.className = "dica-ios";
    dica.innerHTML = '<span>📲 Instale o app: toque em <b>Compartilhar</b> ⬆︎ e depois em <b>Adicionar à Tela de Início</b>.</span>' +
      '<button type="button" aria-label="Fechar dica">✕</button>';
    dica.querySelector("button").onclick = () => {
      dica.remove();
      try { localStorage.setItem(CHAVE_DICA, "1"); } catch (e) { /* ok */ }
    };
    document.querySelector(".cabecalho").insertAdjacentElement("afterend", dica);
  }
})();
