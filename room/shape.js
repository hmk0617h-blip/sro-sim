// 차콜 하판·상판 한 칸 모양. 엄마 선물 앱의 stage.js에서 가져온 것(실제 도면 치수)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { H, UPH } from './real.js';
export const C = .1515;
function paint(g, col){ g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count*3), u = new Float32Array(p.count*2), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { k.set(col(p.getY(i), n.getY(i))); k.toArray(c, i*3); u[i*2] = p.getX(i)/C+.5; u[i*2+1] = p.getZ(i)/C+.5; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; }
function extrude(shape, y0, h, seg = 7){ const g = new THREE.ExtrudeGeometry(shape, { depth:h, bevelEnabled:false, curveSegments:seg }); g.rotateX(-Math.PI/2); g.translate(0, y0, 0); return g; }
// 옆면을 층층이 돌려 깎는다. 모서리는 살짝 접어서 빛이 걸린다. prof: [[반지름, 높이], ...] 바깥 아래에서 안쪽 위로
const shade = y => { const t = Math.max(0, Math.min(1, y/.0167)), v = .1+.3*t; return new THREE.Color(v, v*1.01, v*.98); };
function ringSide(prof, a0, a1, seg, cx, cz, col){ const P = [], N = [], K = [], U = []; for (let k = 0; k+1 < prof.length; k++) { const [r0, y0] = prof[k], [r1, y1] = prof[k+1], l = Math.hypot(r1-r0, y1-y0) || 1, nr = (y1-y0)/l, ny = (r0-r1)/l;
    for (let i = 0; i < seg; i++) { const A = a0+(a1-a0)*i/seg, B = a0+(a1-a0)*(i+1)/seg, v = (r, y, a) => { P.push(cx+Math.cos(a)*r, y, cz+Math.sin(a)*r); N.push(Math.cos(a)*nr, ny, Math.sin(a)*nr); const c = col ? col(y, ny) : ny > .9 ? new THREE.Color('#fff') : shade(y); K.push(c.r, c.g, c.b); U.push((cx+Math.cos(a)*r)/C+.5, (cz+Math.sin(a)*r)/C+.5); }; v(r0, y0, A); v(r1, y1, A); v(r1, y1, B); v(r0, y0, A); v(r1, y1, B); v(r0, y0, B); } }
  if (!col) for (const [a, sg] of [[a0, 1],[a1, -1]]) for (const [r, y0, y1] of [[prof[1][0], .001, prof[3][1]],[prof[5][0], prof[4][1], prof.at(-1)[1]]]) { const nx = Math.sin(a)*sg, nz = -Math.cos(a)*sg, q = [[0, y0],[r, y0],[r, y1],[0, y1]], o = sg > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]; for (const k of o) { const [b, y] = q[k], c = shade(y*.8); P.push(cx+Math.cos(a)*b, y, cz+Math.sin(a)*b); N.push(nx, 0, nz); K.push(c.r, c.g, c.b); U.push(.5, .5); } } // 판 가장자리의 평평한 옆면
  const g = new THREE.BufferGeometry(); for (const [n, a, d] of [['position', P, 3],['normal', N, 3],['color', K, 3],['uv', U, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, d)); return g; }
const LOWER = { water:{ h:.0245, a:.0081, f:.0051 }, elec:{ h:.0200, a:.0062, f:.0039 } }, domeOf = ({ h, a, f }) => { const r = C/2-a, l = h-UPH; return [[r, f],[r, f+.0002],[r, l-.0004],[r-.0004, l],[.0655, l],[.0655, h-.0007],[.0648, h],[.0001, h]]; }; // 배관을 잡아 주는 벽, 상판이 얹히는 턱, 윗면
 // 배관이 돌아 나가는 홈의 바깥 벽
