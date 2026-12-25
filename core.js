// 에스로 차콜온돌 깔기 규칙. 단위는 mm, 한 칸은 하판 돌기 하나 간격(151.5mm).
export const P = 151.5;
export const LOW = [[4,2,'온장 60×30'],[4,1,'길게 반 60×15'],[2,2,'반 30×30'],[2,1,'반의 반 30×15'],[1,1,'조각 15×15']];
export const TERM = [4,2,'터미널 60×30','t'], TERMUP = [2,2,'터미널 30×30','t']; // 분배기 앞에만 놓는 판
export const UP = [[2,2,'온장 30×30'],[2,1,'반 30×15'],[1,1,'반의 반 15×15']];
export const ROLLS = { water:[60,80,100], elec:[10,20,40,60,70,80,100,120] };
export const WATT = 25; // 전열선 1m 발열량(홈페이지 표: 1평 20m 500W)
export const LIMIT = { m:100, area:15.2 };
export const ZONE = 8;
export const key = (i, j) => i + ',' + j;
export const DIR = [[1,0],[0,1],[-1,0],[0,-1]];

export function polyArea(p){ let s = 0; p.forEach((a, i) => { const b = p[(i+1) % p.length]; s += a[0]*b[1] - b[0]*a[1]; }); return Math.abs(s) / 2; }
export function inPoly(p, x, y){
  let c = false;
  for (let i = 0, j = p.length-1; i < p.length; j = i++) {
    const [xi, yi] = p[i], [xj, yj] = p[j];
    if ((yi > y) !== (yj > y) && x < (xj-xi)*(y-yi)/(yj-yi) + xi) c = !c;
  }
  return c;
}
function segBox(a, b, x0, y0, x1, y1){ // 선분이 네모 안을 지나가나
  let t0 = 0, t1 = 1; const dx = b[0]-a[0], dy = b[1]-a[1];
  for (const [p, q] of [[-dx, a[0]-x0],[dx, x1-a[0]],[-dy, a[1]-y0],[dy, y1-a[1]]]) {
    if (p === 0) { if (q <= 0) return false; } else { const r = q/p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); }
  }
  return t0 < t1;
}
export function clip(poly, x0, y0, x1, y1){
  let out = poly;
  for (const [ax, v, s] of [[0,x0,1],[0,x1,-1],[1,y0,1],[1,y1,-1]]) {
    const inp = out; out = [];
    inp.forEach((a, i) => {
      const b = inp[(i+1) % inp.length], ia = (a[ax]-v)*s >= 0, ib = (b[ax]-v)*s >= 0;
      if (ia) out.push(a);
      if (ia !== ib) { const t = (v-a[ax])/(b[ax]-a[ax]); out.push([a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t]); }
    });
    if (!out.length) return out;
  }
  return out;
}
// 하판이 가장 많이 들어가는 자리를 찾고, 남는 틈은 사방으로 나눈다
export function makeGrid(poly){
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
  const mx = Math.min(...xs), my = Math.min(...ys), W = Math.max(...xs)-mx, H = Math.max(...ys)-my;
  const nx = Math.floor(W/P)+1, ny = Math.floor(H/P)+1, e = 1;
  const ok = (ox, oy, i, j) => {
    const x0 = ox+i*P+e, y0 = oy+j*P+e, x1 = x0+P-2*e, y1 = y0+P-2*e;
    if (!inPoly(poly, (x0+x1)/2, (y0+y1)/2)) return false;
    for (let k = 0; k < poly.length; k++) if (segBox(poly[k], poly[(k+1) % poly.length], x0, y0, x1, y1)) return false;
    return true;
  };
  const N = 24, cand = []; let best = -1;
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
    let n = 0; const ox = mx + a*P/N, oy = my + b*P/N;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (ok(ox, oy, i, j)) n++;
    if (n > best) { best = n; cand.length = 0; }
    if (n === best) cand.push([a, b]);
  }
  const med = v => { const s = [...new Set(v)].sort((p, q) => p-q); return s[Math.floor((s.length-1)/2)]; };
  const a = med(cand.map(c => c[0])), b = med(cand.filter(c => c[0] === a).map(c => c[1]));
  const ox = mx + a*P/N, oy = my + b*P/N, cells = [], mask = new Set(), gaps = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (ok(ox, oy, i, j)) { mask.add(key(i, j)); cells.push([i, j]); }
  for (let j = -1; j <= ny; j++) for (let i = -1; i <= nx; i++) if (!mask.has(key(i, j))) {
    const c = clip(poly, ox+i*P, oy+j*P, ox+(i+1)*P, oy+(j+1)*P);
    if (c.length > 2 && polyArea(c) > 30) gaps.push({ i, j, k:key(i, j), poly:c, area:polyArea(c) });
  }
  return { ox, oy, nx, ny, mask, cells, gaps, area:polyArea(poly), poly, cx:i => ox+(i+.5)*P, cy:j => oy+(j+.5)*P,
    at:(x, y) => [Math.floor((x-ox)/P), Math.floor((y-oy)/P)] };
}
export function occ(list){ const m = new Map(); list.forEach((p, n) => { for (let b = 0; b < p[3]; b++) for (let a = 0; a < p[2]; a++) m.set(key(p[0]+a, p[1]+b), n); }); return m; }
export function cellsOf(p){ const r = []; for (let b = 0; b < p[3]; b++) for (let a = 0; a < p[2]; a++) r.push(key(p[0]+a, p[1]+b)); return r; }
export function fits(p, can, used){ return cellsOf(p).every(k => can.has(k) && !used.has(k)); }

function fillWith(kinds, can, used, ax, ay, rot, nx, ny, brick){
  const u = new Set(used), out = [];
  const put = p => { if (!fits(p, can, u)) return; cellsOf(p).forEach(k => u.add(k)); out.push(p); };
  const [w, h] = rot ? [kinds[0][1], kinds[0][0]] : kinds[0];
  for (let j = ay-h; j < ny; j += h) for (let i = ax-w; i < nx; i += w) put([i, j, w, h]);
  for (const [a, b] of kinds) for (const [w2, h2] of a === b ? [[a, b]] : rot ? [[b, a],[a, b]] : [[a, b],[b, a]])
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) put([i, j, w2, h2]);
  return out;
}
// 좋은 순서로 늘어놓되 똑같은 모양은 한 번만
const ranked = A => { const K = new Set(); return A.map((q, i) => [...q, i]).sort((a, b) => a[0]-b[0] || a[2]-b[2]).map(q => q[1]).filter(o => { const k = o.map(p => p.join()).sort().join('|'); return !K.has(k) && K.add(k); }); };
export const autoLower = (g, have) => autoLowers(g, have)[0];
export function autoLowers(g, have){
  const used = new Set(occ(have).keys()), A = [];
  for (const rot of [0, 1]) for (let ay = 0; ay < (rot ? 4 : 2); ay++) for (let ax = 0; ax < (rot ? 2 : 4); ax++) {
    const o = fillWith(LOW, g.mask, used, ax, ay, rot, g.nx, g.ny), s = sheets(o, 'low').n*10 + o.length;
    A.push([s, o]);
  }
  return ranked(A);
}
export function seamsOf(list){ const m = occ(list), s = new Set();
  for (const [k, n] of m) { const [i, j] = k.split(',').map(Number);
    if (m.has(key(i+1, j)) && m.get(key(i+1, j)) !== n) s.add('v'+k);
    if (m.has(key(i, j+1)) && m.get(key(i, j+1)) !== n) s.add('h'+k); }
  return s; }
