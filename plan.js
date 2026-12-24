// 도면 읽기: 캐드(DWG, DXF)에서 벽 선과 방 이름을 꺼내 방마다 바닥 모양을 찾는다. 단위는 mm.
const LIB = 'https://cdn.jsdelivr.net/npm/@node-projects/acad-ts@3.10.0/dist/index-min.js'; // MIT
const WALL = /건축|벽|기둥|wall|arch|column|concrete|^a[-_]/i;
const SKIP = /에스로|난방|배관|전열|온수|heat|pipe|dim|치수|해치|hatch|글씨|문자|text|note|노트|심벌|기호|sym|상세|트레이|tray|소방|전기|elec|fire|도곽|title|defpoints|center|중심|가구|furn|조경/i;
const NAME = /(실|반|방|홀|룸|거실|주방|부엌|식당|복도|현관|창고|교실|강당|로비|사무소|매장|화장실|욕실|발코니|베란다|드레스룸|팬트리|서재|통로)\s*\d*$|^(방|실|룸|교실)\s*\d+/;
const NOTROOM = /지붕|옥상|계단|승강|엘리베이터|^EV|^ELEV|PIT|옥외|마당|테라스|주차/i;

export async function openCad(buf, name){
  const A = await import(LIB), b = new Uint8Array(buf), dwg = b[0] === 65 && b[1] === 67 && b[2] === 49 && b[3] === 48; // AC10
  const doc = dwg || /\.dwg$/i.test(name) ? new A.DwgReader(b).read() : new A.DxfReader(b).read();
  return readDoc(doc);
}
const arr = v => { try { return v ? [...v] : []; } catch (e) { return []; } };
// 옛 캐드(2004 이전)의 한글은 깨져서 나온다. 바이트로 되돌려 한글로 다시 읽는다
let back = null; const kor = s => { if (!s || !/[\x80-\uffff]/.test(s) || /[가-힣]/.test(s)) return s; if (!back) { back = new Map(); const d = new TextDecoder('windows-1252'); for (let i = 128; i < 256; i++) back.set(d.decode(new Uint8Array([i])), i); } const b = []; for (const c of s) { const n = c.charCodeAt(0), v = n < 256 ? n : back.get(c); if (v === undefined) return s; b.push(v); } const t = new TextDecoder('euc-kr').decode(new Uint8Array(b)); return /[가-힣]/.test(t) && !t.includes('\ufffd') ? t : s; };
const uni = s => kor(s.replace(/\\U\+([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))));
export function readDoc(doc){
  const unit = { 1:25.4, 2:304.8, 4:1, 5:10, 6:1000 }[doc.header?.insUnits] || 1, segs = [], arcs = [], texts = [], heat = []; let n = 0;
  const cap = 600000, names = new Map(), lay = s => { let v = names.get(s); if (v === undefined) names.set(s, v = uni(s)); return v; };
  const poly = (pts, layer, closed, T, open) => { const q = pts.map(p => T(p[0], p[1])); for (let k = 0; k+1 < q.length; k++) segs.push([q[k][0], q[k][1], q[k+1][0], q[k+1][1], layer]); if (closed && q.length > 2) { const a = q[q.length-1], z = q[0]; segs.push([a[0], a[1], z[0], z[1], layer]); } n += q.length; };
  const bow = (cx, cy, r, a, b, flip) => { let s = b-a; while (s <= 0) s += Math.PI*2; const k = Math.max(4, Math.ceil(s/.3)), o = []; for (let t = 0; t <= k; t++) { const u = a+s*t/k; o.push([(flip ? -1 : 1)*(cx+r*Math.cos(u)), cy+r*Math.sin(u)]); } return o; };
  const go = (list, T, inherit, depth, sc) => { for (const e of list) { if (n > cap) return; const kind = e.objectName || e.constructor.name, own = lay(e.layer?.name || '0'), layer = own === '0' && inherit ? inherit : own;
    if (e.isInvisible) continue; const m = e.normal && e.normal.z < 0, fx = m ? -1 : 1;
    try {
      if (e.startPoint && e.endPoint && !e.radius) poly([[e.startPoint.x, e.startPoint.y],[e.endPoint.x, e.endPoint.y]], layer, false, T);
      else if (/LWPOLYLINE|^POLYLINE/i.test(kind) || /Polyline/i.test(e.constructor.name)) { const v = arr(e.vertices).map(q => { const l = q.location || q; return [fx*l.x, l.y, q.bulge || 0]; }), closed = !!e.isClosed, pts = [];
        if (!closed && v.length >= 16) { heat.push(v.map(q => T(q[0], q[1]))); continue; } // 이리저리 도는 긴 줄은 벽이 아니라 배관
        v.forEach((q, k) => { pts.push([q[0], q[1]]); const z = v[k+1] || (closed ? v[0] : null); if (q[2] && z) { const a = Math.atan(q[2]*fx)*4, d = Math.hypot(z[0]-q[0], z[1]-q[1]); if (d > 1 && Math.abs(a) > .05) { const r = d/2/Math.sin(a/2), h = r*Math.cos(a/2), mx = (q[0]+z[0])/2, my = (q[1]+z[1])/2, cx = mx-(z[1]-q[1])/d*h, cy = my+(z[0]-q[0])/d*h, s = Math.atan2(q[1]-cy, q[0]-cx); for (let t = 1; t < 8; t++) pts.push([cx+Math.abs(r)*Math.cos(s+a*t/8), cy+Math.abs(r)*Math.sin(s+a*t/8)]); } } }); poly(pts, layer, closed, T); }
      else if (e.center && e.radius && e.startAngle !== undefined && e.endAngle !== undefined) { const o = bow(e.center.x, e.center.y, e.radius, e.startAngle, e.endAngle, m), q = o.map(p => T(p[0], p[1])); let s = e.endAngle-e.startAngle; while (s <= 0) s += Math.PI*2; arcs.push({ c:T(fx*e.center.x, e.center.y), r:e.radius*sc, s, pts:q, layer }); n += 4; }
      else if (e.insertPoint && e.block && arr(e.block.entities).length) { if (/에스로|난방/.test(layer)) { heat.push([T(fx*e.insertPoint.x, e.insertPoint.y)]); continue; } if (depth > 5) continue; const bp = e.block.blockEntity?.basePoint || { x:0, y:0 }, c = Math.cos(e.rotation || 0), s = Math.sin(e.rotation || 0), sx = e.xScale ?? 1, sy = e.yScale ?? 1, ix = e.insertPoint.x, iy = e.insertPoint.y;
        go(arr(e.block.entities), (x, y) => { const a = (x-bp.x)*sx, b = (y-bp.y)*sy; return T(fx*(ix+a*c-b*s), iy+a*s+b*c); }, layer, depth+1, sc*Math.abs(sx)); }
      else if (typeof e.value === 'string' && e.insertPoint) { const s = uni(e.value).replace(/\\[A-Za-z][^;\\]*;|[{}]|\\P/g, ' ').replace(/%%[a-z]/gi, '').replace(/\s+/g, ' ').trim(); if (s) { const p = T(fx*e.insertPoint.x, e.insertPoint.y), w = (e.height || 0)*sc*.45*s.length; texts.push({ s, x:p[0]+w, y:p[1]-(e.height || 0)*sc*.4, h:(e.height || 0)*sc, layer }); } }
    } catch (err) {} } };
  go(arr(doc.modelSpace?.entities), (x, y) => [x*unit, -y*unit], '', 0, unit);
  return { segs, arcs, texts, heat };
}