function wedge(o){ // 홈 사이 세모 받침: 두 곧은 홈과 둥근 홈이 만나 생기는 자리. 상판 나사가 여기에 박힌다
  const h = C/2, a = o.a, HOLD = h+a, x1 = h-Math.sqrt(HOLD*HOLD-(h-a)**2), s = new THREE.Shape(); s.moveTo(a, -a); s.lineTo(x1, -a); const t0 = Math.atan2(a-h, x1-h), t1 = Math.atan2(x1-h, a-h)-Math.PI*2; for (let i = 1; i < 4; i++) { const t = t0+((t1+Math.PI*2)-t0)*i/4; s.lineTo(h+Math.cos(t)*HOLD, -(h+Math.sin(t)*HOLD)); } s.lineTo(a, -x1); s.closePath();
  return paint(extrude(s, .001, o.h-UPH-.001, 5), (y, n) => n > .5 ? '#a9aaa6' : y > .008 ? '#6a6b68' : '#2c2d2b'); }
function lowerCell(seg = 8, o = LOWER.water){ const DOME = domeOf(o), parts = [], h = C/2, q = Math.PI/2;
  for (let k = 0; k < 4; k++) { const sx = k === 0 || k === 3 ? -1 : 1, sz = k < 2 ? -1 : 1, a = [0, q, 2*q, 3*q][k]; parts.push(ringSide(DOME, a, a+q, seg, sx*h, sz*h)); const w = wedge(o); w.rotateY(k*q); const u = w.attributes.uv, p = w.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i)/C+.5, p.getZ(i)/C+.5); parts.push(w); }
  const base = new THREE.BoxGeometry(C, o.f, C); base.translate(0, o.f/2, 0); parts.push(paint(base, () => '#3b3c39')); return mergeGeometries(parts); }
function upperCell(){ // 돌기가 빠져나오는 둥근 구멍이 뚫린 얇은 판
  const h = C/2-.0002, r = .0662, s = new THREE.Shape(), q = Math.PI/2;
  s.moveTo(-h+r, -h); s.lineTo(h-r, -h); s.absarc(h, -h, r, Math.PI, q, true); s.lineTo(h, h-r); s.absarc(h, h, r, 3*q, Math.PI, true);
  s.lineTo(-h+r, h); s.absarc(-h, h, r, 0, -q, true); s.lineTo(-h, -h+r); s.absarc(-h, -h, r, q, 0, true);
  return paint(extrude(s, H.water-UPH, UPH, 12), (y, n) => n > .5 ? '#ffffff' : '#3a3a39');
}
const LOCK = (() => { const s = new THREE.Shape(), w = .031, d = .0042; s.moveTo(-w, -d); s.lineTo(-w+.004, 0); s.lineTo(-w, d); s.lineTo(w, d); s.lineTo(w-.004, 0); s.lineTo(w, -d); s.closePath(); return extrude(s, 0, .0004); })(); // 하판끼리 맞물리는 나비 모양 이음쇠
export function tube(pts, r, col, seg = 12){ // 바닥에 누운 관
  const n = pts.length, pos = [], nor = [], uv = [], cc = [], idx = [], c = new THREE.Color(col); let len = 0;
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i-1)], b = pts[Math.min(n-1, i+1)]; let dx = b[0]-a[0], dz = b[2]-a[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (i) len += Math.hypot(pts[i][0]-pts[i-1][0], pts[i][2]-pts[i-1][2]);
    for (let k = 0; k <= seg; k++) { const t = k/seg*Math.PI*2, cs = Math.cos(t), sn = Math.sin(t), nx = -dz*cs, nz = dx*cs; pos.push(pts[i][0]+nx*r, pts[i][1]+sn*r, pts[i][2]+nz*r); nor.push(nx, sn, nz); uv.push(len/.45, k/seg); cc.push(c.r, c.g, c.b); }
    if (i) for (let k = 0; k < seg; k++) { const o = (i-1)*(seg+1)+k, q = o+seg+1; idx.push(o, q, o+1, q, q+1, o+1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.setIndex(idx); return g;
}
export { lowerCell, upperCell, LOWER, LOCK };