export const autoUpper = (g, low, have) => autoUppers(g, low, have)[0];
export function autoUppers(g, low, have){
  const tl = low.filter(p => p[4]), tc = new Set(occ(tl).keys()), can = new Set([...occ(low).keys()].filter(k => !tc.has(k))), used = new Set(occ(have).keys()), ls = seamsOf(low), A = [];
  const tu = tl.flatMap(termHalves).filter(p => !cellsOf(p).some(k => used.has(k)));
  for (let ay = 0; ay < 2; ay++) for (let ax = 0; ax < 2; ax++) {
    const o = fillWith(UP, can, used, ax, ay, 0, g.nx, g.ny); let hit = 0;
    for (const x of seamsOf([...have, ...o])) if (ls.has(x)) hit++;
    const s = hit*2 + sheets(o, 'up').n; // 이음매를 덮는 것이 먼저
    A.push([s, o]);
  }
  return ranked(A).map(o => [...tu, ...o]);
}
// 자른 조각은 다시 쓴다고 보고 온장 수를 센다
export function sheets(list, kind){
  list = list.filter(p => !p[4]);
  const c = {}; list.forEach(p => { const a = Math.max(p[2], p[3]), b = Math.min(p[2], p[3]); c[a+'x'+b] = (c[a+'x'+b] || 0) + 1; });
  const g = k => c[k] || 0;
  if (kind === 'up') { const h = g('2x1') + Math.ceil(g('1x1')/2); return { n:g('2x2') + Math.ceil(h/2), full:g('2x2'), cut:g('2x1')+g('1x1'), c }; }
  const h4 = g('4x1'), h2 = g('2x2'), q = g('2x1') + Math.ceil(g('1x1')/2);
  const n = Math.ceil(h4/2) + Math.ceil(h2/2), spare = 2*(h4%2) + 2*(h2%2);
  return { n:g('4x2') + n + Math.ceil(Math.max(0, q-spare)/4), full:g('4x2'), cut:h4+h2+g('2x1')+g('1x1'), c };
}
// ── 터미널 판: 분배기에서 온 관 열 가닥(다섯 줄)이 모여 들어와 옆으로 넷씩, 앞으로 둘 갈라진다 ──
export const termHalves = p => p[2] > p[3] ? [[p[0], p[1], 2, 2, 't'],[p[0]+2, p[1], 2, 2, 't']] : [[p[0], p[1], 2, 2, 't'],[p[0], p[1]+2, 2, 2, 't']];
const face = dev => { const x = Math.round(dev.nx), z = Math.round(dev.nz); return Math.abs(dev.nx-x)+Math.abs(dev.nz-z) < .02 ? [x, z] : null; };
export function exits(T, dev){ const [nx, nz] = face(dev), tx = -nz, tz = nx, i0 = nx < 0 || tx < 0 ? T[0]+T[2]-1 : T[0], j0 = nz < 0 || tz < 0 ? T[1]+T[3]-1 : T[1];
  const at = (s, q) => [i0+nx*s+tx*q, j0+nz*s+tz*q], r = [];
  for (let n = 0; n < 10; n++) { const a = n < 4 ? [n, -1, n, 0] : n < 6 ? [4, n-4, 3, n-4] : [9-n, 2, 9-n, 1], [i, j] = at(a[0], a[1]); r.push({ i, j, lane:n, in:at(a[2], a[3]) }); }
  return r; }
export function termSpot(g, dev){ // 분배기 바로 앞 자리. 옆으로 한 칸까지 옮겨서 하판이 가장 잘 맞는 곳
  const f = face(dev); if (!f) return null; const [nx, nz] = f; let best = null, bs = -1e9;
  const c0 = nx ? (dev.z-g.oy)/P-1 : (dev.x-g.ox)/P-1;
  for (let c = Math.ceil(c0-1.01); c <= c0+1.01; c++) for (let k = 0; k < 2; k++) {
    const w = nx ? (dev.x-g.ox)/P : (dev.z-g.oy)/P, a = (nx || nz) > 0 ? Math.ceil(w-.02)+k : Math.floor(w+.02)-4-k, T = nx ? [a, c, 4, 2, 't'] : [c, a, 2, 4, 't'];
    if (!cellsOf(T).every(q => g.mask.has(q))) continue; let n = 0;
    for (let j = (T[1]%2+2)%2-2; j < g.ny; j += 2) for (let i = (T[0]%2+2)%2-2; i < g.nx; i += 2) if (g.mask.has(key(i, j)) && g.mask.has(key(i+1, j)) && g.mask.has(key(i, j+1)) && g.mask.has(key(i+1, j+1))) n++;
    const s = n*.35 + exits(T, dev).filter(e => g.mask.has(key(e.i, e.j))).length*2 - Math.abs(c-c0)*3 - k*50; if (s > bs) { bs = s; best = T; } }
  return best; }
export function terminalOf(g, low, dev){ const f = dev && face(dev); if (!f) return null; const [nx, nz] = f;
  return low.find(p => { if (!p[4] || (nx ? p[2] !== 4 : p[3] !== 4)) return false; const x = g.ox+(p[0]+p[2]/2)*P-dev.x, z = g.oy+(p[1]+p[3]/2)*P-dev.z, de = x*nx+z*nz-2*P; return de > -5 && de < 2.2*P && Math.abs(-x*nz+z*nx) < 1.6*P; }) || null; }