// ── 방 찾기 ──
export const wallSegs = cad => { const cnt = {}; for (const s of cad.segs) cnt[s[4]] = (cnt[s[4]] || 0)+1; const named = Object.keys(cnt).filter(l => WALL.test(l) && !/에스로|난방|dim|치수|hatch|해치/i.test(l)), many = named.reduce((s, l) => s+cnt[l], 0) >= 12; return cad.segs.filter(s => (many ? named.includes(s[4]) : !SKIP.test(s[4])) && [s[0], s[1], s[2], s[3]].every(Number.isFinite)); };
export function findRooms(cad, R0 = 520){
  let W = wallSegs(cad); if (!W.length) return { rooms:[], why:'벽 선을 못 찾았어요.' };
  // 비스듬히 놓인 도면은 바로 세운다
  const H = new Float64Array(180); for (const s of W) { const l = Math.hypot(s[2]-s[0], s[3]-s[1]); if (l > 200) { let a = Math.atan2(s[3]-s[1], s[2]-s[0])*180/Math.PI % 90; if (a < 0) a += 90; H[Math.floor(a*2) % 180] += l; } }
  let hb = 0; for (let i = 0; i < 180; i++) if (H[i] > H[hb]) hb = i; let th = 0; if (hb > 1 && hb < 178) { let sw = 0, sa = 0; for (const s of W) { const l = Math.hypot(s[2]-s[0], s[3]-s[1]); let a = Math.atan2(s[3]-s[1], s[2]-s[0])*180/Math.PI % 90; if (a < 0) a += 90; if (Math.abs(a-hb/2-.25) < .6) { sw += l; sa += a*l; } } th = -(sa/sw)*Math.PI/180; }
  const co = Math.cos(th), si = Math.sin(th), rot = th ? (x, y) => [x*co-y*si, x*si+y*co] : (x, y) => [x, y];
  W = W.map(s => [...rot(s[0], s[1]), ...rot(s[2], s[3])]); const tx = cad.texts.map(t => { const [x, y] = rot(t.x, t.y); return { ...t, x, y }; }), ht = cad.heat.map(h => h.map(p => rot(p[0], p[1])));
  // 멀리 떨어진 부스러기는 빼고 그림판을 정한다
  const q = (a, f) => a[Math.min(a.length-1, Math.max(0, Math.floor(a.length*f)))], xs = W.flatMap(s => [s[0], s[2]]).sort((a, b) => a-b), ys = W.flatMap(s => [s[1], s[3]]).sort((a, b) => a-b);
  const pad = 700, wx = (q(xs, .98)-q(xs, .02))*.6+2000, wy = (q(ys, .98)-q(ys, .02))*.6+2000, x0 = Math.max(xs[0], q(xs, .02)-wx)-pad, x1 = Math.min(xs.at(-1), q(xs, .98)+wx)+pad, y0 = Math.max(ys[0], q(ys, .02)-wy)-pad, y1 = Math.min(ys.at(-1), q(ys, .98)+wy)+pad;
  const px = Math.max(20, Math.sqrt((x1-x0)*(y1-y0)/3.2e6)), w = Math.ceil((x1-x0)/px)+1, h = Math.ceil((y1-y0)/px)+1; if (px > 160) return { rooms:[], why:'도면이 너무 넓어서 방을 못 가려냈어요.' };
  const wall = new Uint8Array(w*h), dot = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) wall[y*w+x] = 1; };
  for (const s of W) { let ax = (s[0]-x0)/px, ay = (s[1]-y0)/px, bx = (s[2]-x0)/px, by = (s[3]-y0)/px; const k = Math.ceil(Math.max(Math.abs(bx-ax), Math.abs(by-ay))*1.5)+1; if (k > 20000) continue; let ox, oy; for (let t = 0; t <= k; t++) { const x = Math.floor(ax+(bx-ax)*t/k), y = Math.floor(ay+(by-ay)*t/k); dot(x, y); if (t && x !== ox && y !== oy) dot(x, oy); ox = x; oy = y; } }
  // 벽까지 거리
  const D = new Float32Array(w*h).fill(1e6), d2 = Math.SQRT2; for (let i = 0; i < w*h; i++) if (wall[i]) D[i] = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y*w+x; let v = D[i]; if (!v) continue; if (x) v = Math.min(v, D[i-1]+1); if (y) { v = Math.min(v, D[i-w]+1); if (x) v = Math.min(v, D[i-w-1]+d2); if (x < w-1) v = Math.min(v, D[i-w+1]+d2); } D[i] = v; }
  for (let y = h-1; y >= 0; y--) for (let x = w-1; x >= 0; x--) { const i = y*w+x; let v = D[i]; if (!v) continue; if (x < w-1) v = Math.min(v, D[i+1]+1); if (y < h-1) { v = Math.min(v, D[i+w]+1); if (x < w-1) v = Math.min(v, D[i+w+1]+d2); if (x) v = Math.min(v, D[i+w-1]+d2); } D[i] = v; }
  // 문 폭보다 좁은 길은 막고 덩어리를 나눈다
  const id = new Int32Array(w*h), comps = [], Q = new Int32Array(w*h);
  const flood = (s, r, no, ok) => { let a = 0, b = 0, border = false; Q[b++] = s; id[s] = no; while (a < b) { const i = Q[a++], x = i % w, y = (i-x)/w; if (x < 2 || y < 2 || x > w-3 || y > h-3) border = true; for (const j of [x ? i-1 : -1, x < w-1 ? i+1 : -1, i-w, i+w]) if (j >= 0 && j < w*h && !id[j] && D[j] > r && (!ok || ok[j])) { id[j] = no; Q[b++] = j; } } return { no, n:b, border, r, cells:Q.slice(0, b) }; };
  const labels = tx.filter(t => /[가-힣A-Za-z]/.test(t.s) && t.s.length <= 14 && (/실명|room|name/i.test(t.layer) || NAME.test(t.s))).map(t => ({ ...t, i:Math.floor((t.y-y0)/px)*w+Math.floor((t.x-x0)/px) })).filter(t => t.i >= 0 && t.i < w*h && !/[:：]/.test(t.s)), sure = labels.some(t => /실명|room/i.test(t.layer)); if (sure) for (let i = labels.length; i--;) if (!/실명|room/i.test(labels[i].layer)) labels.splice(i, 1);
  const near = (t, S) => { const x = t.i % w, y = (t.i-x)/w, m = Math.ceil(700/px); let bd = 1e9, bn = 0; for (let b = -m; b <= m; b += 2) for (let a = -m; a <= m; a += 2) { const X = x+a, Y = y+b; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const k = S[Y*w+X]; if (k && a*a+b*b < bd) { bd = a*a+b*b; bn = k; } } return bn; };
  let no = 0; const split = (cells, r) => { const ok = cells && new Uint8Array(w*h); if (cells) for (const i of cells) { ok[i] = 1; id[i] = 0; } const out = []; const each = i => { if (!id[i] && D[i] > r && (!ok || ok[i])) out.push(flood(i, r, ++no, ok)); }; if (cells) cells.forEach(each); else for (let i = 0; i < w*h; i++) each(i); return out; };
  let brg = null; const bridges = () => { if (brg) return brg; brg = new Uint8Array(w*h); for (const v of [1, 0]) { const L = W.filter(s => Math.abs(v ? s[0]-s[2] : s[1]-s[3]) < 3 && Math.abs(v ? s[1]-s[3] : s[0]-s[2]) > 80).map(s => v ? [s[0], Math.min(s[1], s[3]), Math.max(s[1], s[3])] : [s[1], Math.min(s[0], s[2]), Math.max(s[0], s[2])]).sort((a, b) => a[1]-b[1]);
      for (const a of L) { if (a[2]-a[1] < 500) continue; for (const dir of [1, -1]) { let best = null; for (const b of L) { if (Math.abs(b[0]-a[0]) > 40) continue; const g = dir > 0 ? b[1]-a[2] : a[1]-b[2]; if (g > -20 && b !== a && (!best || g < best[0])) best = [g]; } if (!best || best[0] < 700 || best[0] > 7000) continue; const f = dir > 0 ? a[2] : a[1]-best[0], n = Math.ceil(best[0]/px)+2; for (let t = -2; t <= n; t++) { const X = Math.floor(((v ? a[0] : f+t*px)-x0)/px), Y = Math.floor(((v ? f+t*px : a[0])-y0)/px); if (X >= 0 && Y >= 0 && X < w && Y < h) brg[Y*w+X] = 1; } } } } return brg; };
  let list = split(null, R0/px);
  for (let r = R0*1.35, k = 0; k < 8 && r < 3600; k++, r *= 1.3) { const next = []; for (const c of list) { const mine = labels.filter(t => near(t, id) === c.no); if (new Set(mine.map(t => t.s)).size < 2 || c.border) { next.push(c); continue; }
      const parts = split(c.cells, r/px).filter(p => p.n*px*px > 3e5), who = new Set(mine.map(t => { let b = 0, bd = 1e12; for (const p of parts) for (let q = 0; q < p.n; q += 5) { const i = p.cells[q], d = (i % w-t.i % w)**2+(Math.floor(i/w)-Math.floor(t.i/w))**2; if (d < bd) { bd = d; b = p.no; } } return b; })), keep = parts.filter(p => who.has(p.no) || p.n*px*px > 6e6);
      if (who.size < 2 && !(k < 2 && keep.length > 1)) { for (const i of c.cells) id[i] = c.no; next.push(c); continue; }
      const mineC = new Uint8Array(w*h); for (const i of c.cells) { mineC[i] = 1; id[i] = 0; } let q = [], got = new Map(keep.map(p => [p.no, []])); for (const p of keep) for (const i of p.cells) { id[i] = p.no; q.push(i); got.get(p.no).push(i); } // 남은 자리는 가까운 쪽 방이 갖는다
      while (q.length) { const z = []; for (const i of q) for (const j of [i-1, i+1, i-w, i+w]) if (mineC[j] && !id[j]) { id[j] = id[i]; got.get(id[i]).push(j); z.push(j); } q = z; }
      // 한 줄로 이어질 벽 사이가 비었으면 그 선에서 나눈다
      const bar = bridges(), reg = new Uint8Array(w*h); for (const s0 of c.cells) { if (reg[s0] || bar[s0]) continue; const z = [s0], cnt = new Map(); reg[s0] = 1; for (let a = 0; a < z.length; a++) { const i = z[a]; cnt.set(id[i], (cnt.get(id[i]) || 0)+1); for (const j of [i-1, i+1, i-w, i+w]) if (mineC[j] && !reg[j] && !bar[j]) { reg[j] = 1; z.push(j); } } const [no2, m] = [...cnt].sort((a, b) => b[1]-a[1])[0]; if (m > z.length*.7) for (const i of z) id[i] = no2; }
      for (const l of got.values()) l.length = 0; for (const i of c.cells) got.get(id[i])?.push(i);
      for (const p of keep) { const cells = Int32Array.from(got.get(p.no)); next.push({ ...p, cells, n:cells.length, r:c.r, border:false }); } } list = next; }
  for (const c of list) comps[c.no] = c;
  // 막았던 만큼 다시 부풀린다. 문에서는 양쪽이 가운데서 만난다
  const own = new Int32Array(w*h), far = new Float32Array(w*h).fill(1e6), B = []; const top = Math.ceil(Math.max(R0, ...list.map(c => c.r*px))*1.12/px*2)+4; for (let i = 0; i < top; i++) B.push([]);
  for (const c of list) for (const i of c.cells) { own[i] = c.no; far[i] = 0; const x = i % w; if (!(x && x < w-1 && i >= w && i < w*(h-1) && id[i-1] === c.no && id[i+1] === c.no && id[i-w] === c.no && id[i+w] === c.no)) B[0].push(i); }
  for (let t = 0; t < top; t++) for (let k = 0; k < B[t].length; k++) { const i = B[t][k]; if (far[i]*2 < t-1) continue; const c = comps[own[i]], x = i % w; for (const [j, s] of [[i-1, 1],[i+1, 1],[i-w, 1],[i+w, 1],[i-w-1, d2],[i-w+1, d2],[i+w-1, d2],[i+w+1, d2]]) { if (j < 0 || j >= w*h || Math.abs(j % w-x) > 1 || wall[j]) continue; if (s > 1 && wall[i+(j % w-x)] && wall[j-(j % w-x)]) continue; const v = far[i]+s; if (v < far[j]-.01 && v <= c.r*1.12+1) { far[j] = v; own[j] = c.no; const u = Math.min(top-1, Math.floor(v*2)); if (u >= t) B[u].push(j); } } }
  // 방마다 모양 만들기
  const V = W.filter(s => Math.abs(s[0]-s[2]) < 3 && Math.abs(s[1]-s[3]) > 60), Z = W.filter(s => Math.abs(s[1]-s[3]) < 3 && Math.abs(s[0]-s[2]) > 60), box = new Map();
  for (let i = 0; i < w*h; i++) { const n = own[i]; if (!n) continue; const x = i % w, y = (i-x)/w, b = box.get(n); if (!b) box.set(n, [x, y, x, y, 1]); else { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; b[4]++; } }
  let rooms = [];
  const home = new Map(labels.map(t => [t, own[t.i] || near(t, own)])), count = n => labels.filter(t => home.get(t) === n).length;
  for (const t of [...labels]) { const n = home.get(t); if (!n || count(n) < 2) continue; const x = t.i % w, y = (t.i-x)/w, m = Math.ceil(900/px); let bn = 0, bd = 1e9; for (let b = -m; b <= m; b++) for (let a = -m; a <= m; a++) { const X = x+a, Y = y+b, k = X >= 0 && Y >= 0 && X < w && Y < h ? own[Y*w+X] : 0; if (k && k !== n && a*a+b*b < bd && !count(k) && !comps[k].border && (box.get(k)?.[4] || 0)*px*px > 3e6) { bd = a*a+b*b; bn = k; } } if (bn) home.set(t, bn); } // 벽에 걸쳐 적힌 이름은 이름 없는 옆방 것
  for (const [n, b] of box) { const c = comps[n], area = b[4]*px*px/1e6; if (c.border || area < 1.2 || area > 600) continue;
    const mine = labels.filter(t => home.get(t) === n).sort((p, r) => /실명|room/i.test(r.layer)-/실명|room/i.test(p.layer)), name = [...new Set(mine.map(t => t.s))].slice(0, 2).join('·'); if (NOTROOM.test(name)) continue;
    const s = shape(n, b); if (!s) continue; const heat = ht.reduce((m, l) => m+(l.some(p => { const X = Math.floor((p[0]-x0)/px), Y = Math.floor((p[1]-y0)/px); return own[Y*w+X] === n; }) ? 1 : 0), 0);
    rooms.push({ name, poly:s.poly, open:s.open, area:area2(s.poly)/1e6, heat, box:[b[0], b[1], b[2], b[3]] }); }
  // 다른 방을 품고 있는 이름 없는 덩어리는 건물 바깥이다
  const big = rooms.filter(r => r.area > 3.4); rooms = rooms.filter(r => r.name || r.area > 3.4 || !big.length).filter(r => r.name || !big.some(o => o !== r && o.area > 3.4 && inside(r.poly, o.poly)) );
  rooms.sort((a, b) => (b.heat > 3)-(a.heat > 3) || !!b.name-!!a.name || /화장실|욕실|창고/.test(a.name)-/화장실|욕실|창고/.test(b.name) || b.area-a.area); rooms = rooms.slice(0, 40);
  const seen = {}; let k = 0; for (const r of rooms) { if (!r.name) r.name = `방 ${++k}`; else if (seen[r.name]) r.name += ` ${++seen[r.name]}`; seen[r.name] ||= 1; }
  const mx = Math.min(...rooms.flatMap(r => r.poly.map(p => p[0]))), my = Math.min(...rooms.flatMap(r => r.poly.map(p => p[1])));
  for (const r of rooms) { r.poly = r.poly.map(p => [Math.round(p[0]-mx), Math.round(p[1]-my)]); delete r.box; }
  // 문이 열리는 둥근 선으로 문 자리를 찾는다
  for (const a of cad.arcs) { if (a.s < 1.2 || a.s > 1.9 || a.r < 550 || a.r > 1300) continue; const m = p => { const [x, y] = rot(p[0], p[1]); return [x-mx, y-my]; }, c = m(a.c), ends = [m(a.pts[0]), m(a.pts.at(-1))];
    for (const r of rooms) { let best = null, bd = 380; r.poly.forEach((p, e) => { const z = r.poly[(e+1) % r.poly.length], l = Math.hypot(z[0]-p[0], z[1]-p[1]); if (l < a.r+120) return; const ux = (z[0]-p[0])/l, uy = (z[1]-p[1])/l, off = q => Math.abs((q[0]-p[0])*uy-(q[1]-p[1])*ux), on = q => (q[0]-p[0])*ux+(q[1]-p[1])*uy;
        for (const q of ends) { const d = Math.max(off(c), off(q)), t = (on(c)+on(q))/2; if (Math.abs(off(c)-off(q)) < 80 && d < bd && t > a.r/2-60 && t < l-a.r/2+60) { bd = d; best = { e, l, t:Math.min(l-a.r/2-50, Math.max(a.r/2+50, t)) }; } } });
      if (best && !r.open.some(o => o.e === best.e && Math.abs(o.t*best.l-best.t) < (o.w+a.r)/2+40)) r.open.push({ e:best.e, t:best.t/best.l, w:Math.round(a.r), k:'door' }); } }
  return { rooms, px, th, off:[mx, my], why:rooms.length ? '' : '닫힌 방 모양을 못 찾았어요.' };

  function shape(n, b){
    const X0 = x0+b[0]*px-px, X1 = x0+(b[2]+1)*px+px, Y0 = y0+b[1]*px-px, Y1 = y0+(b[3]+1)*px+px, uniq = a => { a.sort((p, r) => p-r); const o = []; for (const v of a) if (!o.length || v-o.at(-1) > 6) o.push(v); return o; };
    const touch = (s, v) => { for (let t = 0; t <= 6; t++) { const X = Math.floor((s[0]+(s[2]-s[0])*t/6-x0)/px), Y = Math.floor((s[1]+(s[3]-s[1])*t/6-y0)/px); for (const d of [-2, -1, 1, 2]) { const i = v ? Y*w+X+d : (Y+d)*w+X; if (own[i] === n) return true; } } return false; };
    const gx = uniq([X0, X1, ...V.filter(s => s[0] > X0 && s[0] < X1 && Math.max(s[1], s[3]) > Y0 && Math.min(s[1], s[3]) < Y1 && touch(s, 1)).map(s => s[0])]), gy = uniq([Y0, Y1, ...Z.filter(s => s[1] > Y0 && s[1] < Y1 && Math.max(s[0], s[2]) > X0 && Math.min(s[0], s[2]) < X1 && touch(s, 0)).map(s => s[1])]);
    if (gx.length > 400 || gy.length > 400) return null; const nx = gx.length-1, ny = gy.length-1, on = new Uint8Array(nx*ny); let sum = 0, bad = 0, tot = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const cw = gx[i+1]-gx[i], ch = gy[j+1]-gy[j], a = Math.max(1, Math.min(14, Math.round(cw/px))), d = Math.max(1, Math.min(14, Math.round(ch/px))); let c = 0, m = 0;
      for (let v = 0; v < d; v++) for (let u = 0; u < a; u++) { const X = Math.floor((gx[i]+cw*(u+.5)/a-x0)/px), Y = Math.floor((gy[j]+ch*(v+.5)/d-y0)/px); m++; if (own[Y*w+X] === n || (wall[Y*w+X] && [1, -1, w, -w].filter(e => own[Y*w+X+e] === n).length > 1)) c++; }
      const f = c/m, A = cw*ch; if (f > .5) { on[j*nx+i] = 1; sum += A; bad += (1-f)*A; } else bad += f*A; tot += f*A; }
    let P = outline(on, nx, ny).map(([i, j]) => [gx[i], gy[j]]); if (P.length < 4) return null;
    if (bad/tot > .14) { const m = new Uint8Array((b[2]-b[0]+1)*(b[3]-b[1]+1)), mw = b[2]-b[0]+1; for (let y = b[1]; y <= b[3]; y++) for (let x = b[0]; x <= b[2]; x++) if (own[y*w+x] === n) m[(y-b[1])*mw+x-b[0]] = 1; P = thin(outline(m, mw, b[3]-b[1]+1).map(([i, j]) => [x0+(b[0]+i)*px, y0+(b[1]+j)*px]), px*2.2); return P.length > 3 && P.length < 60 ? { poly:P, open:[] } : null; } // 비스듬한 벽
    const doors = []; P = flat(P, doors); if (P.length < 4) return null;
    const open = []; for (const d of doors) { const e = P.findIndex((p, k) => { const z = P[(k+1) % P.length], v = Math.abs(p[0]-z[0]) < 1; return v === d.v && Math.abs((v ? p[0] : p[1])-d.at) < 60 && (d.mid-(v ? p[1] : p[0]))*(d.mid-(v ? z[1] : z[0])) < 0; }); if (e < 0) continue; const p = P[e], z = P[(e+1) % P.length], a = d.v ? p[1] : p[0], c = d.v ? z[1] : z[0], len = Math.abs(c-a), t = (d.mid-a)/(c-a), o = Math.min(d.w, len-40); if (t*len-o/2 > 5 && t*len+o/2 < len-5) open.push({ e, t, w:Math.round(o), k:'door' }); }
    return { poly:P, open };
  }
}
const area2 = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i+1) % p.length]; return s+a[0]*b[1]-b[0]*a[1]; }, 0)/2);
const pip = (p, x, y) => { let c = false; for (let i = 0, j = p.length-1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0]) c = !c; return c; };
const inside = (out, inn) => inn.filter(q => pip(out, q[0], q[1])).length > inn.length*.7;
// 칸 묶음의 바깥 둘레. 가장 큰 덩어리만
function outline(on, nx, ny){
  const seen = new Int32Array(nx*ny); let bn = 0, bs = 0, no = 0; for (let s = 0; s < nx*ny; s++) { if (!on[s] || seen[s]) continue; no++; const q = [s]; seen[s] = no; for (let a = 0; a < q.length; a++) { const i = q[a], x = i % nx; for (const j of [x ? i-1 : -1, x < nx-1 ? i+1 : -1, i-nx, i+nx]) if (j >= 0 && j < nx*ny && on[j] && !seen[j]) { seen[j] = no; q.push(j); } } if (q.length > bs) { bs = q.length; bn = no; } }
  if (!bn) return []; const at = (x, y) => x >= 0 && y >= 0 && x < nx && y < ny && seen[y*nx+x] === bn; let st = -1; for (let s = 0; s < nx*ny; s++) if (seen[s] === bn) { st = s; break; }
  const sx = st % nx, sy = (st-sx)/nx, P = [[sx, sy]]; let x = sx, y = sy, d = 0; // 오른쪽으로 출발, 안쪽이 오른손
  const go = [[1,0],[0,1],[-1,0],[0,-1]], R = [[0,0],[-1,0],[-1,-1],[0,-1]], Lf = [[0,-1],[0,0],[-1,0],[-1,-1]];
  for (let k = 0; k < 4*nx*ny+8; k++) { x += go[d][0]; y += go[d][1]; const r = at(x+R[d][0], y+R[d][1]), l = at(x+Lf[d][0], y+Lf[d][1]); let nd = d; if (l && r) nd = (d+3) % 4; else if (l && !r) nd = (d+3) % 4; else if (!r) nd = (d+1) % 4; if (x === sx && y === sy) break; if (nd !== d) P.push([x, y]); d = nd; }
  return P; }
