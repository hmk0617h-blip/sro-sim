// 링크 하나로 현장을 연다. 도면은 주소의 # 뒤에만 들어 있어서 서버로 가지 않는다.
// 담는 것: { n 이름, r [[방 이름, 모서리, 문과 창]], s 벽 { walls, floor, doors, wins, stairs }, g 1이면 추천대로 깔아서 연다, p 깔아 둔 온수 배관 [[방 번호, 분배기 x, z, 벽 방향 x, z, [[첫 칸 i, j, 'R5D2…']]]] }
const b64 = u => { let s = ''; for (const v of u) s += String.fromCharCode(v); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (b, T, max = 1e9) => { const r = new Blob([b]).stream().pipeThrough(T).getReader(), out = []; let n = 0; for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > max) { r.cancel(); throw Error('size'); } out.push(value); } return new Uint8Array(await new Blob(out).arrayBuffer()); };
const word = (s, n) => String(s ?? '').replace(/[<>&"'`\\\u0000-\u001f]/g, '').trim().slice(0, n);
const num = v => { if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > 3e5) throw Error('num'); return v; }, list = (a, n, f) => { if (!Array.isArray(a) || a.length > n) throw Error('list'); return a.map(f); };
const pt = p => { if (p?.length !== 2) throw Error('pt'); return [num(p[0]), num(p[1])]; }, poly = p => { const q = list(p, 400, pt); if (q.length < 3) throw Error('poly'); return q; };
function any(v, d = 0){ if (d > 8) throw Error('deep'); if (v === null || typeof v === 'boolean') return v; if (typeof v === 'number') return num(v); if (typeof v === 'string') return word(v, 40); if (Array.isArray(v)) return list(v, 4000, q => any(q, d+1)); if (typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => /^[a-z]\w{0,11}$/i.test(k) && !/^(constructor|prototype)$/.test(k)).map(([k, q]) => [k, any(q, d+1)])); throw Error('kind'); }
const GO = { R:[1, 0], D:[0, 1], L:[-1, 0], U:[0, -1] };
function walk(l){ let [i, j, t] = l; if (![i, j].every(v => Number.isInteger(v) && Math.abs(v) < 500) || !/^([RDLU]\d{0,3}){1,3000}$/.test(t)) throw Error('walk'); const out = [[i, j]]; for (const [, d, n] of t.matchAll(/([RDLU])(\d*)/g)) { for (let k = +(n || 1); k > 0; k--) out.push([i += GO[d][0], j += GO[d][1]]); if (out.length > 5000) throw Error('walk'); } return out; }
export function check(o){ // 남이 만든 링크일 수 있으니 숫자와 짧은 이름만 받는다
  const rooms = list(o?.r, 60, r => ({ name:word(r[0], 30) || '방', poly:poly(r[1]), open:any(list(r[2] || [], 200, q => q)) })); if (!rooms.length) throw Error('none');
  const s = o.s ? { walls:list(o.s.walls, 2000, w => ({ p:poly(w.p), h:list(w.h || [], 200, poly) })), floor:list(o.s.floor || [], 200, poly), doors:any(list(o.s.doors || [], 400, q => q)), wins:any(list(o.s.wins || [], 400, q => q)), stairs:any(list(o.s.stairs || [], 100, q => q)) } : null;
  const int = (v, m) => { if (!Number.isInteger(v) || Math.abs(v) > m) throw Error('int'); return v; }, pipes = list(o.p || [], 60, q => ({ room:rooms[int(q[0], 59)] ? q[0] : 0, dev:{ x:num(q[1]), z:num(q[2]), nx:int(q[3], 1), nz:int(q[4], 1) }, loops:list(q[5], 20, walk) }));
  return { pipes, name:word(o.n, 60) || '받은 현장', rooms, sh:s && s.walls.length ? s : null, go:o.g === 1 }; }
export const encode = async o => b64(await pipe(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('deflate-raw')));
export const decode = async s => check(JSON.parse(new TextDecoder().decode(await pipe(raw(s), new DecompressionStream('deflate-raw'), 2e6))));
export const inLink = h => /^#d=([\w-]{20,60000})$/.exec(h)?.[1] || null;