// 분배기(조절기) 앞에서 배관이 시작하고 끝날 수 있는 칸
export function zone(g, can, dev){
  if (dev.term) return new Map(exits(dev.term, dev).filter(e => can.has(key(e.i, e.j))).map(e => [key(e.i, e.j), e]));
  const r = new Map(), tx = -dev.nz, tz = dev.nx;
  for (const [i, j] of g.cells) { if (!can.has(key(i, j))) continue;
    const dx = g.cx(i)-dev.x, dz = g.cy(j)-dev.z, al = dx*tx+dz*tz, de = dx*dev.nx+dz*dev.nz, n = Math.round(al/P);
    if (de < 0 || de > 3*P || Math.abs(al) > (ZONE+.5)*P) continue;
    const o = r.get(n); if (!o || de < o.de) r.set(n, { i, j, al, de }); }
  return new Map([...r.values()].map(c => [key(c.i, c.j), c]));
}
export function lead(g, dev, n){ const dx = g.cx(n[0])-dev.x, dz = g.cy(n[1])-dev.z; return Math.abs(dx)+Math.abs(dz)+300; }
export function pipeLen(g, dev, nodes, closed){ // m
  if (!nodes.length) return 0; let s = (nodes.length-1)*P; const cold = dev && dev.t === 'elec';
  for (let k = 1; k < nodes.length-1; k++) if ((nodes[k][0]-nodes[k-1][0]) !== (nodes[k+1][0]-nodes[k][0]) || (nodes[k][1]-nodes[k-1][1]) !== (nodes[k+1][1]-nodes[k][1])) s -= (2-Math.PI/2)*P/2;
  if (cold) return s/1000; // 조절기까지는 검은 전원선이라 전열선 길이에 안 들어간다
  s += lead(g, dev, nodes[0]); if (closed) s += lead(g, dev, nodes[nodes.length-1]);
  return s/1000;
}
export function runs(nodes){ // [{d,n,from,to}]
  const r = [];
  for (let k = 1; k < nodes.length; k++) { const d = DIR.findIndex(([a, b]) => a === nodes[k][0]-nodes[k-1][0] && b === nodes[k][1]-nodes[k-1][1]);
    const l = r[r.length-1]; if (l && l.d === d) { l.n++; l.to = k; } else r.push({ d, n:1, from:k-1, to:k }); }
  return r;
}
// 곧게 가거나 한 번만 꺾어서 갈 수 있는 길
export function reach(from, to, free){
  const walk = (a, b) => { const o = [], sx = Math.sign(b[0]-a[0]), sy = Math.sign(b[1]-a[1]); let [x, y] = a;
    while (x !== b[0] || y !== b[1]) { x += sx; y += sy; if (!free(x, y)) return null; o.push([x, y]); } return o; };
  if (from[0] === to[0] || from[1] === to[1]) return walk(from, to);
  let best = null;
  for (const m of [[to[0], from[1]],[from[0], to[1]]]) { const a = walk(from, m), b = a && walk(m, to); if (b) { best = a.concat(b); break; } }
  return best;
}
// 남은 자리를 한 번에 도는 길 제안. 2×2칸 묶음을 나무처럼 잇고 그 둘레를 돈다(갔다가 옆 줄로 돌아온다).
// 전열선은 못 자르고 양 끝이 조절기로 돌아와야 하니, 되돌아오는 자리(U자)를 조금씩 당겨서 롤 길이에 맞춘다.
// 당긴 칸은 바로 옆에 줄이 있어야 한다.
export function fitRoll(g, dev, nodes){
  const L = pipeLen(g, dev, nodes, true), up = ROLLS.elec.find(r => r >= L); if (up && up-L <= 3) return nodes;
  const r = [...ROLLS.elec].reverse().find(v => v <= L); if (!r) return nodes;
  let n = nodes.slice(); const on = new Set(n.map(c => key(...c))), near = (i, j) => [-1,0,1].some(a => [-1,0,1].some(b => on.has(key(i+a, j+b))));
  const off = [], ok = () => off.every(([i, j]) => near(i, j));
  for (let pass = 0; pass < 60; pass++) { let moved = false;
    for (let k = 1; k+4 < n.length; k++) { const a = n[k], d = n[k+3]; if (Math.abs(a[0]-d[0])+Math.abs(a[1]-d[1]) !== 1) continue;
      const q = [n[k+1], n[k+2]]; q.forEach(c => { on.delete(key(...c)); off.push(c); });
      if (!ok()) { q.forEach(c => on.add(key(...c))); off.length -= 2; continue; }
      n.splice(k+1, 2); moved = true; if (pipeLen(g, dev, n, true) <= r) return n; k += 2; }
    if (!moved) break; }
  return nodes; }
// 끝이 방 안에서 멈춘 줄을 기기 앞까지 이어 준다
export function bringBack(g, can, dev, nodes, used){
  const z = zone(g, can, dev), s = nodes.at(-1); if (z.has(key(...s))) return nodes;
  const from = new Map([[key(...s), null]]), q = [s];
  while (q.length) { const c = q.shift(), k = key(...c); if (z.has(k)) { const out = []; for (let p = c; p && p !== s; p = from.get(key(...p))) out.unshift(p); return [...nodes, ...out]; }
    for (const [a, b] of DIR) { const m = [c[0]+a, c[1]+b], h = key(...m); if (can.has(h) && !used.has(h) && !from.has(h)) { from.set(h, c); q.push(m); } } }
  return null; }