// 문 자리로 튀어나온 턱과 아주 얕은 요철을 편다
function flat(P, doors){
  const len = (a, b) => Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]); let sg = 0; P.forEach((a, i) => { const b = P[(i+1) % P.length]; sg += a[0]*b[1]-b[0]*a[1]; }); sg = Math.sign(sg);
  const clean = Q => { for (let k = 0; k < Q.length && Q.length > 4;) { const a = Q[(k-1+Q.length) % Q.length], b = Q[k], c = Q[(k+1) % Q.length]; if (len(a, b) < 1 || Math.abs((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])) < 1) { Q.splice(k, 1); k = Math.max(0, k-1); } else k++; } return Q; };
  P = clean(P.map(p => [...p]));
  for (let pass = 0; pass < 200; pass++) { let best = null, bd = 1e9; const n = P.length; if (n <= 4) break;
    for (let k = 0; k < n; k++) { const a = P[(k-1+n) % n], b = P[k], c = P[(k+1) % n], d = P[(k+2) % n], s1 = ((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))*sg, s2 = ((c[0]-b[0])*(d[1]-c[1])-(c[1]-b[1])*(d[0]-c[0]))*sg, W = len(b, c), h = Math.min(len(a, b), len(c, d));
      if (s1 > 0 && s2 > 0 && h < 320 && W < 2600 && (h < 60 || W > 150 || h < 130)) { if (h < bd) { bd = h; best = [k, h, W >= 600 && h > 25]; } } // 바깥으로 나온 턱(문 자리)
      else if (s1 < 0 && s2 < 0 && h < 45) { if (h < bd) { bd = h; best = [k, h, false]; } } // 얕은 홈
      else if (s1*s2 < 0 && W < 45) { if (W < bd) { bd = W; best = [k, 0, false, 1]; } } } // 작은 계단
    if (!best) break; const [k, h, door, step] = best, a = P[(k-1+n) % n], b = P[k], c = P[(k+1) % n], d = P[(k+2) % n], v = Math.abs(b[0]-c[0]) < 1;
    if (step) { if (v) { if (len(a, b) > len(c, d)) { c[1] = b[1]; d[1] = b[1]; } else { b[1] = c[1]; a[1] = c[1]; } } else if (len(a, b) > len(c, d)) { c[0] = b[0]; d[0] = b[0]; } else { b[0] = c[0]; a[0] = c[0]; } }
    else { const m = len(a, b) <= len(c, d) ? a : d; if (v) { b[0] = c[0] = m[0]; } else { b[1] = c[1] = m[1]; } if (door) doors.push({ v, at:v ? m[0] : m[1], mid:v ? (b[1]+c[1])/2 : (b[0]+c[0])/2, w:len(b, c) }); }
    P = clean(P); }
  return P; }
