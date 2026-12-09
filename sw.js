// Service worker do Águias Online: deixa o app instalável e guarda a parte visual
// no aparelho. Estratégia "rede primeiro" (igual ao app Agro Pet): com internet,
// sempre pega a versão mais nova (atualização chega na hora); sem internet, usa a
// cópia guardada. Chamadas para fora (Supabase, Google) passam direto, sem cache.

const VERSAO = "aguias-online-v2";
const ARQUIVOS = [
  "./", "./index.html", "./estilo.css", "./config.js", "./demo.js", "./app.js", "./pwa.js",
  "./manifest.json", "./icones/aguia-64.png", "./icones/aguia-192.png", "./icones/aguia-512.png",
  "./icones/aguia-apple.png", "./icones/aguia-maskable-512.png", "./icones/aguia-topo.webp",
];

self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  ev.respondWith(
    // "no-cache": sempre confere com o servidor (nunca usa cópia velha do navegador)
    fetch(req.url, { cache: "no-cache", credentials: "same-origin" })
      .then((resp) => {
        if (resp.ok) {
          const copia = resp.clone();
          caches.open(VERSAO).then((c) => c.put(req, copia));
        }
        return resp;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then((r) => r || (req.mode === "navigate" ? caches.match("./index.html") : undefined)))
  );
});

// Avisos no celular (09/12/2026): a ponte do PC manda {titulo, texto, tela, tag};
// tocar no aviso abre (ou traz pra frente) o app já na tela certa.
self.addEventListener("push", (ev) => {
  let d = {};
  try { d = ev.data ? ev.data.json() : {}; } catch (e) { d = { texto: ev.data ? ev.data.text() : "" }; }
  ev.waitUntil(self.registration.showNotification(d.titulo || "Águias Online", {
    body: d.texto || "Você tem novidades no app.",
    icon: "./icones/aguia-192.png",
    badge: "./icones/aguia-64.png",
    tag: d.tag || "aguias-online",
    renotify: true,
    data: { tela: d.tela || "" },
  }));
});

self.addEventListener("notificationclick", (ev) => {
  ev.notification.close();
  const tela = (ev.notification.data && ev.notification.data.tela) || "";
  const alvo = new URL("./" + (tela ? "?tela=" + encodeURIComponent(tela) : ""), self.registration.scope).href;
  ev.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((abertas) => {
    for (const c of abertas) {
      if (c.url.startsWith(self.registration.scope) && "focus" in c) {
        return c.focus().then((w) => (w && "navigate" in w ? w.navigate(alvo) : w));
      }
    }
    return self.clients.openWindow(alvo);
  }));
});