export function autoLoops(g, can, dev, type, style, W){ // W: 전열선을 길이가 다른 롤 두 개로 나눌 때의 몫
  const z = zone(g, can, dev); if (z.size < 2) return { err:type === 'elec' ? '온도조절기 앞에 빈 홈이 없어요. 빈 쪽 벽으로 옮겨 주세요.' : '분배기 앞에 빈 홈이 없어요. 빈 쪽 벽으로 옮겨 주세요.' };
  if (dev.term) return termLoops(g, can, dev, style);
  const cap = type === 'water' ? Math.min(LIMIT.m, 100) : 124, AR = dev.fix ? 1e9 : type === 'water' ? LIMIT.area : 20; dev = { ...dev, t:type }; let best = null;
  for (let py = 0; py < 2; py++) for (let px = 0; px < 2; px++) {
    const B = new Set(); const bi = i => (i-px)/2;
    for (let j = py-2; j < g.ny; j += 2) for (let i = px-2; i < g.nx; i += 2) if ([[0,0],[1,0],[0,1],[1,1]].every(([a, b]) => can.has(key(i+a, j+b)))) B.add(key(bi(i), (j-py)/2));
    const cellK = (u, v, a, b) => key(u*2+px+a, v*2+py+b);
    const wall = DIR.findIndex(([a, b]) => a === -Math.round(dev.nx) && b === -Math.round(dev.nz)); if (wall < 0) return { err:'비스듬한 벽에서는 직접 깔아 주세요.' };
    const wc = [[[1,0],[1,1]],[[0,1],[1,1]],[[0,0],[0,1]],[[0,0],[1,0]]][wall];
    const roots = [...B].filter(k => { const [u, v] = k.split(',').map(Number); return wc.every(([a, b]) => z.has(cellK(u, v, a, b))); });
    if (!roots.length) continue;
    const comp = flood(roots[0], B), size = comp.size; if (best && size <= best.size) continue;
    for (let N = W ? W.length : dev.fix || Math.max(1, Math.ceil(size*4*P/1000/cap - .08), Math.ceil(size*4*P*P/1e6/AR - .03)), end = W || dev.fix ? N : N+3; N <= end; N++) {
      const parts = split(comp, roots.filter(r => comp.has(r)), N, wall, W); if (!parts) continue;
      const loops = parts.map(p => { const n = trace(p, wall, style, wc, cellK); return type === 'elec' ? fitRoll(g, dev, n) : n; });
      const len = loops.map(n => pipeLen(g, dev, n, true));
      if (len.every(l => l <= (type === 'elec' ? 120 : cap)) && parts.every(p => p.set.size*4*P*P/1e6 <= AR + .3)) { best = { size, loops, len }; break; }
    }
  }
  return best || { err:'이 모양은 자동으로 나누지 못했어요. 직접 깔아 주세요.' };
}
function flood(s, set){ const seen = new Set([s]), q = [s]; while (q.length) { const [u, v] = q.pop().split(',').map(Number); for (const [a, b] of DIR) { const k = key(u+a, v+b); if (set.has(k) && !seen.has(k)) { seen.add(k); q.push(k); } } } return seen; }
function split(all, roots, N, wall, W){
  const [wx, wy] = DIR[wall], uv = k => { const [a, b] = k.split(',').map(Number); return wx ? [b, -wx*a] : [a, -wy*b]; }; // [벽을 따라, 벽에서 멀어지는 쪽]
  if (roots.length < N) return null;
  roots = [...roots].sort((a, b) => uv(a)[0]-uv(b)[0]);
  const s0 = Math.floor((roots.length-N)/2), R = roots.slice(s0, s0+N);
  if (N === 1) return [{ root:R[0], set:all }];
  const back = new Map([...all].map(k => { const [u, v] = uv(k); return [u+','+v, k]; }));
  const sorted = [...all].sort((a, b) => uv(a)[0]-uv(b)[0] || uv(a)[1]-uv(b)[1]), who = new Map();
  const part = f => { let s = 0; for (let q = 0; q < N-1; q++) if (f < (s += W[q])) return q; return N-1; }; sorted.forEach((k, n) => who.set(k, W ? part(n/sorted.length) : Math.min(N-1, Math.floor(n*N/sorted.length))));
  const v0 = Math.min(...R.map(r => uv(r)[1]));
  const col = R.map((_, n) => { const us = sorted.filter(k => who.get(k) === n).map(k => uv(k)[0]); return [Math.min(...us), Math.max(...us)]; });
  const lane = (n, lev) => { const ru = uv(R[n])[0], t = col[n][1] < ru ? col[n][1] : col[n][0], st = Math.sign(t-ru);
    for (let v = v0; v <= v0+lev; v++) { const k = back.get(ru+','+v); if (k) who.set(k, n); }
    for (let u = ru; u !== t+st; u += st || 1) { const k = back.get(u+','+(v0+lev)); if (k) who.set(k, n); if (!st) break; } };
  let L = 0; for (let n = 0; n < N; n++) if (col[n][1] < uv(R[n])[0]) lane(n, L++);
  L = 0; for (let n = N-1; n >= 0; n--) if (col[n][0] > uv(R[n])[0]) lane(n, L++);
  R.forEach((r, n) => who.set(r, n));
  return settle(R, all, who, W).map((set, n) => ({ root:R[n], set }));
}
function settle(R, all, who, W){
  const N = R.length, own = R.map((r, n) => flood(r, new Set([...all].filter(k => who.get(k) === n))));
  let rest = new Set([...all].filter(k => !own.some(o => o.has(k)))), moved = true;
  while (rest.size && moved) { moved = false; for (const k of [...rest]) { const [a, b] = k.split(',').map(Number);
    const c = own.map((o, n) => [o.size, n]).filter(([, n]) => DIR.some(([x, y]) => own[n].has(key(a+x, b+y)))).sort((p, q) => p[0]-q[0])[0];
    if (c) { own[c[1]].add(k); rest.delete(k); moved = true; } } }
  // 큰 구역의 가장자리 칸을 옆 구역에 넘겨 길이를 고르게 한다
  const goal = R.map((_, n) => all.size*(W ? W[n] : 1/N));
  for (let t = 0; t < 900; t++) {
    let mv = null, gain = 1;
    own.forEach((A, a) => { if (A.size <= goal[a]) return; own.forEach((B, b) => { const d = A.size-goal[a]-B.size+goal[b]; if (a === b || d <= gain) return;
      for (const k of A) { if (k === R[a]) continue; const [x, y] = k.split(',').map(Number), n = DIR.map(([p, q]) => key(x+p, y+q));
        if (n.filter(q => B.has(q)).length < 1 || !simple(A, x, y)) continue;
        mv = [k, a, b]; gain = d; if (n.filter(q => B.has(q)).length > 1) break; } }); });
    if (!mv || gain < 3) break;
    own[mv[1]].delete(mv[0]); own[mv[2]].add(mv[0]);
  }
  return own;
}
// 터미널 판의 출구 다섯 쌍에서 줄을 시작해 방을 고르게 나눈다
function termLoops(g, can, dev, style){
  const T = dev.term, px = (T[0]%2+2)%2, py = (T[1]%2+2)%2, B = new Set(), [nx, nz] = face(dev), wall = DIR.findIndex(([a, b]) => a === -nx && b === -nz), blk = (i, j) => key(Math.floor((i-px)/2), Math.floor((j-py)/2));
  for (let j = py-2; j < g.ny; j += 2) for (let i = px-2; i < g.nx; i += 2) if ([[0,0],[1,0],[0,1],[1,1]].every(([a, b]) => can.has(key(i+a, j+b)))) B.add(blk(i, j));
  const cellK = (u, v, a, b) => key(u*2+px+a, v*2+py+b), wcs = [[[1,0],[1,1]],[[0,1],[1,1]],[[0,0],[0,1]],[[0,0],[1,0]]], ex = exits(T, dev);
  let roots = [0,2,4,6,8].map(n => { const e = ex[n], q = ex[n+1], k = blk(Math.min(e.i, q.i), Math.min(e.j, q.j)); return { k, n:n/2, d:DIR.findIndex(([a, b]) => a === e.in[0]-e.i && b === e.in[1]-e.j) }; }).filter(r => B.has(r.k));
  if (!roots.length) return { err:'터미널 옆에 빈 홈이 없어요. 분배기를 옮겨 주세요.' };
  let all = null; for (const r of roots) { const f = flood(r.k, B); if (!all || f.size > all.size) all = f; } roots = roots.filter(r => all.has(r.k));
  const pos = k => k.split(',').map(Number), cu = (T[0]+T[2]/2-px)/2-.5-nx, cv = (T[1]+T[3]/2-py)/2-.5-nz, ang = k => { const [u, v] = pos(k), x = u-cu, y = v-cv; return Math.atan2(-x*nz+y*nx, x*nx+y*nz); };
  const sweep = [...all].sort((a, b) => ang(a)-ang(b)), side = [...all].sort((a, b) => { const [p, q] = pos(a), [r, s] = pos(b); return (-p*nz+q*nx)-(-r*nz+s*nx); });
  const near = R => { const who = new Map(R.map((r, n) => [r, n])), q = [...R]; for (let h = 0; h < q.length; h++) { const [u, v] = pos(q[h]); for (const [a, b] of DIR) { const k = key(u+a, v+b); if (all.has(k) && !who.has(k)) { who.set(k, who.get(q[h])); q.push(k); } } } return who; };
  const cap = dev.fix ? 1e9 : Math.min(LIMIT.m, 100), area = dev.fix ? 1e9 : LIMIT.area+.3, t0 = Date.now();
  for (let N = dev.fix || Math.max(1, Math.ceil(all.size*4*P/1000/cap - .08), Math.ceil(all.size*4*P*P/1e6/LIMIT.area - .03)); N <= (dev.fix ? Math.min(dev.fix, roots.length) : roots.length); N++) {
    const pick = []; (function go(s, a){ if (a.length === N) return pick.push(a); for (let i = s; i < roots.length; i++) go(i+1, [...a, roots[i]]); })(0, []);
    pick.sort((a, b) => { const c = v => Math.abs(v.reduce((s, r) => s+r.n-2, 0)); return c(a)-c(b); }); let best = null, bs = 1e9;
    for (const R of pick.slice(0, 5)) { if (best && Date.now()-t0 > 350) break; const K = R.map(r => r.k); for (const o of N === 1 ? [null] : [sweep, side, null]) {
      const who = o ? new Map(o.map((k, i) => [k, Math.min(N-1, Math.floor(i*N/o.length))])) : near(K); K.forEach((k, n) => who.set(k, n));
      const own = settle(K, all, who); if (own.reduce((s, A) => s+A.size, 0) !== all.size || own.some(A => A.size*4*P*P/1e6 > area)) continue;
      let cut = 0; own.forEach(A => A.forEach(k => { const [u, v] = pos(k); for (const [a, b] of DIR) { const q = key(u+a, v+b); if (all.has(q) && !A.has(q)) cut++; } }));
      const z = own.map(A => A.size), sc = (Math.max(...z)-Math.min(...z))*3+cut*.5; if (sc >= bs) continue;
      const loops = own.map((set, n) => trace({ root:K[n], set }, style === 'zigzag' ? wall : R[n].d, style, wcs[R[n].d], cellK)), len = loops.map(n => pipeLen(g, dev, n, true));
      if (len.every(l => l <= cap)) { bs = sc; best = { size:all.size, loops, len }; } } }
    if (best) return best; }
  return { err:roots.length < 5 ? '분배기가 구석이라 줄이 나갈 길이 모자라요. 벽 가운데 쪽으로 옮겨 주세요.' : '터미널 하나로는 다섯 줄까지예요. 이 방은 나눠서 직접 깔아 주세요.' };
}
// 한 칸을 빼도 구역이 끊기지 않나 (둘레 여덟 칸만 본다)
function simple(A, x, y){
  const ring = [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]].map(([a, b]) => A.has(key(x+a, y+b))); let n = 0;
  for (let i = 0; i < 8; i += 2) if (ring[i] && !(ring[(i+1)%8] && ring[(i+2)%8])) n++;
  return n === 1;
}
function trace(part, wall, style, wc, cellK){
  const link = new Set(), id = (a, b) => a < b ? a+'|'+b : b+'|'+a, nb = (k, d) => { const [a, b] = k.split(',').map(Number); return key(a+DIR[d][0], b+DIR[d][1]); };
  if (style === 'zigzag') { // 벽을 등지고 곧게 뻗은 줄을 먼저 잇는다
    const par = new Map([...part.set].map(k => [k, k])), find = k => { while (par.get(k) !== k) k = par.get(k); return k; };
    const out = (wall+2) % 4, side = (wall+1) % 4, dep = k => { const [a, b] = k.split(',').map(Number); return -(a*DIR[wall][0]+b*DIR[wall][1]); }, E = [];
    for (const k of part.set) { const a = nb(k, out), b = nb(k, side); if (part.set.has(a)) E.push([-1e6, k, a]); if (part.set.has(b)) E.push([dep(k), k, b]); }
    E.sort((a, b) => a[0]-b[0]).forEach(([, a, b]) => { const x = find(a), y = find(b); if (x !== y) { par.set(x, y); link.add(id(a, b)); } });
  } else { // 벽을 오른쪽에 두고 안으로 말려 들어간다
    const seen = new Set([part.root]), st = [[part.root, (wall+3) % 4]];
    while (st.length) { const [k, d] = st[st.length-1]; let go = false;
      for (const t of [1, 0, 3, 2]) { const e = (d+t) % 4, n = nb(k, e); if (part.set.has(n) && !seen.has(n)) { seen.add(n); link.add(id(k, n)); st.push([n, e]); go = true; break; } }
      if (!go) st.pop(); }
  }
  const adj = new Map(), join = (a, b) => { (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); };
  const side = [[[1,0],[1,1]],[[0,1],[1,1]],[[0,0],[0,1]],[[0,0],[1,0]]];
  for (const k of part.set) { const [u, v] = k.split(',').map(Number);
    for (let d = 0; d < 4; d++) { const n = nb(k, d), [p, q] = side[d];
      if (link.has(id(k, n))) { if (d < 2) { const [nu, nv] = n.split(',').map(Number), [r, s] = side[d+2]; join(cellK(u, v, ...p), cellK(nu, nv, ...r)); join(cellK(u, v, ...q), cellK(nu, nv, ...s)); } }
      else join(cellK(u, v, ...p), cellK(u, v, ...q)); } }
  const [ru, rv] = part.root.split(',').map(Number), A = cellK(ru, rv, ...wc[0]), Z = cellK(ru, rv, ...wc[1]);
  const out = [A]; let prev = Z, cur = A;
  while (cur !== Z) { const n = adj.get(cur).find((x, i, a) => x !== prev || a[0] === a[1]); prev = cur; cur = n; out.push(cur); if (out.length > 9999) break; }
  return out.map(k => k.split(',').map(Number));
}
// 줄의 끊긴 자리. 숫자는 그 칸에서 싹둑, [a,b]는 판과 함께 빠진 칸들
export const breaks = l => (l.cuts || []).map(c => Array.isArray(c) ? [c[0], Math.min(c[1], l.nodes.length-1), true] : [c, c, false]).filter(([a, b, h]) => a <= b && (h || a > 0 && a < l.nodes.length-1)).sort((p, q) => p[0]-q[0]);
export const real = l => { const h = breaks(l).filter(b => b[2]); return h.length ? l.nodes.filter((_, i) => !h.some(([a, b]) => i >= a && i <= b)) : l.nodes; };
export const coldOf = (cells, pipe) => [...cells].filter(k => { const [i, j] = k.split(',').map(Number); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (pipe.has(key(i+a, j+b))) return false; return true; });
// 제안한 줄을 다시 훑는다: 끝자리, 겹침, 건너뜀, 길이와 넓이 한도, 롤에서 남는 길이, 식는 칸
export function checkWire(g, can, dev, type, loops, warm = []){ const d = { ...dev, t:type }, z = zone(g, can, dev), on = new Set(); let hard = 0, roll = 0, over = 0;
  const len = loops.map(n => { if (!z.has(key(...n[0])) || !z.has(key(...n.at(-1)))) hard++; n.forEach((c, k) => { const q = key(...c); if (!can.has(q) || on.has(q) || k && Math.abs(c[0]-n[k-1][0])+Math.abs(c[1]-n[k-1][1]) !== 1) hard++; on.add(q); });
    const L = pipeLen(g, d, n, true); if (type === 'water') { if (L > LIMIT.m || n.length*P*P/1e6 > LIMIT.area+.3) dev.fix ? over++ : hard++; } else { const r = rollFor('elec', L); if (!r) hard++; else if (r-L > 3) roll++; } return L; });
  warm.forEach(k => on.add(k)); const cold = coldOf(can, on).length; return { len, hard, roll, cold, over, bad:hard+roll+cold }; }
