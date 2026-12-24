// 설치 단추와 인터넷 없이 열기
const b = document.getElementById('goIn'); let ask = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; b.hidden = false; });
addEventListener('appinstalled', () => { b.hidden = true; ask = null; });
b.onclick = async () => { if (!ask) return; const q = ask; ask = null; b.hidden = true; await q.prompt(); };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(async () => { // 처음 열 때 이미 받은 글꼴도 저장해 둔다
  await document.fonts.ready; const c = await caches.open('sro-lib-1');
  for (const { name } of performance.getEntriesByType('resource')) if (name.startsWith('https://cdn.jsdelivr.net/') && !await c.match(name)) await c.add(new Request(name, { mode:'cors' })).catch(() => {});
}).catch(() => {});