function thin(p, e){ const f = (a, b) => { let m = 0, k = 0; const [x, y] = p[a], [u, v] = p[b], l = Math.hypot(u-x, v-y) || 1; for (let i = a+1; i < b; i++) { const d = Math.abs((p[i][0]-x)*(v-y)-(p[i][1]-y)*(u-x))/l; if (d > m) { m = d; k = i; } } return m > e ? [...f(a, k), ...f(k, b).slice(1)] : [p[a], p[b]]; }; let k = 0; p.forEach((q, i) => { if (Math.hypot(q[0]-p[0][0], q[1]-p[0][1]) > Math.hypot(p[k][0]-p[0][0], p[k][1]-p[0][1])) k = i; }); p = [...p, p[0]]; return [...f(0, k), ...f(k, p.length-1).slice(1, -1)]; }

// 확인용 그림. 도면 선과 찾은 방을 한 장으로
export function sketch(cad, size = 1500){ const keep = cad.segs.filter(s => !/에스로|난방/.test(s[4])), xs = keep.flatMap(s => [s[0], s[2]]).sort((a, b) => a-b), ys = keep.flatMap(s => [s[1], s[3]]).sort((a, b) => a-b); if (!xs.length) return null; const x0 = xs[Math.floor(xs.length*.003)], x1 = xs[Math.floor(xs.length*.997)], y0 = ys[Math.floor(ys.length*.003)], y1 = ys[Math.floor(ys.length*.997)], k = size/Math.max(x1-x0, y1-y0, 1), c = document.createElement('canvas'); c.width = (x1-x0)*k+40; c.height = (y1-y0)*k+40; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#222'; g.lineWidth = 1.2; g.beginPath(); for (const s of keep) { g.moveTo((s[0]-x0)*k+20, (s[1]-y0)*k+20); g.lineTo((s[2]-x0)*k+20, (s[3]-y0)*k+20); } g.stroke(); g.fillStyle = '#c0143c'; for (const t of cad.texts) { const f = Math.max(9, t.h*k); g.font = `${f}px Pretendard, sans-serif`; g.textAlign = 'center'; g.fillText(t.s, (t.x-x0)*k+20, (t.y-y0)*k+20); } return { c, k, x0:x0-20/k, y0:y0-20/k }; }

// "거실 450x600, 작은방 가로 300 세로 330" 처럼 적은 크기를 읽는다. 단위가 없으면 수의 크기로 센치, 미터, 밀리를 가린다
export function readSizes(text){ const U = { mm:1, '밀리':1, cm:10, '센':10, '㎝':10, m:1000, '미':1000 }, u = v => v && U[v.toLowerCase()], out = [];
  const t = text.replace(/(^|[^\d.])(\d{1,2}),(\d{3})(?!\d)/g, '$1$2$3'), re = /([^\d,;\n]*?)\s*(\d+(?:\.\d+)?)\s*(mm|cm|㎝|m|밀리|센|미)?(?:치|티미터|티|터|미터)?\s*(?:x|×|\*|곱하기|에|,|세로|\s)+\s*(\d+(?:\.\d+)?)\s*(mm|cm|㎝|m|밀리|센|미)?(?:치|티미터|티|터|미터)?/gi;
  for (const m of t.matchAll(re)) { const a = +m[2], b = +m[4], ua = u(m[3]) || u(m[5]), ub = u(m[5]) || u(m[3]); let k = ua || (Math.max(a, b) >= 1000 ? (Math.min(a, b) < 900 ? 10 : 1) : Math.max(a, b) >= 30 ? 10 : 1000), w = a*k, h = b*(ub || k); out.push({ name:m[1].replace(/가로|크기/g, '').trim().replace(/(은|는)$/, ''), w:Math.round(w), h:Math.round(h), ok:w >= 900 && h >= 900 && w <= 30000 && h <= 30000 }); }
  return out; }