// 남은 칸으로 줄을 한 칸씩 볼록하게 밀어 식는 칸을 없애고, 전열선은 롤 길이에 맞춘다
function grow(g, can, dev, type, loops, warm){ const d = { ...dev, t:type }, used = new Set([...loops.flat().map(c => key(...c)), ...warm]); loops = loops.map(n => n.slice());
  const room = n => { const L = pipeLen(g, d, n, true)+2*P/1000; return type === 'water' ? dev.fix || L <= LIMIT.m && (n.length+2)*P*P/1e6 <= LIMIT.area+.3 : L <= 120; };
  const push = (n, want) => { for (let k = 0; k+1 < n.length; k++) { const a = n[k], b = n[k+1], dx = b[0]-a[0], dy = b[1]-a[1]; for (const s of [1, -1]) { const c = [a[0]-dy*s, a[1]+dx*s], e = [b[0]-dy*s, b[1]+dx*s], kc = key(...c), ke = key(...e); if (!can.has(kc) || !can.has(ke) || used.has(kc) || used.has(ke) || !want(c, e)) continue; n.splice(k+1, 0, c, e); used.add(kc); used.add(ke); return true; } } return false; };
  for (let t = 0; t < 400; t++) { const cold = coldOf(can, used).map(k => k.split(',').map(Number)); if (!cold.length) break; const near = c => Math.min(...cold.map(q => Math.max(Math.abs(q[0]-c[0]), Math.abs(q[1]-c[1])))); let done = false;
    for (const lim of [1, 3]) { for (const n of loops) if (room(n) && push(n, (c, e) => Math.min(near(c), near(e)) <= lim)) { done = true; break; } if (done) break; } if (!done) break; }
  if (type === 'elec') for (const n of loops) for (let t = 0; t < 400; t++) { const L = pipeLen(g, d, n, true), r = rollFor('elec', L); if (!r || r-L <= 3) break; if (!push(n, () => true)) break; }
  return loops; }
