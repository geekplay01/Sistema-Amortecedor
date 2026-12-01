/* Update 16 · enquanto o app reinicia (o servidor some por alguns segundos), quem abrir ou atualizar uma página vê «Reiniciando o Shock Data…»
   em vez do erro do navegador; a página tenta de novo a cada 2 s e abre sozinha quando o app volta (aí pede login de novo: a sessão cai no reinício).
   Só intercepta a navegação; o resto vai direto à rede. Funciona onde o navegador permite service worker (no PC, pelo localhost). Nada é guardado em cache. */
const PAGINA = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Reiniciando · PERFECT Shock Data</title><style>
html,body{margin:0;height:100%}body{display:grid;place-items:center;background:radial-gradient(120% 90% at 20% 10%,#2A3A6B 0%,#202D56 45%,#16204A 100%);color:#fff;font:15px/1.5 "Segoe UI",system-ui,sans-serif}
.c{display:flex;flex-direction:column;align-items:center;gap:18px;padding:24px;text-align:center}
.f{display:flex;gap:7px;transform:skewX(-22deg)}.f i{display:block;width:12px;height:44px;border-radius:3px;animation:b 1s ease-in-out infinite}
.f i:nth-child(1){background:#64C4E9}.f i:nth-child(2){background:#E72B3B;animation-delay:.12s}.f i:nth-child(3){background:#F6A019;animation-delay:.24s}.f i:nth-child(4){background:#fff;opacity:.85;animation-delay:.36s}
@keyframes b{0%,100%{transform:scaleY(.45);opacity:.6}50%{transform:scaleY(1);opacity:1}}
@media (prefers-reduced-motion:reduce){.f i{animation:none}}
b{font:600 24px "Segoe UI Semibold","Segoe UI",sans-serif}span{color:rgb(255 255 255/.72)}</style></head>
<body><div class="c" role="status" aria-live="polite"><div class="f" aria-hidden="true"><i></i><i></i><i></i><i></i></div><b>Reiniciando o Shock Data…</b><span>A página abre sozinha quando o sistema voltar.</span></div>
<script>(function t(){fetch("/login",{cache:"no-store"}).then(function(r){if(r.ok)location.reload();else setTimeout(t,2000)}).catch(function(){setTimeout(t,2000)})})();</script></body></html>`;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => new Response(PAGINA, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } })));
});