// 전열선이 빈 칸을 남기지 않게, 한 단계 긴 롤로 바꿔 벽 쪽부터 채워 본다
function fillUp(g, can, dev, loops){ const d = { ...dev, t:'elec' }, len = n => pipeLen(g, d, n, true), free = can.size-loops.flat().length; if (free < 6) return [];
  const need = loops.reduce((s, n) => s+len(n), 0)+free*P/1000, opt = loops.map(n => { const L = len(n), i = ROLLS.elec.findIndex(r => r >= L); return i < 0 ? [] : ROLLS.elec.slice(i, i+4); }); let C = [[]];
  for (const o of opt) C = C.flatMap(c => o.map(r => [...c, r])).slice(0, 1024);
  C = C.map(c => [Math.abs(c.reduce((a, b) => a+b, 0)-need-1.2*c.length), c]).sort((a, b) => a[0]-b[0]).slice(0, 4).map(q => q[1]);
  const wall = ([i, j]) => DIR.filter(([a, b]) => !can.has(key(i+a, j+b))).length, out = [];
  for (const top of C) for (let seed = 1; seed <= (can.size < 700 ? 10 : 4); seed++) { let z = seed*7919; const rnd = () => (z = z*16807%2147483647)/2147483647, L = loops.map(n => n.slice()), used = new Set(L.flat().map(c => key(...c)));
    L.forEach((n, x) => { let m = len(n); for (let t = 0; t < 400 && m+2*P/1000 <= top[x]; t++) { let b = null;
      for (let k = 0; k+1 < n.length; k++) { const p = n[k], q = n[k+1], dx = q[0]-p[0], dy = q[1]-p[1]; for (const s of [1, -1]) { const c = [p[0]-dy*s, p[1]+dx*s], e = [q[0]-dy*s, q[1]+dx*s], kc = key(...c), ke = key(...e); if (!can.has(kc) || !can.has(ke) || used.has(kc) || used.has(ke)) continue; const v = wall(c)+wall(e)+rnd()*1.5; if (!b || v > b[0]) b = [v, k, c, e]; } }
      if (!b) break; n.splice(b[1]+1, 0, b[2], b[3]); used.add(key(...b[2])); used.add(key(...b[3])); m = len(n); } }); out.push(L); }
  return out; }
export function bestWire(g, can, dev, type, style, warm = []){ // 고른 모양부터 보고, 실수가 남으면 다른 모양까지 본다
  const full = can.size*P/1000*.95, mix = [null]; let best = null, err = ''; const fits = W => !W || !dev.fix || W.length === dev.fix;
  if (type === 'elec' && full < 235) { const R = ROLLS.elec, two = []; R.forEach((a, i) => R.slice(0, i+1).forEach(b => { const d = full-a-b; if (d > -3 && d < 14) two.push([Math.abs(d)+(b === a ? 0 : 1), a, b]); })); two.sort((p, q) => p[0]-q[0]).slice(0, 3).forEach(([, a, b]) => mix.push([a/(a+b), b/(a+b)], ...(a === b ? [] : [[b/(a+b), a/(a+b)]]))); }
  for (const st of style === 'zigzag' ? ['zigzag','spiral'] : ['spiral','zigzag']) {
    for (const W of mix.filter(fits)) { const r = autoLoops(g, can, dev, type, st, W || undefined); if (r.err) { err ||= r.err; continue; }
      const gr = grow(g, can, dev, type, r.loops, warm); for (const loops of [r.loops, gr, ...(type === 'elec' ? fillUp(g, can, dev, r.loops) : [])]) { const c = checkWire(g, can, dev, type, loops, warm), sum = c.len.reduce((a, b) => a+b, 0), s = c.hard*1e4+c.roll*300+c.cold*100+loops.length*20+(type === 'elec' ? (can.size-loops.flat().length)*1.2 : sum*.01)+(dev.fix ? (Math.max(...c.len)-Math.min(...c.len))*2 : 0); if (!best || s < best.s-1e-6) best = { ...c, s, loops, style:st }; } }
    if (best && best.style === st && !best.bad && (type !== 'elec' || dev.shape || can.size-best.loops.flat().length < 6)) break; }
  if (!best) return { err }; const at = best.loops.map((n, i) => [sidePos(g, { ...dev, t:type }, n), i]).sort((a, b) => a[0]-b[0]).map(q => q[1]);
  return { ...best, loops:at.map(i => best.loops[i]), len:at.map(i => best.len[i]) }; }
// 차선책: 라인 수나 모양이 다른 길 가운데 실수 없는 것만 좋은 순서로
export const rateWire = (can, type, r) => r.hard*1e4+r.roll*300+(r.over || 0)*400+r.cold*100+r.loops.length*20+(type === 'elec' ? (can.size-r.loops.flat().length)*1.2 : r.len.reduce((a, b) => a+b, 0)*.01);
export function wireAlts(g, can, dev, type, best, warm = []){ const n = best.loops.length, K = new Set([n+best.style]), out = [];
  for (const fix of [n, n+1, n-1, n+2]) if (fix > 0) for (const st of ['spiral','zigzag']) { if (K.has(fix+st)) continue; const r = bestWire(g, can, { ...dev, fix, shape:true }, type, st, warm); if (r.err || r.hard || r.over || r.cold > 8 || r.roll > best.roll || r.loops.length !== fix || K.has(fix+r.style)) continue; K.add(fix+r.style); out.push(r); }
  return out.sort((a, b) => rateWire(can, type, a)-rateWire(can, type, b)); }
// 가장 좋은 것이 맨 앞, 그 뒤로 차선책
export function wireList(g, can, dev, type, style, warm = []){ const b = bestWire(g, can, dev, type, style, warm); if (b.err || b.hard) return [b]; const A = wireAlts(g, can, dev, type, b, warm), v = q => rateWire(can, type, q); return A[0] && v(A[0]) < v(b)-1 ? [A[0], ...[b, ...A.slice(1)].filter(q => !q.roll && !q.over && q.cold <= 8 || q !== b).sort((p, q) => v(p)-v(q))] : [b, ...A]; }
// 기기를 마주 보고 섰을 때 왼쪽 끝부터 1라인이 되게 하는 자리값
export function sidePos(g, dev, n){ const ex = dev.t === 'water' && dev.term ? exits(dev.term, dev) : [], v = [n[0], n.at(-1)].map(c => { const e = ex.find(q => q.i === c[0] && q.j === c[1]); return e ? (4.5-e.lane)*10 : (g.cx(c[0])-dev.x)*dev.nz-(g.cy(c[1])-dev.z)*dev.nx; }); return (v[0]+v[1])/2; }
export function rollFor(type, len){ return ROLLS[type].find(r => r >= len) || null; }
// 배관에서 멀어질수록 식는 이해용 온기 그림
export function heatStep(g, T, src, low, dt){
  const N = new Map();
  for (const [i, j] of g.cells) { const k = key(i, j), t = T.get(k) || 0, on = low.has(k); let s = 0, n = 0;
    for (const [a, b] of DIR) { const q = key(i+a, j+b); if (g.mask.has(q)) { s += (T.get(q) || 0)-t; n++; } }
    const S = src.get(k) || 0; N.set(k, Math.max(0, t + dt*((on ? .55 : .12)*s + (S ? 1.6*(S-t) : 0) - .035*t))); }
  return N;
}

// ── 단열 시트 자르기: 롤에서 어떻게 자르고, 남는 조각을 어디에 쓰나 ──
const KEEP = [150, 300], SEG = 600; // 다시 쓸 만한 조각의 가장 작은 크기, 이어 붙일 때 한 토막의 가장 짧은 길이
const good = (w, l) => Math.min(w, l) >= KEEP[0] && Math.max(w, l) >= KEEP[1];
export function sheetPieces(poly, W, dir){ // 폭마다 필요한 네모와, 그 네모 안에서 비는 자리
  const p = dir ? poly.map(([x, y]) => [y, x]) : poly, xs = p.map(q => q[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), out = [];
  for (let n = 0; n < Math.ceil((x1-x0)/W-.001); n++) {
    const a = x0+n*W, b = Math.min(a+W, x1), cut = [...new Set([a, ...xs.filter(x => x > a && x < b), b])].sort((q, r) => q-r), box = [];
    for (let k = 0; k+1 < cut.length; k++) { const s = cut[k], e = cut[k+1]; if (e-s < 1) continue; const hit = [];
      p.forEach((q, i) => { const r = p[(i+1) % p.length], lo = Math.min(q[0], r[0]), hi = Math.max(q[0], r[0]); if (hi-lo < .01 || lo > s+.01 || hi < e-.01) return; const y = x => q[1]+(r[1]-q[1])*(x-q[0])/(r[0]-q[0]); hit.push([y(s), y(e)]); });
      hit.sort((q, r) => q[0]+q[1]-r[0]-r[1]); for (let i = 0; i+1 < hit.length; i += 2) box.push({ x0:s, x1:e, y0:Math.min(...hit[i]), y1:Math.max(...hit[i+1]) }); }
    const groups = []; for (const c of box) { const near = groups.filter(g => g.some(o => Math.min(o.y1, c.y1)-Math.max(o.y0, c.y0) > 1 && Math.abs(o.x1-c.x0) < 1)); for (const g of near) groups.splice(groups.indexOf(g), 1); groups.push([...near.flat(), c]); }
    for (const g of groups) { const X0 = Math.min(...g.map(c => c.x0)), X1 = Math.max(...g.map(c => c.x1)), Y0 = Math.min(...g.map(c => c.y0)), Y1 = Math.max(...g.map(c => c.y1)); out.push({ n, x:X0, y:Y0, w:X1-X0, l:Y1-Y0, holes:holesIn(g, X0, Y0, X1, Y1) }); } }
  return out;
}
function holesIn(g, X0, Y0, X1, Y1){ const xs = [...new Set(g.flatMap(c => [c.x0, c.x1]))].sort((a, b) => a-b), ys = [...new Set([Y0, Y1, ...g.flatMap(c => [c.y0, c.y1])])].sort((a, b) => a-b), res = [], full = [...g];
  for (;;) { let best = null; for (let a = 0; a < xs.length; a++) for (let b = a+1; b < xs.length; b++) for (let c = 0; c < ys.length; c++) for (let d = c+1; d < ys.length; d++) { const r = { x0:xs[a], x1:xs[b], y0:ys[c], y1:ys[d] }, w = r.x1-r.x0, l = r.y1-r.y0; if (!good(w, l) || best && w*l <= best.s) continue; if (full.some(o => Math.min(o.x1, r.x1)-Math.max(o.x0, r.x0) > 1 && Math.min(o.y1, r.y1)-Math.max(o.y0, r.y0) > 1)) continue; best = { ...r, s:w*l }; }
    if (!best) return res; full.push(best); res.push({ x:best.x0-X0, y:best.y0-Y0, w:best.x1-best.x0, l:best.y1-best.y0 }); } }
export function cutPlan(rooms, W, R, join = false){ // rooms: [{ id, name, poly, dir }], W 롤 폭, R 롤 길이. join이 아니면 좁고 긴 자리도 세로로 길게 한 장으로 자른다
  if (join) return planWith(rooms, W, R, true, false); const a = planWith(rooms, W, R, false, false), b = planWith(rooms, W, R, false, true); return b.used < a.used-1 ? b : a; }
function planWith(rooms, W, R, join, longFirst){
  const cuts = [], rolls = [], pool = [], scrap = [], jobs = rooms.flatMap(r => sheetPieces(r.poly, W, r.dir).map((q, i) => ({ ...q, room:r, no:i+1, parts:[] })));
  const off = (c, x, y, w, l) => { if (w < 1 || l < 1) return; (good(w, l) ? pool : scrap).push({ c, x, y, w, l }); };
  const fromRoll = len => { let r = rolls.filter(q => q.left >= len-.5).sort((a, b) => a.left-b.left)[0]; if (!r) rolls.push(r = { no:rolls.length+1, left:R }); const c = { no:cuts.length+1, roll:r.no, at:R-r.left, len, parts:[] }; r.left -= len; cuts.push(c); return c; };
  const place = (c, x, y, w, l, j, turn, reuse) => { const q = { x, y, w, l, job:j, turn, reuse, cut:c, len:turn ? w : l }; c.parts.push(q); j.parts.push(q); };
  jobs.sort((a, b) => (b.w > W-KEEP[0])-(a.w > W-KEEP[0]) || (longFirst && b.l-a.l) || b.w-a.w || b.l-a.l);
  for (const j of jobs) { let need = j.l; const whole = j.w > W-KEEP[0];
    if (!whole) while (need > .5) { // 남은 조각부터 쓴다
      let best = null; pool.forEach((o, i) => { for (const turn of [0, 1]) { const ow = turn ? o.l : o.w, ol = turn ? o.w : o.l; if (ow < j.w-.5) continue; let t = Math.min(ol, need); if (need-t > .5 && need-t < SEG) t = need-SEG; if (t < need-.5 && (t < SEG || !join && need <= R)) continue; const s = (t >= need-.5 ? 0 : 1e7)+(ow-j.w)*t+Math.max(0, ol-t)*.01; if (!best || s < best.s) best = { s, i, o, turn, t }; } });
      if (!best) break; const { o, turn, t } = best; pool.splice(best.i, 1);
      if (turn) { place(o.c, o.x, o.y, t, j.w, j, 1, true); off(o.c, o.x, o.y+j.w, t, o.l-j.w); off(o.c, o.x+t, o.y, o.w-t, o.l); } else { place(o.c, o.x, o.y, j.w, t, j, 0, true); off(o.c, o.x+j.w, o.y, o.w-j.w, t); off(o.c, o.x, o.y+t, o.w, o.l-t); }
      need -= t; }
    while (need > .5) { let k = whole || !join ? 1 : Math.max(1, Math.min(Math.floor(W/j.w+.001), Math.floor(need/SEG))); let len = need/k; if (len > R) len = need-R > .5 && need-R < SEG && k === 1 ? R-SEG : R; const c = fromRoll(len); for (let i = 0; i < k; i++) place(c, i*j.w, 0, j.w, len, j, 0, false); off(c, k*j.w, 0, W-k*j.w, len);
      if (k === 1 && len >= j.l-.5) j.holes.forEach(h => off(c, h.x, h.y, h.w, h.l)); need -= len*k; } }
  const used = cuts.reduce((s, c) => s+c.len, 0), area = rooms.reduce((s, r) => s+polyArea(r.poly), 0), keep = pool.sort((a, b) => b.w*b.l-a.w*a.l), ka = keep.reduce((s, o) => s+o.w*o.l, 0);
  return { cuts, rolls, jobs, keep, used, area, left:rolls.map(r => r.left), waste:Math.max(0, used*W-area-ka), reused:jobs.flatMap(j => j.parts.filter(q => q.reuse)) };
}
export function sheetDir(poly, W, R, join = false){ const s = [0, 1].map(dir => { const c = cutPlan([{ poly, dir }], W, R, join); return c.used+c.jobs.reduce((n, j) => n+j.parts.length, 0)*60; }); return s[1] < s[0]*.985 ? 1 : 0; }
