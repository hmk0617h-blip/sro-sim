// 현장과 제품을 그리는 곳. 화면 단위는 m, 받는 값은 mm.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { P, key, occ, zone, runs, inPoly, exits, terminalOf, breaks } from './core.js';
import { H, UPH, tx, setWalls, walls, charMat, pipeMat as pipeSkin, sheetMat, woodMat, concMat, wallMat } from './real.js';

const M = v => v/1000, C = M(P), Y0 = .002; // 하판 바닥 높이(단열 시트 2mm 위)
let EL = false, TOP = Y0+H.water; const under = t => t === 'elec' ? .0036 : .0051; // 전열선 판은 20mm, 온수 판은 24.5mm. under: 홈 바닥 높이
const WALL = 2.3, LOWWALL = .36;
export const LOOPS = ['#ff5c5c','#4dabf7','#51cf66','#e599f7','#3bc9db','#ffd43b','#f783ac','#a9e34b'];
const WIRE = '#e25414', PIPE = '#e3e2dc';
const ELEC = ['#ff7a1a','#ffb13d','#ff5a36','#ffd08a'];
export const loopColor = (l, n) => (l.t === 'elec' ? ELEC : LOOPS)[(l.ln ? l.ln-1 : n) % (l.t === 'elec' ? ELEC : LOOPS).length];
const rnd = (i, j) => { const s = Math.sin(i*127.1+j*311.7)*43758.5; return s-Math.floor(s); };

// ── 그림 무늬 ──
function tex(size, draw, rep){ const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const cloud = (x, s, n, al) => { const c = document.createElement('canvas'); c.width = c.height = n; const y = c.getContext('2d'); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const g = Math.random()*255 | 0; y.fillStyle = `rgb(${g},${g},${g})`; y.fillRect(i, j, 1, 1); } x.globalAlpha = al; x.globalCompositeOperation = 'soft-light'; x.imageSmoothingQuality = 'high'; const d = document.createElement('canvas'); d.width = d.height = n+4; const w = d.getContext('2d'); for (const a of [2-n, 2, 2+n]) for (const b of [2-n, 2, 2+n]) w.drawImage(c, a, b); const q = s/n; x.drawImage(d, -2*q, -2*q, (n+4)*q, (n+4)*q); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; };
// 차콜 판 겉: 회색으로 쓸린 결 사이로 안 쓸린 검은 비늘 얼룩이 남는다(실제 시공 사진). 돌기 4×4개를 한 장에 그려 돌기마다 무늬가 다르다
const NA = 4, noise = (n, seed) => { const g = new Float32Array(n*n); let s = seed; for (let i = 0; i < g.length; i++) { s = s*16807%2147483647; g[i] = s/2147483647; } return (x, y) => { x = ((x%n)+n)%n; y = ((y%n)+n)%n; const i = x | 0, j = y | 0, u = x-i, v = y-j, a = u*u*(3-2*u), b = v*v*(3-2*v), I = (i+1)%n, J = (j+1)%n; return (g[j*n+i]*(1-a)+g[j*n+I]*a)*(1-b)+(g[J*n+i]*(1-a)+g[J*n+I]*a)*b; }; };
let skinC = null;
function skin(){ if (skinC) return skinC; const s = 1024, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'), im = x.createImageData(s, s), d = im.data, f = [noise(16, 11), noise(26, 23), noise(58, 5), noise(120, 77), noise(9, 91), noise(300, 41)], q = s/NA; // 결을 비스듬히 겹쳐 네모난 무늬가 안 보이게 한다
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const u = i/s, v = j/s, wx = f[0]((u+v)*16, (v-u)*16)-.5, wy = f[0]((2*u-v)*16+5, (u+2*v)*16+9)-.5, U = u+wx*.045, V = v+wy*.045, a = f[1]((2*U+V)*26, (2*V-U)*26)*.4+f[2]((U-2*V)*58, (2*U+V)*58)*.33+f[3]((U+2*V)*120, (V-2*U)*120)*.27, big = f[4]((u+v)*9, (v-u)*9), fine = f[5]((u+v)*300, (v-u)*300), streak = f[2]((u*3)*58, (v*3+u)*58)*.5+fine*.5;
      const dx = Math.abs(i/q-Math.round(i/q)), dy = Math.abs(j/q-Math.round(j/q)), flow = Math.max(Math.exp(-dx*dx*900), Math.exp(-dy*dy*900))*.17; let t = (a-.36+(big-.5)*.34)/.24; t = t < 0 ? 0 : t > 1 ? 1 : t; t = t*t*(3-2*t);
      const g = 70+t*44+(streak-.5)*34*t+(fine-.5)*16-flow*120*a, o = (j*s+i)*4; d[o] = g*.985; d[o+1] = g; d[o+2] = g*.975; d[o+3] = 255; }
  x.putImageData(im, 0, 0); return skinC = c; }
const PX = 151.5, ATLAS = Math.min(innerWidth, innerHeight) < 700 ? 1024 : 2048;
function atlas(draw, bump){ const s = bump ? 1024 : ATLAS; return tex(s, x => { if (bump) { x.fillStyle = '#b4b4b4'; x.fillRect(0, 0, s, s); x.globalAlpha = .16; x.drawImage(skin(), 0, 0, s, s); x.globalAlpha = 1; } else { x.imageSmoothingQuality = 'high'; x.drawImage(skin(), 0, 0, s, s); } const m = s/NA/PX; for (let j = -1; j <= NA; j++) for (let i = -1; i <= NA; i++) { x.save(); x.translate((i+.5)*s/NA, (j+.5)*s/NA); x.scale(m, m); draw(x, bump, i, j); x.restore(); } }, true); }
const ink = (x, bump, a) => { x.strokeStyle = bump ? `rgba(0,0,0,${Math.min(1, a*1.5)})` : `rgba(18,19,18,${a})`; x.fillStyle = x.strokeStyle; };
function gridLines(x, bump, cx, cz, r, step, w, a){ x.save(); x.beginPath(); x.arc(cx, cz, r, 0, 7); x.clip(); ink(x, bump, a); x.lineWidth = w; x.beginPath(); for (let v = -Math.floor(r/step)*step; v <= r; v += step) { x.moveTo(cx+v, cz-r); x.lineTo(cx+v, cz+r); x.moveTo(cx-r, cz+v); x.lineTo(cx+r, cz+v); } x.stroke(); x.restore(); }
const dot = (x, bump, a, b, r) => { x.fillStyle = bump ? '#000' : '#0d0e0d'; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
const QUAD = [[-1,-1],[1,-1],[1,1],[-1,1]], HC = PX/2;
const lowArt = (x, bump) => { for (const [a, b] of QUAD) { gridLines(x, bump, a*HC, b*HC, 64.4, 17, bump ? 1.6 : .75, bump ? .5 : .42); dot(x, bump, a*13.2, b*13.2, 1.7); } }; // 돌기마다 바둑판 홈, 세모 받침마다 나사 구멍
const upArt = (x, bump) => { ink(x, bump, bump ? .6 : .5); x.lineWidth = bump ? 1.2 : .7; x.beginPath(); x.moveTo(-HC, 0); x.lineTo(HC, 0); x.moveTo(0, -HC); x.lineTo(0, HC); x.stroke(); for (const [a, b] of QUAD) { dot(x, bump, a*13.2, b*13.2, 1.9); if (!bump) { x.strokeStyle = 'rgba(200,202,198,.22)'; x.lineWidth = .9; x.beginPath(); x.arc(a*HC, b*HC, 67.4, 0, 7); x.stroke(); } } };
const T = {
  low: b => atlas(lowArt, b), up: b => atlas(upArt, b),
  tlow: b => atlas((x, bump, i, j) => { for (const [a, c] of QUAD) if ((i+j+(a+c)/2+9)%2) gridLines(x, bump, a*HC, c*HC, 54, 17, 1.9, .8); }, b), // 터미널 돌기는 홈이 더 굵다
  term: () => tex(1024, (x, s) => { x.drawImage(skin(), 0, 0, 512, 512, 0, 0, s, s); x.fillStyle = 'rgba(112,113,111,.62)'; x.fillRect(0, 0, s, s); const m = s/303, n = noise(40, 7); // 매끈한 판에 물 얼룩, 여덟 귀와 가운데 나사
    x.fillStyle = 'rgba(48,50,50,.16)'; for (let l = 0; l < 3; l++) for (const [cx, cz, rx, rz] of [[151, 42, 52, 34],[151, 262, 52, 34],[151, 104, 26, 34],[151, 204, 24, 28]]) { x.beginPath(); for (let k = 0; k < 90; k++) { const t = k/90*Math.PI*2, w = (.62+n(20+Math.cos(t)*9+cx*.1, 20+Math.sin(t)*9+cz*.1)*.75)*(1-l*.16); x.lineTo((cx+Math.cos(t)*rx*w)*m, (cz+Math.sin(t)*rz*w)*m); } x.fill(); }
    for (const [a, b] of [[151.5,151.5],[63,14],[240,14],[63,289],[240,289],[14,63],[289,63],[14,240],[289,240]]) { x.fillStyle = 'rgba(15,15,14,.7)'; x.beginPath(); x.arc(a*m, b*m, 4.1*m, 0, 7); x.fill(); const g = x.createRadialGradient((a-1)*m, (b-1)*m, 0, a*m, b*m, 3.3*m); g.addColorStop(0, '#f0dca8'); g.addColorStop(1, '#9a7638'); x.fillStyle = g; x.beginPath(); x.arc(a*m, b*m, 3.2*m, 0, 7); x.fill(); x.strokeStyle = '#4d3a1b'; x.lineWidth = .7*m; x.beginPath(); x.moveTo((a-1.8)*m, b*m); x.lineTo((a+1.8)*m, b*m); x.moveTo(a*m, (b-1.8)*m); x.lineTo(a*m, (b+1.8)*m); x.stroke(); } }),
  ins: () => tex(1024, (x, s) => { x.fillStyle = '#d3d6d8'; x.fillRect(0, 0, s, s); for (const [n, a] of [[6,.3],[24,.22],[90,.25],[400,.2]]) cloud(x, s, n, a); x.strokeStyle = 'rgba(70,100,190,.5)'; x.lineWidth = 1.1; for (let i = 0; i < 10; i++) { const v = (i+.5)*s/10; x.setLineDash(i%5 ? [7, 6] : []); x.beginPath(); x.moveTo(v, 0); x.lineTo(v, s); x.moveTo(0, v); x.lineTo(s, v); x.stroke(); } // 은박에 파란 눈금과 잔글씨
    x.setLineDash([]); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { x.save(); x.translate((i+.32+(j%2)*.3)*s/3, (j+.5)*s/3); x.rotate(-.5); x.fillStyle = 'rgba(48,78,170,.75)'; for (let k = 0; k < 6; k++) x.fillRect(k*7, 0, 4.5, 7+(k*5%3)); x.fillStyle = 'rgba(214,92,70,.8)'; x.beginPath(); x.arc(-8, 4, 4.5, 0, 7); x.fill(); x.restore(); } }, true),
  roll: () => tex(512, (x, s) => { x.fillStyle = '#c9ccce'; x.fillRect(0, 0, s, s); x.translate(s/2, s/2); for (let r = 40; r < 256; r += 6.5) { x.strokeStyle = '#5f6366'; x.lineWidth = 1.5; x.beginPath(); for (let t = 0; t <= 60; t++) { const a = t/60*Math.PI*2, q = r+t/60*6.5+Math.sin(a*3+r)*.6; x.lineTo(Math.cos(a)*q, Math.sin(a)*q); } x.stroke(); } x.fillStyle = '#8a6b45'; x.beginPath(); x.arc(0, 0, 40, 0, 7); x.fill(); x.fillStyle = '#17130e'; x.beginPath(); x.arc(0, 0, 33, 0, 7); x.fill(); }),
  wood: () => tex(1024, (x, s) => { for (let r = 0; r < 6; r++) { let p = -Math.random()*400; while (p < s) { const w = 340+Math.random()*260, l = 58+Math.random()*12; x.fillStyle = `hsl(33 34% ${l}%)`; x.fillRect(p, r*s/6, w, s/6);
      for (let k = 0; k < 26; k++) { x.strokeStyle = `hsla(28,35%,${l-18}%,${Math.random()*.25})`; x.beginPath(); const y = r*s/6+Math.random()*s/6; x.moveTo(p, y); x.bezierCurveTo(p+w*.3, y+6, p+w*.6, y-6, p+w, y); x.stroke(); }
      x.fillStyle = 'rgba(60,35,15,.5)'; x.fillRect(p, r*s/6, 2, s/6); x.fillRect(p, r*s/6, w, 1.5); p += w; } } }, true),
  concrete: () => tex(512, (x, s) => { x.fillStyle = '#86837d'; x.fillRect(0, 0, s, s); for (const [n, a] of [[5,.22],[13,.2],[40,.2],[120,.2],[512,.3]]) cloud(x, s, n, a); x.fillStyle = 'rgba(40,38,35,.5)'; for (let i = 0; i < 60; i++) { x.beginPath(); x.arc(Math.random()*s, Math.random()*s, Math.random()*1.4+.3, 0, 7); x.fill(); } }, true),
  flow: () => { const t = tex(64, (x, s) => { x.fillStyle = '#000'; x.fillRect(0, 0, s, s); const g = x.createLinearGradient(0, 0, s, 0); g.addColorStop(0, '#000'); g.addColorStop(.75, '#fff'); g.addColorStop(.8, '#000'); x.fillStyle = g; x.fillRect(0, 0, s, s); }, true); return t; },
};

// ── 실물 모양 ──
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
const DOMET = [[.0692,.001],[.0676,.004],[.0676,.0148],[.0668,.0155],[.0560,.0155],[.0557,.0192],[.0548,.0201],[.0001,.0201]]; // 터미널은 턱이 더 넓다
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
// 터미널 판(홈페이지 도면): 가운데가 비어 관이 모이고, 네 귀퉁이와 긴 변 가운데만 돌기가 있다. 긴 쪽이 x
const LANE = .0168, TLOW = .0155;
function termLower(){
  const parts = [], A = 2*C, B = C, dark = '#757671', put = (g, c = () => '#8d8e88') => parts.push(paint(g, c));
  const dome = (x, z, a0, a1) => parts.push(ringSide(DOMET, -a1, -a0, Math.round((a1-a0)*9), x, z));
  const q = Math.PI/2; dome(-A+.0003, B-.0003, 0, q); dome(A-.0003, B-.0003, q, 2*q); dome(A-.0003, -B+.0003, 2*q, 3*q); dome(-A+.0003, -B+.0003, 3*q, 4*q); dome(0, B-.0003, 0, 2*q); dome(0, -B+.0003, 2*q, 4*q);
  const base = new THREE.BoxGeometry(2*A-.0006, .001, 2*B-.0006); base.translate(0, .0005, 0); put(base, () => '#a9aaa4');
  const bar = (w, d, y, hh) => { const s = new THREE.Shape(), a = w/2, b = d/2, r = Math.min(a, b)*.999; s.moveTo(-a+r, -b); s.lineTo(a-r, -b); s.absarc(a-r, -b+r, r, -Math.PI/2, 0, false); s.lineTo(a, b-r); s.absarc(a-r, b-r, r, 0, Math.PI/2, false); s.lineTo(-a+r, b); s.absarc(-a+r, b-r, r, Math.PI/2, Math.PI, false); s.lineTo(-a, -b+r); s.absarc(-a+r, -b+r, r, Math.PI, Math.PI*1.5, false); return extrude(s, y, hh, 4); };
  const rib = (x, z, w, d, ry = 0) => { for (const [q, y, hh, c] of [[0, .001, TLOW-.0022, '#b9bab5'],[.0009, TLOW-.0012, .0012, '#d6d7d2']]) { const g = bar(w-q, d-q, y, hh); g.rotateY(ry); g.translate(x, 0, z); put(g, (yy, n) => n > .5 ? c : yy > .009 ? '#80817d' : '#3a3b39'); } };
  const boss = (x, z) => { for (const [r, y, hh, c] of [[.0058, .001, TLOW-.001, '#c6c7c2'],[.0019, TLOW, .0002, '#0b0b0b']]) { const g = new THREE.CylinderGeometry(r, r, hh, 14); g.translate(x, y+hh/2, z); put(g, (yy, n) => n > .5 ? c : '#6b6c69'); } }; boss(-C, 0); boss(C, 0);
  for (let k = -4; k <= 4; k++) { const l = k ? .036 : .062; for (const s of [-1, 1]) rib(s*(A-l/2-.0004), k*LANE, l, .0026); rib(0, k*LANE, k ? .07 : .13, .0026); }
  for (const x of [-C, C]) for (const s of [-1, 1]) for (let k = -3; k <= 3; k++) { const l = k ? .034 : .062; rib(x+k*LANE, s*(B-l/2-.0004), .0034, l); }
  for (const [x, z] of [[-A, B],[-A, -B],[A, B],[A, -B],[0, B],[0, -B]]) for (const s of x ? [-Math.sign(x)] : [-1, 1]) { const t = -Math.sign(z), o = .096*Math.SQRT1_2; rib(x+s*o, z+t*o, .024, .009, s*t > 0 ? Math.PI/4 : -Math.PI/4); }
  const g = mergeGeometries(parts), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i)/C, p.getZ(i)/C); return g;
}
function termUpper(){ const h = C-.0004, r = .0568, s = new THREE.Shape(), q = Math.PI/2; s.moveTo(-h+r, -h); s.lineTo(h-r, -h); s.absarc(h, -h, r, Math.PI, q, true); s.lineTo(h, h-r); s.absarc(h, h, r, 3*q, Math.PI, true); s.lineTo(-h+r, h); s.absarc(-h, h, r, 0, -q, true); s.lineTo(-h, -h+r); s.absarc(-h, -h, r, q, 0, true);
  const g = paint(extrude(s, TLOW, .0046, 14), (y, n) => n > .5 ? '#ffffff' : '#444444'), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i)/(2*C)+.5, p.getZ(i)/(2*C)+.5); return g; }
// 관 한 가닥이 터미널 안에서 가는 길: [벽에서 안쪽으로, 옆으로] (m)
function lanePath(n, s0){ const l = (n-4.5)*LANE, sg = Math.sign(l), out = [[s0, l]], r = C/2;
  if (n === 4 || n === 5) { const a = 3.05*C, b = 4*C; for (let t = 0; t <= 12; t++) { const e = t/12, m = e*e*(3-2*e); out.push([a+(b-a)*e, l+(sg*C/2-l)*m]); } return out; }
  const D = ((n < 4 ? n : 9-n)+.5)*C, q = Math.max(.034, Math.min(r, D-s0)); for (let t = 0; t <= 8; t++) { const a = t/8*Math.PI/2; out.push([D-q+q*Math.sin(a), l+sg*q*(1-Math.cos(a))]); } out.push([D, sg*C*1.001]); return out; }
export function tube(pts, r, col, seg = 12){ // 바닥에 누운 관
  const n = pts.length, pos = [], nor = [], uv = [], cc = [], idx = [], c = new THREE.Color(col); let len = 0;
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i-1)], b = pts[Math.min(n-1, i+1)]; let dx = b[0]-a[0], dz = b[2]-a[2]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (i) len += Math.hypot(pts[i][0]-pts[i-1][0], pts[i][2]-pts[i-1][2]);
    for (let k = 0; k <= seg; k++) { const t = k/seg*Math.PI*2, cs = Math.cos(t), sn = Math.sin(t), nx = -dz*cs, nz = dx*cs; pos.push(pts[i][0]+nx*r, pts[i][1]+sn*r, pts[i][2]+nz*r); nor.push(nx, sn, nz); uv.push(len/.45, k/seg); cc.push(c.r, c.g, c.b); }
    if (i) for (let k = 0; k < seg; k++) { const o = (i-1)*(seg+1)+k, q = o+seg+1; idx.push(o, q, o+1, q, q+1, o+1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); g.setIndex(idx); return g;
}

// 길이로 잰 자리: 가장 가까운 곳까지의 길이, 그 사이만 잘라 내기, 촘촘히 나누기
const arcs = p => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i-1]+Math.hypot(p[i][0]-p[i-1][0], p[i][2]-p[i-1][2])); return c; };
function arcAt(p, c, x, z){ let best = [1e9, 0]; for (let i = 1; i < p.length; i++) { const a = p[i-1], b = p[i], dx = b[0]-a[0], dz = b[2]-a[2], l = dx*dx+dz*dz || 1e-9, t = Math.max(0, Math.min(1, ((x-a[0])*dx+(z-a[2])*dz)/l)), d = Math.hypot(a[0]+dx*t-x, a[2]+dz*t-z); if (d < best[0]) best = [d, c[i-1]+(c[i]-c[i-1])*t]; } return best[1]; }
function arcPos(p, c, s){ let i = 1; while (i < p.length-1 && c[i] < s) i++; const l = c[i]-c[i-1] || 1, t = Math.max(0, Math.min(1, (s-c[i-1])/l)); return p[i-1].map((v, k) => v+(p[i][k]-v)*t); }
function slice(p, c, a, b){ if (b-a < .002) return null; return [arcPos(p, c, a), ...p.filter((_, i) => c[i] > a+.001 && c[i] < b-.001), arcPos(p, c, b)]; }
const pieces = (p, c, gaps) => { const out = []; let a = 0; for (const [s, e] of [...gaps, [c.at(-1), null]]) { const q = slice(p, c, a, s); if (q) out.push(q); a = e; } return out; };

const labels = new Map();
function label(text, o = {}){
  const id = text+JSON.stringify(o); let t = labels.get(id);
  if (!t) { const c = document.createElement('canvas'), x = c.getContext('2d'), f = '700 44px Pretendard, "Malgun Gothic", sans-serif'; x.font = f; const w = Math.max(64, x.measureText(text).width+36); c.width = w; c.height = 64; x.font = f;
    if (o.bg) { x.fillStyle = o.bg; x.beginPath(); x.roundRect(1, 3, w-2, 58, 29); x.fill(); } x.fillStyle = o.fg || '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w/2, 34);
    const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; t = { m, r:w/64 }; labels.set(id, t); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:t.m, depthTest:false, transparent:true, toneMapped:false })); const h = o.h || .15; s.scale.set(h*t.r, h, 1); s.renderOrder = 20; return s;
}

export function createStage(canvas, onFrame){
  const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, .02, 120);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55;
  const sun = new THREE.DirectionalLight('#fff9f0', 2.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .01; scene.add(sun, sun.target);
  const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true; ctl.dampingFactor = .12; ctl.maxPolarAngle = 1.5; ctl.minDistance = .25; ctl.maxDistance = 40; ctl.zoomToCursor = true;
  let dirty = 3; renderer.shadowMap.autoUpdate = false; const wake = (n = 2) => { dirty = Math.max(dirty, n); if (n > 2) renderer.shadowMap.needsUpdate = true; }; ctl.addEventListener('change', () => wake());

  const phase = { value:new THREE.Vector2() }, SC = `(1./${C})`;
  function plateMat(make, solid){ const map = make(), bump = make(true), rough = map.clone(); rough.colorSpace = THREE.NoColorSpace; const m = new THREE.MeshStandardMaterial({ map, bumpMap:bump, bumpScale:.8, roughnessMap:rough, roughness:1.35, metalness:.03, vertexColors:true });
    m.onBeforeCompile = s => { s.uniforms.uPhase = phase; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uPhase;').replace('#include <uv_vertex>', `#include <uv_vertex>
      { vec2 cu = uv;\n${solid ? '' : `#ifdef USE_INSTANCING\ncu += floor(instanceMatrix[3].xz*${SC}-uPhase+.001);\n#endif\n`}cu /= ${NA}.; vMapUv = cu; vBumpMapUv = cu; vRoughnessMapUv = cu; }`); }; m.customProgramCacheKey = () => 'plate'+!!solid; return m; }
  const mat = {
    low:charMat(tx, tx.low), lowE:charMat(tx, tx.lowE), up:charMat(tx, tx.up), tlow:charMat(tx), term:charMat(tx),
    pipe:pipeSkin(new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.27, emissive:'#ffffff', emissiveMap:T.flow(), emissiveIntensity:0 })),
    ins:sheetMat(tx), tape:new THREE.MeshStandardMaterial({ color:'#eef0f1', roughness:.16, metalness:.75 }), foamed:new THREE.MeshStandardMaterial({ color:'#e8e9e7', roughness:.95 }), rollEnd:new THREE.MeshStandardMaterial({ map:T.roll(), roughness:.9 }),
    foam:new THREE.MeshStandardMaterial({ color:'#f59ab2', roughness:1 }),
    spot:new THREE.MeshBasicMaterial({ color:'#ffc4d2', transparent:true, opacity:.9, side:THREE.DoubleSide }),
    wood:woodMat(tx),
    conc:concMat(tx),
    wall:wallMat({ color:'#f1ede5', roughness:.9 }), cap:new THREE.MeshStandardMaterial({ color:'#2a2825', roughness:.9 }),
    leaf:new THREE.MeshStandardMaterial({ color:'#a9744f', roughness:.5 }), step:new THREE.MeshStandardMaterial({ color:'#b9b5ad', roughness:.85 }), pane:new THREE.MeshStandardMaterial({ color:'#c9dbe6', emissive:'#cfe0ea', emissiveIntensity:.6, roughness:.12 }),
    skirt:new THREE.MeshStandardMaterial({ color:'#26201d', roughness:.6 }), wood2:new THREE.MeshStandardMaterial({ color:'#6b3f26', roughness:.55 }), frame:new THREE.MeshStandardMaterial({ color:'#f3f3f1', roughness:.4 }),
    glass:new THREE.MeshStandardMaterial({ color:'#c9dbe6', emissive:'#cfe0ea', emissiveIntensity:.75, transparent:true, opacity:.9, roughness:.08 }),
    chrome:new THREE.MeshStandardMaterial({ color:'#e6e9ea', metalness:1, roughness:.12 }), brass:new THREE.MeshStandardMaterial({ color:'#c99a45', metalness:.95, roughness:.28 }), cream:new THREE.MeshStandardMaterial({ color:'#e9e6d8', roughness:.5 }), tag:new THREE.MeshStandardMaterial({ color:'#ffe62e', roughness:.6 }), lock:new THREE.MeshStandardMaterial({ color:'#1b1b1a', roughness:.8 }),
    steel:new THREE.MeshStandardMaterial({ color:'#8d9194', roughness:.55, metalness:.35 }),
    white:new THREE.MeshStandardMaterial({ color:'#f4f4f2', roughness:.4 }), tube:new THREE.MeshPhysicalMaterial({ color:'#f1f2ee', roughness:.38, clearcoat:.35, clearcoatRoughness:.35 }), wire:new THREE.MeshStandardMaterial({ color:WIRE, roughness:.42 }), cord:new THREE.MeshStandardMaterial({ color:'#151515', roughness:.5 }),
  };
  const streak = tex(128, (x, n) => { x.fillStyle = '#27aef2'; x.fillRect(0, 0, n, n); const g = x.createLinearGradient(0, 0, n, 0); g.addColorStop(0, '#27aef200'); g.addColorStop(.55, '#d8f5ff'); g.addColorStop(.72, '#27aef200'); x.fillStyle = g; x.fillRect(0, 0, n, n); });
  mat.water = new THREE.MeshBasicMaterial({ map:streak, transparent:true, toneMapped:false }); mat.clear = new THREE.MeshBasicMaterial({ color:'#ffffff', transparent:true, opacity:.34, depthWrite:false, toneMapped:false });
  mat.puddle = new THREE.MeshBasicMaterial({ color:'#3dbcf6', transparent:true, opacity:.62, depthWrite:false, toneMapped:false, side:THREE.DoubleSide }); mat.drop = new THREE.MeshBasicMaterial({ color:'#7fd8ff', transparent:true, toneMapped:false });
  mat.bang = new THREE.SpriteMaterial({ map:tex(128, (x, n) => { x.clearRect(0, 0, n, n); x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.fillStyle = '#e5251b'; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.roundRect(55, 26, 18, 48, 9); x.fill(); x.beginPath(); x.arc(64, 92, 10, 0, 7); x.fill(); }), depthTest:false, transparent:true, toneMapped:false });
  mat.fat = new THREE.MeshBasicMaterial({ vertexColors:true, toneMapped:false });
  for (const k of ['low','lowE','up','tlow','term']) { const m = mat[k+'G'] = mat[k].clone(); m.onBeforeCompile = mat[k].onBeforeCompile; m.customProgramCacheKey = mat[k].customProgramCacheKey; } for (const m of [mat.lowG, mat.lowEG, mat.upG, mat.tlowG, mat.termG]) { m.transparent = true; m.opacity = .82; }
  mat.lineLow = new THREE.LineBasicMaterial({ color:'#0b0c0a', transparent:true, opacity:.3 }); mat.lineUp = new THREE.LineBasicMaterial({ color:'#0c0c0c', transparent:true, opacity:.25 });
  const tall = g => { g.scale(1, H.water/.0201, 1); return g; }, geo = { low:lowerCell(9), lowS:lowerCell(5), lowE:lowerCell(9, LOWER.elec), lowES:lowerCell(5, LOWER.elec), up:upperCell(), tlow:tall(termLower()), tup:tall(termUpper()), lock:LOCK, key:(() => { const g = LOCK.clone().scale(.965, 1, .8); return g; })() };
  mat.key = charMat(tx, null, { vertexColors:false, tint:.8 });
  mat.seam = new THREE.MeshBasicMaterial({ color:'#070707', transparent:true, opacity:.8 });

  const world = new THREE.Group(), house = new THREE.Group(), own = new THREE.Group(), insp = new THREE.Group(); scene.add(world, insp); world.add(house, own); insp.visible = false;
  const L = {}; for (const n of ['base','ins','gap','low','bond','pipe','trk','up','fin','heat','dev','flow','hint','num','ghost','mark','turn','sel']) { L[n] = new THREE.Group(); world.add(L[n]); }
  const wipe = g => { for (const o of [...g.children]) { g.remove(o); o.traverse(c => { if (c.geometry && !Object.values(geo).includes(c.geometry)) c.geometry.dispose(); if (c.isInstancedMesh) c.dispose(); if (c.isSprite) c.material.dispose(); }); } };

  let room = null, grid = null, st = null, view = 'orbit', site = { x:0, z:0, yaw:0, pitch:-.45 }, spread = 0, spreadTo = 0, run = 0, tw = null, go = null, fat = false, heatTex = null, saved = null;

  // ── 집과 벽 ──
  let houseReady = null;
  function loadHouse(url){ houseReady ||= new GLTFLoader().loadAsync(url).then(g => { g.scene.traverse(o => { if (!o.isMesh) return; o.castShadow = !/glass|유리/.test(o.material.name); o.receiveShadow = true; if (o.material.name === '맨바닥') { o.visible = false; } });
      const b = new THREE.Box3().setFromObject(g.scene), s = b.getSize(new THREE.Vector3()), f = new THREE.Mesh(new THREE.PlaneGeometry(s.x, s.z), mat.conc.clone()); f.material.map = mat.conc.map.clone(); f.material.map.repeat.set(s.x/2, s.z/2);
      f.rotation.x = -Math.PI/2; f.position.set((b.min.x+b.max.x)/2, -.003, (b.min.z+b.max.z)/2); f.receiveShadow = true; house.add(g.scene, f); wake(4); return true; }); return houseReady; }
  // 도면에서 읽은 건물 전체: 벽, 문, 창, 계단, 바닥 (mm 자료)
  let names = [], shellNow = null; const top = new THREE.Group(), tags = new THREE.Group(); world.add(top, tags);
  function buildShell(sh){
    wipe(own); wipe(top); const bag = new Map(), put = (m, g, t) => { const k = t ? 't' : 'o', b = bag.get(k+m.uuid) || { m, t, g:[] }; b.g.push(g.index ? g.toNonIndexed() : g); bag.set(k+m.uuid, b); };
    const bx = (m, x0, x1, y0, y1, z0, z1, t) => { if (x1-x0 < .003 || y1-y0 < .003 || z1-z0 < .003) return; const g = new THREE.BoxGeometry(x1-x0, y1-y0, z1-z0); g.translate((x0+x1)/2, (y0+y1)/2, (z0+z1)/2); if (m !== mat.wall) return put(m, g, t); const n = g.toNonIndexed(); n.clearGroups(); split(n, 12, 18, t); };
    const pick2 = (g, a, n) => { const q = new THREE.BufferGeometry(); for (const k of ['position','normal','uv']) { const t = g.attributes[k]; q.setAttribute(k, new THREE.BufferAttribute(t.array.slice(a*t.itemSize, (a+n)*t.itemSize), t.itemSize)); } return q; };
    const split = (g, a, b, t) => { const n = g.attributes.position.count; put(mat.cap, pick2(g, a, b-a), t); if (a) put(mat.wall, pick2(g, 0, a), t); if (n > b) put(mat.wall, pick2(g, b, n-b), t); };
    for (const w of sh.walls) { const q = shapeOf(w.p); for (const o of w.h) q.holes.push(shapeOf(o)); const g = new THREE.ExtrudeGeometry(q, { depth:WALL, bevelEnabled:false, curveSegments:1 }); g.rotateX(-Math.PI/2); for (const e of g.groups) put(e.materialIndex ? mat.wall : mat.cap, pick2(g, e.start, e.count)); }
    // s0~s1은 벽을 따라, d0~d1은 벽 두께 쪽
    for (const [L, door] of [[sh.doors, true], [sh.wins, false]]) for (const d of L) { const [x0, z0, x1, z1] = d.q.map(M), v = d.v, a = v ? z0 : x0, b = v ? z1 : x1, c = v ? x0 : z0, e = v ? x1 : z1, w = b-a, f = .045, F = (m, s0, s1, y0, y1, d0, d1, t) => v ? bx(m, d0, d1, y0, y1, s0, s1, t) : bx(m, s0, s1, y0, y1, d0, d1, t);
      if (d.off) { F(mat.wall, a, b, 0, WALL, c, e); continue; } F(mat.wall, a, b, 2.05, WALL, c, e, true);
      if (door) { if (w > 2.8 && !d.leaf.length) continue; for (const [p, q] of [[a, a+f], [b-f, b]]) F(mat.wood2, p, q, 0, 2.05, c-.01, e+.01); F(mat.wood2, a, b, 2.05-f, 2.05, c-.01, e+.01, true);
        for (const [h, o] of d.leaf) { const dx = M(o[0]-h[0]), dz = M(o[1]-h[1]), l = Math.hypot(dx, dz); if (l < .3) continue; const g = new THREE.BoxGeometry(l-.03, 2, .036); g.translate(l/2, 1.005, 0); g.rotateY(-Math.atan2(dz, dx)); g.translate(M(h[0]), 0, M(h[1])); put(mat.leaf, g); const k = new THREE.BoxGeometry(.11, .022, .11); k.translate(l-.09, .98, 0); k.rotateY(-Math.atan2(dz, dx)); k.translate(M(h[0]), 0, M(h[1])); put(mat.chrome, k); } }
      else { F(mat.wall, a, b, 0, .9, c, e); const m = (c+e)/2, g0 = m-.03, g1 = m+.03, n = Math.max(2, Math.round(w/1)); F(mat.frame, a, b, .9, .9+f, g0, g1); F(mat.frame, a, b, 2.05-f, 2.05, g0, g1); for (let i = 0; i <= n; i++) { const p = a+(w-f)*i/n; F(mat.frame, p, p+f, .9, 2.05, g0, g1); } F(mat.glass, a, b, .9, 2.05, m-.005, m+.005); } }
    for (const t of sh.stairs) { const [x0, z0, x1, z1] = [t.x0, t.y0, t.x1, t.y1].map(M), n = Math.max(3, t.n), inn = (x, z) => names.some(q => inPoly(q.poly, x*1000, z*1000)), rev = t.v ? inn(x1+.35, (z0+z1)/2) && !inn(x0-.35, (z0+z1)/2) : inn((x0+x1)/2, z1+.35) && !inn((x0+x1)/2, z0-.35), rise = Math.min(.17, (WALL-.2)/n);
      for (let i = 0; i < n; i++) { const a = rev ? n-1-i : i, y = rise*(i+1); t.v ? bx(mat.step, x0+(x1-x0)*a/n, x0+(x1-x0)*(a+1)/n, 0, y, z0, z1) : bx(mat.step, x0, x1, 0, y, z0+(z1-z0)*a/n, z0+(z1-z0)*(a+1)/n); } }
    for (const b of bag.values()) { const g = mergeGeometries(b.g.map(q => { for (const k of Object.keys(q.attributes)) if (!['position','normal','uv'].includes(k)) q.deleteAttribute(k); return q; })), o = new THREE.Mesh(g, b.m); o.castShadow = b.m !== mat.glass; o.receiveShadow = true; (b.t ? top : own).add(o); }
    for (const p of sh.floor) own.add(flat(p, -.004, mat.conc, 2)); }
  function patches(){ // 엄마가 직접 낸 문과 창은 벽에 덧붙여 보인다
    const g = new THREE.Group(), p = room.poly; for (const o of room.open || []) { if (o.d != null) continue; const a = p[o.e], b = p[(o.e+1) % p.length]; if (!a || !b) continue; const l = M(Math.hypot(b[0]-a[0], b[1]-a[1])), q = new THREE.Group(), w = M(o.w), dr = o.k === 'door', y0 = dr ? 0 : .9, add = (m, x0, x1, v0, v1, d) => { const e = new THREE.Mesh(new THREE.BoxGeometry(x1-x0, v1-v0, d), m); e.position.set((x0+x1)/2, (v0+v1)/2, 0); e.castShadow = e.receiveShadow = true; q.add(e); }, fm = dr ? mat.wood2 : mat.frame;
      add(dr ? mat.leaf : mat.pane, -w/2, w/2, y0, 2.05, .02); for (const [x0, x1, v0, v1] of [[-w/2, -w/2+.045, y0, 2.05], [w/2-.045, w/2, y0, 2.05], [-w/2, w/2, 2.005, 2.05], ...(dr ? [] : [[-w/2, w/2, .9, .945], [-.022, .022, .9, 2.05]])]) add(fm, x0, x1, v0, v1, .05); q.position.set(M(a[0]+(b[0]-a[0])*o.t), 0, M(a[1]+(b[1]-a[1])*o.t)); q.rotation.y = -Math.atan2(b[1]-a[1], b[0]-a[0]); g.add(q); } return g; }
  let patch = null;
  function buildOwn(){
    wipe(own); wipe(top); shellNow = null; const add = (g, m, sh = true) => { const o = new THREE.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; own.add(o); return o; }; const p = room.poly, th = .12;
    let sg = 0; p.forEach((a, i) => { const b = p[(i+1) % p.length]; sg += a[0]*b[1]-b[0]*a[1]; }); const out = sg > 0 ? 1 : -1, conv = k => { const a = p[(k-1+p.length) % p.length], b = p[k % p.length], c = p[(k+1) % p.length]; return ((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]))*out > 0; };
    p.forEach((a, i) => { const b = p[(i+1) % p.length], len = M(Math.hypot(b[0]-a[0], b[1]-a[1])), ux = M(b[0]-a[0])/len, uz = M(b[1]-a[1])/len, nx = uz*out, nz = -ux*out, ang = -Math.atan2(uz, ux);
      const box = (s0, s1, y0, y1, d0, d1, m, sh) => { if (s1-s0 < .004 || y1-y0 < .004) return; const g = new THREE.BoxGeometry(s1-s0, y1-y0, d1-d0), o = add(g, m, sh), s = (s0+s1)/2, d = (d0+d1)/2; o.position.set(M(a[0])+ux*s+nx*d, (y0+y1)/2, M(a[1])+uz*s+nz*d); o.rotation.y = ang; };
      const W = [mat.wall, mat.wall, mat.cap, mat.wall, mat.wall, mat.wall], ops = (room.open || []).filter(o => o.e === i).map(o => ({ ...o, a:o.t*len-M(o.w)/2, b:o.t*len+M(o.w)/2 })).sort((q, r) => q.a-r.a); const e0 = conv(i) ? -th : 0, e1 = conv(i+1) ? th : 0; let s = e0;
      for (const o of ops) { box(s, o.a, 0, WALL, 0, th, W); if (s === e0) box(0, o.a, 0, .08, -.008, 0, mat.skirt); else box(s, o.a, 0, .08, -.008, 0, mat.skirt); box(o.a, o.b, 2.05, WALL, 0, th, W); const f = .045;
        if (o.k === 'door') { box(o.a, o.a+f, 0, 2.05, -.01, th+.01, mat.wood2); box(o.b-f, o.b, 0, 2.05, -.01, th+.01, mat.wood2); box(o.a, o.b, 2.05-f, 2.05, -.01, th+.01, mat.wood2); }
        else { box(o.a, o.b, 0, .9, 0, th, W); box(o.a, o.b, .9, .9+f, .03, .09, mat.frame); box(o.a, o.b, 2.05-f, 2.05, .03, .09, mat.frame); for (const q of [o.a, (o.a+o.b)/2-f/2, o.b-f]) box(q, q+f, .9, 2.05, .03, .09, mat.frame); box(o.a, o.b, .9, 2.05, .055, .065, mat.glass, false); box(o.a, o.b, 0, .08, -.008, 0, mat.skirt); }
        s = o.b; }
      box(s, len+e1, 0, WALL, 0, th, W); box(Math.max(0, s), len, 0, .08, -.008, 0, mat.skirt); });
  }
  function boxAll(){ const q = names.flatMap(r => r.poly), xs = q.map(p => M(p[0])), zs = q.map(p => M(p[1])), q3 = house.visible && house.children.length ? new THREE.Box3().setFromObject(house) : null; if (q3 && !q3.isEmpty()) { xs.push(q3.min.x, q3.max.x); zs.push(q3.min.z, q3.max.z); } const b = { x0:Math.min(...xs)-.3, x1:Math.max(...xs)+.3, z0:Math.min(...zs)-.3, z1:Math.max(...zs)+.3 }; b.cx = (b.x0+b.x1)/2; b.cz = (b.z0+b.z1)/2; b.s = Math.max(b.x1-b.x0, b.z1-b.z0); return b; }
  const seen = () => pose === 'all' && names.length ? boxAll() : room.box;
  let picks = new Set(), laid = new Set(); mat.pick = new THREE.MeshBasicMaterial({ color:'#ff5f8f', transparent:true, opacity:.42, depthWrite:false, toneMapped:false, side:THREE.DoubleSide });
  function tagAll(){ wipe(tags); if (pose !== 'all') return; for (const n of names) if (picks.has(n.id) && !laid.has(n.id)) { const o = flat(n.poly, .03, mat.pick); o.receiveShadow = false; o.renderOrder = 4; tags.add(o); } const h = Math.min(1.1, Math.max(.3, seen().s*.024))*(cam.aspect < 1 ? 1.7 : 1); for (const n of names) { const s = label(n.skip ? n.name+' 뺌' : picks.has(n.id) ? '✓ '+n.name : n.name, { bg:n.skip ? '#8a8d92' : picks.has(n.id) ? '#d6336c' : '#17181a', h }); s.position.set(M(n.at[0]), .9, M(n.at[1])); tags.add(s); } }
  function sunRoom(){ const b = seen(); sun.position.set(b.cx+4, 9, b.cz-6); sun.target.position.set(b.cx, 0, b.cz); const q = b.s*.75+1; Object.assign(sun.shadow.camera, { left:-q, right:q, top:q, bottom:-q, near:Math.min(1, 6-q), far:Math.max(24, 16+q) }); sun.shadow.camera.updateProjectionMatrix(); }
  const shapeOf = p => { const s = new THREE.Shape(); p.forEach((q, i) => i ? s.lineTo(M(q[0]), -M(q[1])) : s.moveTo(M(q[0]), -M(q[1]))); return s; };
  function flat(p, y, m, rep){ const g = new THREE.ShapeGeometry(shapeOf(p)); g.rotateX(-Math.PI/2); if (rep) { const u = g.attributes.uv, q = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, q.getX(i)/rep, -q.getZ(i)/rep); } const o = new THREE.Mesh(g, m); o.position.y = y; o.receiveShadow = true; return o; }

  // ── 다른 방에 깔아 둔 것: 지금 방과 똑같이 한 번 그려 두고, 바뀐 방만 다시 그린다 ──
  const mates = new THREE.Group(), kept = new Map(), PART = ['ins','gap','low','bond','pipe','trk','up','fin','dev','flow','hint','num']; world.add(mates); let cheap = false;
  const boxOf = p => { const xs = p.map(q => M(q[0])), zs = p.map(q => M(q[1])), b = { x0:Math.min(...xs), x1:Math.max(...xs), z0:Math.min(...zs), z1:Math.max(...zs) }; b.cx = (b.x0+b.x1)/2; b.cz = (b.z0+b.z1)/2; b.s = Math.max(b.x1-b.x0, b.z1-b.z0); return b; };
  const phased = (m, ph) => { const c = m.clone(); c.onBeforeCompile = s => { m.onBeforeCompile(s); s.uniforms.uPhase = ph; }; c.customProgramCacheKey = m.customProgramCacheKey; return c; };
  function drawMate(n){ const was = { room, grid, st, sheet, fat, lines, joint, low:mat.low, up:mat.up }, mine = {}, g = new THREE.Group(), own = {}; for (const k of PART) { mine[k] = L[k]; g.add(own[k] = L[k] = new THREE.Group()); }
    try { room = { id:n.id, poly:n.poly, box:boxOf(n.poly) }; grid = n.grid; sheet = n.sheet; fat = false; cheap = true; const ph = { value:new THREE.Vector2(M(grid.ox)/C, M(grid.oy)/C) }; mat.low = phased(was.low, ph); mat.up = phased(was.up, ph); draw(n.L, { real:!hue || !(n.L.hub || n.L.loops.some(l => l.ln)), only:true, ln:hue > 0 ? hue : 0 }); own.mats = [mat.low, mat.up]; }
    finally { ({ room, grid, st, sheet, fat, lines, joint } = was); mat.low = was.low; mat.up = was.up; Object.assign(L, mine); cheap = false; if (st) setTall(st); }
    for (const k of ['ins','low','bond','pipe','trk','up','dev']) own[k].traverse(o => { if (k !== 'dev') o.castShadow = false; if (o.isMesh || o.isLine) o.frustumCulled = true; }); own.dev.traverse(o => { if (o.isSprite) o.visible = false; }); own.lid = n.L.up.length > 0; return { g, own }; }
  let hue = 0, mateList = []; // 배선을 볼 때는 다른 방까지 라인 색이 이어진다
  function setMates(list){ mateList = list; const want = new Set(); for (const n of list) { if (n.id === room.id || !n.L) continue; want.add(n.id); const k = JSON.stringify([n.poly, n.sheet, n.L, (n.L.hub || n.L.loops.some(l => l.ln)) && hue], (q, v) => q[0] === '_' ? undefined : v), h = kept.get(n.id); if (h?.k === k) continue; if (h) dropMate(n.id); const o = drawMate(n); mates.add(o.g); kept.set(n.id, { k, ...o }); } for (const id of [...kept.keys()]) if (!want.has(id)) dropMate(id); }
  function dropMate(id){ const h = kept.get(id); wipe(h.g); mates.remove(h.g); h.own.mats.forEach(m => m.dispose()); kept.delete(id); }
  function showMates(){ for (const { own:o } of kept.values()) { for (const k of ['ins','low','up','bond']) o[k].visible = L[k].visible; o.pipe.visible = L.pipe.visible && !(o.lid && o.up.visible); o.trk.visible = L.pipe.visible; } }

  function setRoom(r, g, sh, list = []){
    room = r; grid = g; names = list; const hs = r.src === 'house'; house.visible = hs; own.visible = top.visible = !hs; if (patch) { wipe(patch); world.remove(patch); patch = null; } if (hs) { wipe(own); wipe(top); shellNow = null; } else if (sh) { const k = JSON.stringify(sh); if (k !== shellNow) { buildShell(sh); shellNow = k; } patch = patches(); patch.scale.y = own.scale.y; world.add(patch); } else buildOwn(); lowTop();
    wipe(L.base); setWalls(r.poly); L.base.add(flat(r.poly, 0, mat.conc, 2.4));
    const e = new THREE.BufferGeometry().setFromPoints([...r.poly, r.poly[0]].map(p => new THREE.Vector3(M(p[0]), .004, M(p[1])))); L.base.add(new THREE.Line(e, new THREE.LineBasicMaterial({ color:'#ff5d86' })));
    r.box = boxOf(r.poly); setMates(list);
    sunRoom(); phase.value.set(M(g.ox)/C, M(g.oy)/C);
    heatTex = null; run = 0; if (pose === 'all') tagAll(); wake(4);
  }

  // ── 깔린 것 그리기 ──
  const mx = new THREE.Matrix4(), rq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v3 = new THREE.Vector3(), col = new THREE.Color();
  function cellsMesh(list, kind, m, full){
    const n = list.reduce((s, p) => s+p[2]*p[3], 0), o = new THREE.InstancedMesh(geo[kind === 'low' ? (EL ? 'lowE' : 'low')+(cheap || n > 700 ? 'S' : '') : kind], m, n), y = kind === 'up' ? TOP-H.water : Y0; let k = 0;
    for (const p of list) { col.setRGB(.88+.24*rnd(p[0], p[1]), p[3] > p[2] || (kind === 'up' && rnd(p[1], p[0]) > .5) ? 1 : 0, rnd(p[0]+7, p[1]+(kind === 'up' ? 31 : 3)));
      for (let j = p[1]; j < p[1]+p[3]; j++) for (let i = p[0]; i < p[0]+p[2]; i++) { mx.makeTranslation(M(grid.cx(i)), y, M(grid.cy(j))); o.setMatrixAt(k, mx); o.setColorAt(k++, col); } }
    o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o;
  }
  function locks(g, list){ const at = []; for (const [i, j, w, h] of list) { if (Math.max(w, h) < 4 && w*h < 4) continue; const x0 = M(grid.ox)+i*C, z0 = M(grid.oy)+j*C; for (const [a, b, r] of [[w/2, 0, 0],[w/2, h, 0],[0, h/2, 1],[w, h/2, 1]]) if (Number.isInteger(r ? b : a) && (r ? h : w) > 1) at.push([x0+a*C, z0+b*C, r]); } // 판 가장자리 가운데 이음쇠
    if (!at.length) return; const o = new THREE.InstancedMesh(geo.lock, mat.lock, at.length); at.forEach(([x, z, r], k) => { rq.setFromAxisAngle(up, r*Math.PI/2); mx.compose(v3.set(x, TOP+.0001, z), rq, one); o.setMatrixAt(k, mx); }); o.frustumCulled = false; o.receiveShadow = true; g.add(o); const q = new THREE.InstancedMesh(geo.key, mat.key, at.length); at.forEach(([x, z, r], k) => { rq.setFromAxisAngle(up, r*Math.PI/2); mx.compose(v3.set(x, TOP+.0004, z), rq, one); q.setMatrixAt(k, mx); }); q.frustumCulled = false; q.receiveShadow = true; g.add(q); } // 까만 틈 위에 차콜 이음쇠
  function plates(list, kind, soft){ const g = new THREE.Group(), n = list.filter(p => !p[4]); if (n.length) g.add(cellsMesh(n, kind, mat[(kind === 'low' && EL ? 'lowE' : kind)+(soft ? 'G' : '')], 0)); if (kind === 'low') locks(g, n);
    for (const p of list) if (p[4]) { const o = new THREE.Mesh(geo['t'+kind], kind === 'low' ? mat[soft ? 'tlowG' : 'tlow'] : mat[soft ? 'termG' : 'term']); o.position.set(M(grid.ox)+(p[0]+p[2]/2)*C, Y0, M(grid.oy)+(p[1]+p[3]/2)*C); if (p[3] > p[2]) o.rotation.y = Math.PI/2; o.castShadow = o.receiveShadow = !soft; g.add(o); }
    return g; }
  function seams(list, y, m, up2){ // 판과 판 사이 금. 하판은 돌기 위에만, 상판은 돌기 사이 살에만 보인다
    const a = [], cut = up2 ? [[.066, C-.066]] : [[0, .064],[C-.064, C]], q = .0004, seg = (x, z, dx, dz) => { for (const [s, e] of cut) a.push(x+dx*s, y, z+dz*s, x+dx*e, y, z+dz*e); };
    for (const [i, j, w, h, t] of list) { const x0 = M(grid.ox)+i*C, z0 = M(grid.oy)+j*C; if (t) { const x1 = x0+w*C-q, z1 = z0+h*C-q; a.push(x0+q,y,z0+q,x1,y,z0+q, x1,y,z0+q,x1,y,z1, x1,y,z1,x0+q,y,z1, x0+q,y,z1,x0+q,y,z0+q); continue; }
      for (let k = 0; k < w; k++) { seg(x0+k*C, z0+q, 1, 0); seg(x0+k*C, z0+h*C-q, 1, 0); } for (let k = 0; k < h; k++) { seg(x0+q, z0+k*C, 0, 1); seg(x0+w*C-q, z0+k*C, 0, 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); const o = new THREE.LineSegments(g, m), t = .0005, b = [], G = new THREE.Group(); for (let k = 0; k < a.length; k += 6) { const [x0, y0, z0, x1, , z1] = a.slice(k, k+6), w = Math.abs(x1-x0) > Math.abs(z1-z0) ? [0, t] : [t, 0], c = [[x0-w[0], z0-w[1]],[x1-w[0], z1-w[1]],[x1+w[0], z1+w[1]],[x0+w[0], z0+w[1]]]; for (const q of [0, 2, 1, 0, 3, 2]) b.push(c[q][0], y0, c[q][1]); }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(b, 3)); const e = new THREE.Mesh(f, mat.seam); e.frustumCulled = o.frustumCulled = false; G.add(e, o); return G; }
  function path(nodes, y){ // 꺾는 자리는 돌기를 따라 둥글게
    const out = [], n = nodes.length, r = C/2, pt = k => [M(grid.cx(nodes[k][0])), M(grid.cy(nodes[k][1]))];
    for (let k = 0; k < n; k++) { const [x, z] = pt(k);
      if (k && k < n-1) { const a = [nodes[k][0]-nodes[k-1][0], nodes[k][1]-nodes[k-1][1]], b = [nodes[k+1][0]-nodes[k][0], nodes[k+1][1]-nodes[k][1]];
        if (a[0] === b[0] && a[1] === b[1]) continue;
        for (let t = 0; t <= 10; t++) { const q = t/10*Math.PI/2, s = 1-Math.sin(q), c = 1-Math.cos(q); out.push([x-a[0]*r*s+b[0]*r*c, y, z-a[1]*r*s+b[1]*r*c]); } continue; }
      out.push([x, y, z]); }
    return out; }
  const pitch = n => n > 12 ? .6/n : .05, ports = (dev, n, total) => { const tx = -dev.nz, tz = dev.nx, o = (n-(total-1)/2)*pitch(total); return [M(dev.x)+tx*o+dev.nx*.055, M(dev.z)+tz*o+dev.nz*.055]; };

  function setTall(s){ const w = s.loops.some(l => l.t === 'water') || s.dev.water; EL = !w && (s.loops.some(l => l.t === 'elec') || !!s.dev.elec); TOP = Y0+(EL ? H.elec : H.water); plane.constant = -TOP; }
  function draw(state, opt = {}){
    st = state; setTall(state); const g = grid;
    for (const n of ['ins','gap','low','bond','pipe','trk','up','fin','dev','hint','num']) wipe(L[n]);
    for (const s of state.ins) { const c = stripPoly(s); if (c.length > 2) L.ins.add(flat(c, .0016, mat.ins, 1)); if (state.ins.includes(s-1)) for (const [a, b] of seamRuns(s)) { const t = new THREE.Mesh(new THREE.PlaneGeometry(sheet.dir ? b-a : .05, sheet.dir ? .05 : b-a).rotateX(-Math.PI/2), mat.tape), v = edgeAt(s); t.position.set(sheet.dir ? (a+b)/2 : v, .0018, sheet.dir ? v : (a+b)/2); t.receiveShadow = true; L.ins.add(t); } }
    const cov = occ(state.up), over = p => { for (let j = p[1]; j < p[1]+p[3]; j++) for (let i = p[0]; i < p[0]+p[2]; i++) if (!cov.has(key(i, j))) return false; return true; };
    if (state.low.length) L.low.add(plates(state.low, 'low'), seams(state.low.filter(p => !p[4] || !over(p)), TOP+.0003, mat.lineLow));
    if (state.up.length) L.up.add(plates(state.up, 'up'), seams(state.up.filter(p => !p[4]), TOP+.0004, mat.lineUp, true));
    const bond = new Set(state.bond), fo = [], sp = [], lump = [];
    for (const q of g.gaps) { if (bond.has(q.k)) { fo.push(extrude(shapeOf(q.poly), .001, TOP-.005+rnd(q.i, q.j)*.005)); const cx = q.poly.reduce((s, p) => s+p[0], 0)/q.poly.length, cz = q.poly.reduce((s, p) => s+p[1], 0)/q.poly.length, w = Math.min(.03, Math.sqrt(q.area)/1000*.35); for (let t = 0; t < 3; t++) lump.push([M(cx)+(rnd(q.i+t, q.j)-.5)*.08, M(cz)+(rnd(q.i, q.j+t)-.5)*.08, w*(.5+rnd(t, q.i)*.5), q]); }
      else if (opt.gaps) { const s = new THREE.ShapeGeometry(shapeOf(q.poly)); s.rotateX(-Math.PI/2); sp.push(s); } }
    if (fo.length) { const o = new THREE.Mesh(mergeGeometries(fo), mat.foam); o.castShadow = o.receiveShadow = true; L.bond.add(o); const ok = lump.filter(l => inPoly(l[3].poly, l[0]*1000, l[1]*1000)); if (ok.length) { const b = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mat.foam, ok.length); ok.forEach((l, i) => { mx.makeScale(l[2], l[2]*.6, l[2]); mx.setPosition(l[0], .018, l[1]); b.setMatrixAt(i, mx); }); b.frustumCulled = false; L.bond.add(b); } }
    if (sp.length) { const o = new THREE.Mesh(mergeGeometries(sp), mat.spot); o.position.y = .0034; L.gap.add(o); }
    drawPipes(opt);
    if (state.fin) { const f = flat(room.poly, TOP+.007, mat.wood, 1.4); L.fin.add(f); }
    const bare = !state.fin || opt.spread; for (const n of ['low','up','pipe','trk','bond','num']) L[n].visible = n === 'num' ? !opt.sheet : bare && !opt.sheet && !(opt.wide && n === 'up') && !(opt.only && (n === 'low' || n === 'bond')); L.ins.visible = !opt.only; if (!cheap) showMates();
    drawHints(opt); wake(3);
  }
  let sheet = { w:1, dir:0 }; const lo = () => sheet.dir ? room.box.z0 : room.box.x0, hi = () => sheet.dir ? room.box.z1 : room.box.x1, edgeAt = n => lo()+n*sheet.w;
  function stripPoly(n){ const k = sheet.dir, x0 = edgeAt(n)*1000, x1 = Math.min(edgeAt(n+1), hi())*1000; let out = room.poly; for (const [v, s] of [[x0, 1],[x1, -1]]) { const inp = out; out = []; inp.forEach((a, i) => { const c = inp[(i+1) % inp.length], ia = (a[k]-v)*s >= 0, ib = (c[k]-v)*s >= 0; if (ia) out.push(a); if (ia !== ib) { const t = (v-a[k])/(c[k]-a[k]); out.push([a[0]+(c[0]-a[0])*t, a[1]+(c[1]-a[1])*t]); } }); } return out; }
  function seamRuns(n){ const k = sheet.dir, v = edgeAt(n)*1000+.3, h = []; room.poly.forEach((a, i) => { const b = room.poly[(i+1) % room.poly.length]; if ((a[k] > v) !== (b[k] > v)) h.push(M(a[1-k]+(b[1-k]-a[1-k])*(v-a[k])/(b[k]-a[k]))); }); h.sort((a, b) => a-b); return h.flatMap((q, i) => i%2 ? [] : [[q, h[i+1]]]); }
  function radius(t, big){ return t === 'elec' ? (big ? .015 : fat ? .0072 : .0038) : (big ? .021 : fat ? .0125 : .0078); }
  function brass(x, y, z){ const b = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .05, 10), mat.brass); b.position.set(x, y, z); return b; }
  const pipeMat = (c, opt) => opt.flow ? mat.clear : new THREE.MeshStandardMaterial({ color:c, roughness:.4 });
  function laneRise(d, term, lane, pt, e, col, opt, gs){ // 분배기에서 내려와 터미널 안을 지나 판 끝까지
    const f = term[2] > term[3], u = f ? M(grid.ox+(term[0]+(d.nx < 0 ? 4 : 0))*P) : M(grid.oy+(term[1]+(d.nz < 0 ? 4 : 0))*P), v = f ? M(grid.oy+(term[1]+1)*P) : M(grid.ox+(term[0]+1)*P), rr = fat && !opt.thin ? .0084 : .0078, yy = Y0+under('water')+.0078, tx = -d.nz, tz = d.nx;
    const X = (s, l) => f ? [u+d.nx*s, v+tz*l] : [v+tx*l, u+d.nz*s], gap = f ? Math.abs(u-M(d.x)) : Math.abs(u-M(d.z)), w = lanePath(lane, Math.max(.004, .072-gap)).map(([s, l]) => { const [a, b] = X(s, l); return [a, yy, b]; }); if (!opt.flow) gs.push(tube(w, rr, col));
    const h = e ? .38 : .58, k = w[0], c = new THREE.CatmullRomCurve3([[pt[0], h, pt[1]],[pt[0]+(k[0]-d.nx*.02-pt[0])*.35, h*.62, pt[1]+(k[2]-d.nz*.02-pt[1])*.35],[k[0]-d.nx*.018, .07, k[2]-d.nz*.018],[k[0]-d.nx*.006, .028, k[2]-d.nz*.006],k].map(a => new THREE.Vector3(...a)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(c, 22, .0078, 8), pipeMat(col, opt)); m.castShadow = true; L.dev.add(m, brass(pt[0], h, pt[1])); return { c, w }; }
  let hubGap = [], hubUse = [];
  function drawHub(opt, term, gs, tk){ // 집 전체 분배기에서 문까지 나란히 나가는 관
    const H = st.hub, d = st.dev.water; hubGap = []; hubUse = []; if (!H || !d || !term) return 0; const A = H.tr.flatMap((T, n) => T.map((t, e) => ({ ...t, n, e, a:t.inside ? (t.lane-4.5)*.01 : (M(t.pts[0][0])-M(d.x))*-d.nz+(M(t.pts[0][1])-M(d.z))*d.nx }))).sort((a, b) => a.a-b.a), on = opt.ln || st.loops[opt.solo]?.ln, r = radius('water', fat && !opt.thin)*(fat && !opt.thin ? 1 : opt.only ? 1.15 : 1), y = Y0+under('water')+r, mid = new Map();
    hubUse = A.map((t, i) => [-(i-(A.length-1)/2)*pitch(A.length), !t.e]);
    A.forEach((t, i) => { const pt = ports(d, i, A.length), col = opt.real ? PIPE : LOOPS[t.n % LOOPS.length]; mid.set(t.n, [...(mid.get(t.n) || []), pt]); if (on && on !== t.n+1) return; let p = t.pts.map(q => [M(q[0]), y, M(q[1])]), w = [], rise = 0;
      if (t.inside) { const q = laneRise(d, term, t.lane, pt, t.e, col, opt, gs); w = q.w; rise = q.c.getLength(); hubGap.push(Math.hypot(w.at(-1)[0]-p[0][0], w.at(-1)[2]-p[0][2])); }
      else { const h = t.e ? .38 : .58, c = new THREE.CatmullRomCurve3([[pt[0], h, pt[1]],[pt[0], h*.5, pt[1]],[(pt[0]+p[0][0])/2, .1, (pt[1]+p[0][2])/2],[p[0][0], y+.02, p[0][2]],p[0]].map(a => new THREE.Vector3(...a))), m = new THREE.Mesh(new THREE.TubeGeometry(c, 22, .0078, 8), pipeMat(col, opt)); m.castShadow = true; L.dev.add(m, brass(pt[0], h, pt[1])); rise = c.getLength(); }
      if (H.show != null && H.show < 1) p = slice(p, arcs(p), 0, arcs(p).at(-1)*H.show); if (!p || p.length < 2) return; if (!opt.flow) return void tk.push(tube(p, r, col));
      const put = (g, m, o) => { const x = new THREE.Mesh(g, m); x.renderOrder = o; x.frustumCulled = false; L.flow.add(x); return x; }, all = [...w, ...p].filter((v, k, a) => !k || Math.hypot(v[0]-a[k-1][0], v[2]-a[k-1][2]) > 5e-4); if (!L.flow.children.length) lines = []; put(tube(all, r, '#fff', 8), mat.clear, 8); const wa = put(tube(all, r*.8, '#fff', 6), mat.water, 7); lines.push({ n:-1, wa, wc:arcs(all), end:arcs(all).at(-1), rise:t.e ? rise+1.5 : rise }); });
    if (opt.badge) for (const [n, v] of mid) { if (on && on !== n+1) continue; const m = a => v.reduce((k, p) => k+p[a], 0)/v.length, b = label(String(n+1), { bg:LOOPS[n % LOOPS.length], fg:'#111', h:view === 'site' ? .05 : .13 }); b.position.set(m(0), .79, m(1)); L.dev.add(b); }
    return A.length; }
  let joint = []; // 터미널 안쪽 관과 배관 끝 사이의 틈(m). 확인용
  function drawPipes(opt){
    wipe(L.pipe); wipe(L.trk); wipe(L.dev); wipe(L.flow); const gs = [], tk = [], off = n => opt.ln ? st.loops[n].ln !== opt.ln : opt.solo != null && n !== opt.solo && !(st.loops[n].ln && st.loops[n].ln === st.loops[opt.solo]?.ln), term = terminalOf(grid, st.low, st.dev.water), lanes = new Map(term ? exits(term, st.dev.water).map(e => [key(e.i, e.j), e]) : []), total = { water:0, elec:0 }; st.loops.forEach(l => total[l.t]++);
    const seen = { water:0, elec:0 }, riser = [];
    st.loops.forEach((l, n) => { const dev = st.dev[l.t]; if (!dev && !l.ln) return; const big = fat && !opt.thin, r = radius(l.t, big)*(big ? 1 : opt.solo != null ? (view === 'site' ? 1.3 : l.t === 'elec' ? 4 : 2.8) : opt.only ? (view === 'site' ? 1.2 : l.t === 'elec' ? 2.4 : 1.8) : 1), y = big ? TOP-.004 : Y0+under(l.t)+r, c = opt.real ? (l.t === 'water' ? PIPE : WIRE) : loopColor(l, n);
      if (l.ln) { const m = a => (a || []).map(q => [M(q[0]), y, M(q[1])]), own = path(l.nodes, y), A = m(l.pre), B = m(l.post); if (!opt.flow && !off(n)) for (const q of [A, B]) if (q.length > 1) tk.push(tube(q, r, c)); riser.push([l, n, c, opt.flow ? [...A, ...own, ...B].filter((v, i, a) => !i || Math.hypot(v[0]-a[i-1][0], v[2]-a[i-1][2]) > 1e-4) : own, y, r, null]); return; } // 집 전체 배관: 문을 지나는 맨 관까지 이어 그린다
      const E = l.t === 'water' ? [lanes.get(key(...l.nodes[0])), l.closed && lanes.get(key(...l.nodes.at(-1)))] : []; // 터미널에서 나오는 줄은 판 안쪽 칸에서 이어 온다
      let p = path([...(E[0] ? [E[0].in] : []), ...l.nodes, ...(E[1] ? [E[1].in] : [])], y); const seam = (e, c, i, k) => { const m = [(M(grid.cx(e.in[0]))+M(grid.cx(c[0])))/2, y, (M(grid.cy(e.in[1]))+M(grid.cy(c[1])))/2]; if (Math.hypot(p[k][0]-m[0], p[k][2]-m[2]) > 1e-4) p[i] = m; else p.splice(i, 1); }; if (E[0]) seam(E[0], l.nodes[0], 0, 1); if (E[1]) seam(E[1], l.nodes.at(-1), p.length-1, p.length-2); // 곧장 나가는 줄도 판 끝에서 바로 시작한다
      l._lane = E; const N = total[l.t]*2, al = q => (M(grid.cx(q[0]))-M(dev.x))*-dev.nz+(M(grid.cy(q[1]))-M(dev.z))*dev.nx; l._ends = [al(l.nodes[0]), al(l.nodes[l.nodes.length-1])]; riser.push([l, n, c, p, y, r, dev]); });
    const hubN = drawHub(opt, term, gs, tk); for (const t of ['water','elec']) { const ends = []; riser.filter(q => q[0].t === t && !q[0].ln).forEach(q => { const [e0, e1] = q[0]._lane, at = (e, k) => e ? (e.lane-4.5)*.01 : q[0]._ends[k]; ends.push([at(e0, 0), q, 0]); if (q[0].closed) ends.push([at(e1, 1), q, 1]); }); ends.sort((a, b) => a[0]-b[0]);
      if (opt.badge && t === 'water') { const at = new Map(); ends.forEach(([, q], i) => at.set(q[1], [...(at.get(q[1]) || []), ports(q[6], i, ends.length)])); at.forEach((v, n) => { if (off(n)) return; const b = label(String(n+1), { bg:loopColor(st.loops[n], n), fg:'#111', h:view === 'site' ? .05 : .13 }), m = a => v.reduce((k, p) => k+p[a], 0)/v.length; b.position.set(m(0), .79, m(1)+0); L.dev.add(b); }); }
      ends.forEach(([, q, e], i) => { if (off(q[1])) return; const pt = ports(q[6], i, ends.length), a = [pt[0], q[4], pt[1]];
        if (t === 'elec') { // 양 끝 모두 검은 선으로 이어져 벽의 몰딩을 타고 조절기로 올라간다
          const d = q[6], P0 = e ? q[3][q[3].length-1] : q[3][0], P1 = (e ? q[3][q[3].length-2] : q[3][1]) || P0, k = q[5]*1.25, tx = -d.nz, tz = d.nx, o = (i-(ends.length-1)/2)*.0105, w = .02+(i%2)*.012, bx = M(d.x), bz = M(d.z);
          const al = (P0[0]-bx)*tx+(P0[2]-bz)*tz, at = (s, a, y) => [bx+tx*a+d.nx*s, y, bz+tz*a+d.nz*s], D = Math.hypot(P1[0]-P0[0], P1[2]-P0[2]) || 1, u = Math.min(1, .12/D);
          L.dev.add(new THREE.Mesh(tube([at(.012, o, .2), at(.012, o, .07), at(w, o, q[4]), at(w, al, q[4]), P0, [P0[0]+(P1[0]-P0[0])*u, P0[1], P0[2]+(P1[2]-P0[2])*u]], k, '#151515'), mat.cord)); return; }
        const ln = q[0]._lane[e]; if (ln) { (q[7] ||= [])[e] = laneRise(q[6], term, ln.lane, pt, e, q[2], opt, gs); return; }
        e ? q[3].push(a) : q[3].unshift(a);
        const h = e ? .38 : .58, m = new THREE.Mesh(new THREE.CylinderGeometry(q[5]*.95, q[5]*.95, h, 8), opt.flow ? mat.clear : new THREE.MeshStandardMaterial({ color:q[2], roughness:.4 })); (q[7] ||= [])[e] = { c:new THREE.LineCurve3(new THREE.Vector3(pt[0], h, pt[1]), new THREE.Vector3(pt[0], q[4], pt[1])), w:[] }; m.position.set(pt[0], h/2, pt[1]); L.dev.add(m);
        const v = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .05, 10), mat.brass); v.position.set(pt[0], h, pt[1]); L.dev.add(v); });
      const d = st.dev[t]; if (d) { const o = device(t, t === 'elec' ? ends.length : Math.max(4, ends.length+hubN), true, view !== 'site', t === 'water' ? [...hubUse, ...ends.map(([, , e], i) => [-(i-(ends.length-1)/2)*pitch(ends.length), !e])] : null); o.position.set(M(d.x), 0, M(d.z)); o.rotation.y = Math.atan2(d.nx, d.nz); L.dev.add(o); } }
    const bo = st.dev.boiler; if (bo) { const o = device('boiler', 1, true, view !== 'site'); o.position.set(M(bo.x), 0, M(bo.z)); o.rotation.y = Math.atan2(bo.nx, bo.nz); L.dev.add(o); if (st.dev.water) boilerPipes(st.dev.water, bo, Math.max(4, hubN+riser.reduce((k, q) => k+(q[0].t === 'water' && !q[0].ln ? 1+!!q[0].closed : 0), 0))); }
    if (view !== 'site') for (const o of L.dev.children) if (o.isGroup) o.children.filter(q => q.isSprite).forEach(q => { q.visible = o.userData.t === opt.name; }); // 이름표가 겹치지 않게 고른 기기만
    for (const q of riser) { if (off(q[1])) continue; if (q[0].t === 'water' && opt.flow) { flowLine(q, opt); continue; } const c = arcs(q[3]), gp = gapsOf(q[0], q[3], c, fat ? .05 : .03); if (!gp.length) { gs.push(tube(q[3], q[5], q[2])); continue; } pieces(q[3], c, gp).forEach(p => gs.push(tube(p, q[5], q[2]))); }
    joint = riser.filter(q => q[0].t === 'water' && q[7]).flatMap(q => [0, 1].filter(e => q[7][e]?.w.length).map(e => { const w = q[7][e].w.at(-1), a = e ? q[3].at(-1) : q[3][0]; return Math.hypot(w[0]-a[0], w[2]-a[2]); })).concat(hubGap);
    if (opt.flow) flow(front);
    if (tk.length) { const o = new THREE.Mesh(mergeGeometries(tk), fat && !opt.thin ? mat.fat : mat.pipe); o.castShadow = !fat; o.frustumCulled = false; L.trk.add(o); }
    if (gs.length) { const o = new THREE.Mesh(mergeGeometries(gs), fat && !opt.thin ? mat.fat : mat.pipe); o.castShadow = !fat; o.frustumCulled = false; L.pipe.add(o); }
  }
  // 에스로 보일러 SRO-N23. 크기와 홈 자리는 회사 도면(230×370×115), 색과 화면은 제품 사진을 따랐다. 룸콘 크기는 자료가 없어 어림했다
  const BW = .23, BH = .37, BD = .115; let BY = .95, shellMat = null, ctlMat = null, bossMat = null;
  function logoOn(paint, m){ const h = document.getElementById('hero'); if (!h) return; const mk = c => { const i = new Image(); i.src = 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(h.outerHTML.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="696" height="320" ').replace(/class="lgA"/g, `fill="${c?.[0] || '#0a89a9'}"`).replace(/class="lgB"/g, `fill="${c?.[0] || '#5c5e60'}"`)); return i.decode().then(() => i); }; mk().then(i => { paint(i); m.map.needsUpdate = true; wake(3); }).catch(() => {}); }
  function boiler(g, add, live, dn){ BY = dn ? .43 : .95;
    if (!shellMat) { shellMat = new THREE.MeshPhysicalMaterial({ color:'#e4e6ea', roughness:.42, clearcoat:.25, clearcoatRoughness:.4 });
      let bx; bossMat = new THREE.MeshBasicMaterial({ transparent:true, map:tex(512, x => { bx = x; }), depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 });
      logoOn(i => { const o = document.createElement('canvas'); o.width = o.height = 512; const y = o.getContext('2d'), put = (c, a, d) => { y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, 512, 512); y.drawImage(i, 6, 6, 500, 500); y.globalCompositeOperation = 'source-in'; y.fillStyle = c; y.fillRect(0, 0, 512, 512); bx.globalAlpha = a; bx.drawImage(o, d, d*2); }; put('#8f939b', .55, 2); put('#ffffff', .9, -2); put('#e2e4e8', 1, 0); bx.globalAlpha = 1; }, bossMat);
      let cx; ctlMat = new THREE.MeshStandardMaterial({ roughness:.4, map:tex(1024, (x, s) => { cx = x; x.scale(s/72, s/134); const R = (c, a, b, w, h, q = 0, st) => { x.beginPath(); x.roundRect(a, b, w, h, q); if (st) { x.strokeStyle = c; x.lineWidth = st; x.stroke(); } else { x.fillStyle = c; x.fill(); } }, F = (t, a, b, z, c = '#fff', w = 700) => { x.fillStyle = c; x.font = `${w} ${z}px Pretendard, "Malgun Gothic", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, a, b); };
        x.fillStyle = '#fbfcfd'; x.fillRect(0, 0, 72, 134); R('#2e9bd6', .6, .6, 70.8, 132.8, 8.500, 1.2); R('#16181b', 8, 7.500, 56, 58, .6, .7); R('#16181b', 10.500, 10, 51, 53, .4); R('#0b8fe2', 11.500, 11, 49, 51, .3);
        R('#fff', 28, 13, 16, 5, 1, .5); F('절약난방', 36, 15.7, 3); F('현재온도', 36, 22, 3.6); F('65', 36, 33, 17, '#fff', 800); F('℃', 50.500, 28.500, 5);
        x.strokeStyle = '#fff'; x.lineWidth = .8; x.beginPath(); x.moveTo(13.500, 26); x.lineTo(14.800, 27); x.lineTo(14.800, 40); x.lineTo(23.200, 40); x.lineTo(23.200, 27); x.lineTo(24.500, 26); x.stroke(); for (const y of [30, 33.500, 37]) R('#fff', 16.200, y, 5.600, 1.800, .3);
        for (const [a, t] of [[14, '가열'], [25, '순환']]) { R('#fff', a, 45, 9, 13.500, 1, .6); F(t, a+4.500, 55.800, 2.900); } x.beginPath(); x.moveTo(18.500, 46.600); x.quadraticCurveTo(22.200, 50, 18.500, 53.200); x.quadraticCurveTo(14.800, 50, 18.500, 46.600); x.fillStyle = '#fff'; x.fill(); x.beginPath(); x.arc(29.500, 50, 3, 0, 7); x.stroke(); F('설정온도', 50, 47.500, 3.100); F('80.0', 49, 55, 7, '#fff', 800); F('℃', 57.800, 52.800, 2.800);
        for (const [i, t] of [['절약', '난방'], '▲', ['바닥', '난방'], ['물', '온도'], '▼', ['운전']].entries()) { const a = 10+(i%3)*18.500, b = 74+(i > 2 ? 24 : 0); R('#fff', a, b, 15, 16.500, 3); R('#2a2d31', a, b, 15, 16.500, 3, .8); if (typeof t === 'string') { const d = t === '▲' ? 1 : -1; x.strokeStyle = '#17191c'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(a+3.600, b+8.250+2.400*d); x.lineTo(a+7.500, b+8.250-2.400*d); x.lineTo(a+11.400, b+8.250+2.400*d); x.stroke(); } else t.forEach((q, k) => F(q, a+7.500, b+8.500+(t.length > 1 ? k*5-2.500 : 0), 4.600, '#17191c')); } }) });
      logoOn(i => { cx.save(); cx.drawImage(i, 24, 118, 25, 11.500); cx.restore(); }, ctlMat); }
    const top = BY+BH, G = [top-.02, top-.172, top-.306], p = new THREE.Shape(); p.moveTo(0, BY); p.lineTo(BD, BY); for (const y of [...G].reverse()) { p.lineTo(BD, y-.011); p.lineTo(BD-.011, y-.002); p.lineTo(BD-.011, y+.0055); p.lineTo(BD, y+.0065); } p.lineTo(BD, top-.007); p.lineTo(BD-.007, top); p.lineTo(0, top); p.closePath();
    add(new THREE.ExtrudeGeometry(p, { depth:BW-.002, bevelEnabled:true, bevelSize:.001, bevelThickness:.001, bevelSegments:2 }).rotateY(-Math.PI/2), shellMat, BW/2-.001, 0, 0).receiveShadow = true;
    for (const y of G) for (const x of [-.081, -.027, .027, .081]) add(new THREE.BoxGeometry(.031, .0022, .0012), mat.cord, x, y+.0036, BD-.0104).castShadow = false;
    const lg = new THREE.Mesh(new THREE.PlaneGeometry(.07, .0322), bossMat); lg.position.set(-.06, top-.056, BD+.0014); g.add(lg);
    for (const x of [-.074, -.007]) { add(new THREE.CylinderGeometry(.013, .013, .012, 6), mat.brass, x, BY-.006, .045); add(new THREE.CylinderGeometry(.0131, .0131, .022, 16), mat.brass, x, BY-.02, .045); } add(new THREE.CylinderGeometry(.006, .006, .014, 12), mat.cord, .067, BY-.007, .045);
    const rc = new THREE.Shape(), a = .036, b = .067, q = .0085; rc.moveTo(-a+q, -b); rc.lineTo(a-q, -b); rc.absarc(a-q, -b+q, q, -Math.PI/2, 0, false); rc.lineTo(a, b-q); rc.absarc(a-q, b-q, q, 0, Math.PI/2, false); rc.lineTo(-a+q, b); rc.absarc(-a+q, b-q, q, Math.PI/2, Math.PI, false); rc.lineTo(-a, -b+q); rc.absarc(-a+q, -b+q, q, Math.PI, Math.PI*1.5, false);
    const X = .19, Y = top-.067; add(new THREE.ExtrudeGeometry(rc, { depth:.016, bevelEnabled:true, bevelSize:.001, bevelThickness:.001, bevelSegments:2, curveSegments:8 }), mat.white, X, Y, .001); const fg = new THREE.ShapeGeometry(rc, 8), uv = fg.attributes.uv, ps = fg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (ps.getX(i)+a)/(2*a), (ps.getY(i)+b)/(2*b)); const f = new THREE.Mesh(fg, ctlMat); f.position.set(X, Y, .0184); g.add(f);
    const wire = (...v) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(v.map(k => new THREE.Vector3(...k))), 30, .003, 8), mat.cord, 0, 0, 0); wire([X, Y-b, .008], [X-.008, Y-b-.04, .009], [X-.05, Y-b-.045, .012], [BW/2-.004, Y-b-.03, .014]);
    if (live) { const oy = dn ? .17 : .3; add(new THREE.BoxGeometry(.072, .072, .008), mat.white, .2, oy, .004); add(new THREE.CylinderGeometry(.021, .021, .004, 24).rotateX(Math.PI/2), mat.cream, .2, oy, .009); add(new THREE.CylinderGeometry(.016, .018, .034, 16).rotateX(Math.PI/2), mat.cord, .2, oy, .027); wire([.067, BY-.012, .045], [.07, BY-(BY-oy)*.23, .035], [.12, BY-(BY-oy)*.69, .02], [.17, oy-.1, .03], [.2, oy-.06, .042], [.2, oy-.01, .04]);
      const s = label('에스로 보일러', { bg:'#17181a', h:view === 'site' ? .05 : .2 }); s.position.set(.03, view === 'site' ? top+.07 : top+.14, .06); g.add(s); } }
  function boilerPipes(d, b, n){ // 보일러 아래에서 분배기까지 두 줄. 같은 벽이면 바로, 다른 벽이면 벽 아래를 따라 돈다
    const w = n*pitch(n)+.1, at = (o, s, y, z) => [M(o.x)+o.nz*s+o.nx*z, y, M(o.z)-o.nx*s+o.nz*z], put = p => { const one = (g, x, y, z) => { const m = new THREE.Mesh(g, mat.tube); m.position.set(x, y, z); m.castShadow = true; L.dev.add(m); return m; }, up = new THREE.Vector3(0, 1, 0); p.forEach((a, i) => { if (i && i < p.length-1) one(new THREE.SphereGeometry(.0098, 14, 10), ...a); const c = p[i+1]; if (!c) return; const v = new THREE.Vector3(c[0]-a[0], c[1]-a[1], c[2]-a[2]), l = v.length(); if (l > 1e-4) one(new THREE.CylinderGeometry(.0085, .0085, l, 14), (a[0]+c[0])/2, (a[1]+c[1])/2, (a[2]+c[2])/2).quaternion.setFromUnitVectors(up, v.normalize()); }); }, dx = M(b.x-d.x), dz = M(b.z-d.z), xs = [-.074, -.007];
    if (d.nx*b.nx+d.nz*b.nz > .99 && Math.abs(dx*d.nx+dz*d.nz) < .04) { if (BY < .9) { const s = dx*d.nz-dz*d.nx, k = Math.sign(s) || 1; xs.forEach((x, i) => { const y = .3+i*.05, o = k*(w/2+(i ? .04 : .08)), Y = i ? .42 : .62; put([at(b, x, BY-.025, .045), at(b, x, y, .03), at(d, o, y, .03), at(d, o, Y, .05), at(d, k*w/2, Y, .05)]); }); return; } const s = dx*d.nz-dz*d.nx, k = Math.sign(s) || 1; xs.forEach((x, i) => { const y = (i === 0) === (k > 0) ? .62 : .42; put([at(b, x, BY-.025, .045), at(b, x, y, .045), at(d, k*w/2, y, .05)]); }); return; }
    const p = room.poly, N = p.length, nrm = e => { const a = p[e], c = p[(e+1)%N], l = Math.hypot(c[0]-a[0], c[1]-a[1]); let q = [-(c[1]-a[1])/l, (c[0]-a[0])/l]; if (!inPoly(p, (a[0]+c[0])/2+q[0]*30, (a[1]+c[1])/2+q[1]*30)) q = [-q[0], -q[1]]; return q; }, on = o => { let be = 0, bd = 1e9; p.forEach((a, e) => { const c = p[(e+1)%N], l = Math.hypot(c[0]-a[0], c[1]-a[1]), t = Math.max(0, Math.min(1, ((o.x-a[0])*(c[0]-a[0])+(o.z-a[1])*(c[1]-a[1]))/l/l)), q = Math.hypot(a[0]+(c[0]-a[0])*t-o.x, a[1]+(c[1]-a[1])*t-o.z); if (q < bd) { bd = q; be = e; } }); return be; };
    const eb = on(b), ed = on(d), way = dir => { const o = []; for (let e = eb; e !== ed; e = (e+dir+N)%N) o.push(dir > 0 ? (e+1)%N : e); return o; }, long = v => { let s = 0, q = [b.x, b.z]; for (const c of [...v.map(i => p[i]), [d.x, d.z]]) { s += Math.hypot(c[0]-q[0], c[1]-q[1]); q = c; } return s; }, f = way(1), h = way(-1), v = long(f) <= long(h) ? f : h;
    const last = v.length ? p[v.at(-1)] : [b.x, b.z], k = Math.sign((last[0]-d.x)*d.nz-(last[1]-d.z)*d.nx) || 1; xs.forEach((x, i) => { const y = .05+i*.03, z = .02+i*.022, c = v.map(j => { const a = nrm((j-1+N)%N), e = nrm(j); return [M(p[j][0])+(a[0]+e[0])*z, y, M(p[j][1])+(a[1]+e[1])*z]; }), Y = i ? .42 : .62, o = k*(w/2+(i ? .04 : .08)); put([at(b, x, BY-.025, .045), at(b, x, y, z), ...c, at(d, o, y, z), at(d, o, Y, .05), at(d, k*w/2, Y, .05)]); }); }
  let faceMat = null;
  function device(t, n, live, dn, use){ // use: 실제로 관이 물리는 밸브 자리 [옆으로, 위쪽인가]
    //  // dn: 벽을 낮춰 보여 줄 때 // 분배기 / 온도조절기 (벽에서 방 안쪽이 +z)
    const g = new THREE.Group(), add = (ge, m, x, y, z) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; }; g.userData.t = t;
    if (t === 'boiler') { boiler(g, add, live !== undefined, dn); return g; }
    if (t === 'water') { const w = n*pitch(n)+.1, turnZ = (o, a = Math.PI/2) => { o.rotation.z = a; return o; }; // 크롬 몸통 두 개, 황동 밸브와 나비 손잡이, 크림색 받침(실제 시공 사진)
      for (const y of [.42, .62]) { turnZ(add(new THREE.CylinderGeometry(.0185, .0185, w, 28), mat.chrome, 0, y, .055)); for (const s of [-1, 1]) { turnZ(add(new THREE.CylinderGeometry(.0225, .0225, .014, 6), mat.chrome, s*w/2, y, .055)); turnZ(add(new THREE.CylinderGeometry(.0195, .0195, .012, 20), mat.chrome, s*(w/2-.014), y, .055)); } }
      turnZ(add(new THREE.CylinderGeometry(.0155, .0155, .05, 20), mat.brass, -w/2-.03, .42, .055)); turnZ(add(new THREE.CylinderGeometry(.019, .019, .02, 6), mat.brass, -w/2-.05, .42, .055)); // 보일러에서 오는 쪽
      add(new THREE.CylinderGeometry(.007, .007, .03, 12), mat.brass, w/2-.02, .655, .055); add(new THREE.CylinderGeometry(.0131, .0131, .016, 6), mat.chrome, w/2-.02, .675, .055); // 공기 빼는 꼭지
      for (const s of [-1, 1]) { const g2 = new THREE.Shape(); g2.moveTo(0, .3); g2.lineTo(.05, .3); g2.quadraticCurveTo(.078, .34, .078, .4); g2.lineTo(.078, .47); g2.quadraticCurveTo(.066, .52, .078, .57); g2.lineTo(.078, .66); g2.quadraticCurveTo(.078, .72, .05, .73); g2.lineTo(0, .73); g2.closePath(); const pl = add(new THREE.ExtrudeGeometry(g2, { depth:.003, bevelEnabled:false, curveSegments:8 }), mat.cream, s*(w/2-.027)+.0015, 0, 0); pl.rotation.y = -Math.PI/2; }
      const sb = add(new THREE.BoxGeometry(w+.04, .5, .004), mat.steel, 0, .52, .003); sb.receiveShadow = true;
      const V = use?.length ? use : Array.from({ length:n*2 }, (_, i) => [((i >> 1)-(n-1)/2)*pitch(n), i%2 === 1]); for (const [i, [px, up2]] of V.entries()) { const y = up2 ? .62 : .42; add(new THREE.CylinderGeometry(.0085, .0085, .05, 14), mat.brass, px, y-.035, .055); add(new THREE.CylinderGeometry(.0125, .0125, .011, 6), mat.brass, px, y-.026, .055); add(new THREE.CylinderGeometry(.0132, .0122, .014, 6), mat.brass, px, y-.056, .055);
        if (up2) { add(new THREE.SphereGeometry(.0115, 16, 12), mat.brass, px, y-.041, .055); const st = add(new THREE.CylinderGeometry(.0035, .0035, .018, 10), mat.chrome, px, y-.041, .071); st.rotation.x = Math.PI/2; const hd = add(new THREE.BoxGeometry(.034, .0085, .0035), mat.chrome, px, y-.041, .08); hd.rotation.z = .12*(i%2 ? -1 : 1); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.0052, .0052, .0036, 12), mat.chrome, px+s*.0165, y-.041+s*.002*(i%2 ? -1 : 1), .08).rotation.x = Math.PI/2; const tg = add(new THREE.PlaneGeometry(.03, .013), mat.tag, px, y+.002, .0738); tg.castShadow = false; }
        if (!live) add(new THREE.CylinderGeometry(.008, .008, y-.06, 12), mat.tube, px, (y-.06)/2, up2 ? .035 : .06); }
      const s = label('분배기', { bg:'#17181a', h:view === 'site' ? .08 : .2 }); s.position.set(0, view === 'site' ? .85 : .92, .06); g.add(s); }
    else { const rr = new THREE.Shape(), a = .0335, b = .0585, r0 = .004; rr.moveTo(-a+r0, -b); rr.lineTo(a-r0, -b); rr.absarc(a-r0, -b+r0, r0, -Math.PI/2, 0, false); rr.lineTo(a, b-r0); rr.absarc(a-r0, b-r0, r0, 0, Math.PI/2, false); rr.lineTo(-a+r0, b); rr.absarc(-a+r0, b-r0, r0, Math.PI/2, Math.PI, false); rr.lineTo(-a, -b+r0); rr.absarc(-a+r0, -b+r0, r0, Math.PI, Math.PI*1.5, false);
      add(new THREE.ExtrudeGeometry(rr, { depth:.0235, bevelEnabled:true, bevelSize:.0015, bevelThickness:.0015, bevelSegments:3, curveSegments:6 }), mat.white, 0, dn ? .68 : 1.3, .0015); // 실제 시공 사진의 UTH-170
      if (!faceMat) faceMat = new THREE.MeshStandardMaterial({ roughness:.45, map:tex(1024, (x, s) => { const F = (t, px, py, f, c, al = 'center') => { x.fillStyle = c; x.font = f; x.textAlign = al; x.textBaseline = 'middle'; x.fillText(t, px*s, py*s); }, B = (c, px, py, w, h, r = 0) => { x.fillStyle = c; x.beginPath(); x.roundRect(px*s, py*s, w*s, h*s, r*s); x.fill(); }; x.fillStyle = '#f4f4f1'; x.fillRect(0, 0, s, s);
          B('#c9c9cb', .1, .285, .8, .335, .012); B('#3a393f', .112, .292, .776, .32, .01); B('#0a0a0b', .19, .335, .33, .115, .004); F('21', .33, .395, '700 92px Consolas, monospace', '#ffc21f'); F('°C', .59, .4, '600 58px Arial, sans-serif', '#d8342c');
          for (const [i, t] of ['SET','RUN','HEAT'].entries()) { F(t, .71, .34+i*.042, '600 21px Arial, sans-serif', '#c04b45'); x.fillStyle = i === 1 ? '#ff4a3d' : '#6d2522'; x.beginPath(); x.ellipse(.81*s, (.34+i*.042)*s, 13, 8, 0, 0, 7); x.fill(); }
          for (const c of [.215, .4, .585, .77]) { x.save(); x.translate(c*s, .54*s); x.scale(1, .575); const g = x.createRadialGradient(-12, -14, 4, 0, 0, 52); g.addColorStop(0, '#f2f2f3'); g.addColorStop(1, '#8b8b91'); x.fillStyle = '#1d1c20'; x.beginPath(); x.arc(0, 0, 66, 0, 7); x.fill(); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 54, 0, 7); x.fill(); x.strokeStyle = '#55555c'; x.lineWidth = 5; x.beginPath(); x.arc(0, 0, 26, 0, 7); x.stroke(); x.restore(); }
          F('Temperature controller', .5, .665, '500 40px Arial, sans-serif', '#2a2a2c'); F('UTH-170', .5, .765, '700 74px Arial, sans-serif', '#17171a'); B('#3f4a5c', .27, .845, .46, .075, .004); F('ACTS 230', .5, .884, 'italic 700 52px Georgia, serif', '#e9ecf2'); }) });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(.065, .115), faceMat); face.position.set(0, dn ? .68 : 1.3, .0268); g.add(face);
      const loop = add(new THREE.TorusGeometry(.024, .0045, 8, 24, Math.PI), mat.cord, 0, dn ? .62 : 1.24, .014); loop.rotation.z = Math.PI;
      add(new THREE.BoxGeometry(live ? Math.max(.03, n*.0105+.01) : .03, dn ? .44 : 1.06, .022), mat.white, 0, dn ? .4 : .71, .011); if (!live) for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.0045, .0045, .2, 8), mat.cord, s*.006, .1, .012); const s = label('온도조절기', { bg:'#17181a', h:view === 'site' ? .05 : .2 }); s.position.set(0, view === 'site' ? 1.42 : dn ? .92 : 1.5, .06); g.add(s); }
    return g;
  }
  // ── 물 흐름과 새는 물 ──
  let front = 0, lines = [], leakT = new Map();
  const gapsOf = (l, p, c, w) => breaks(l).map(([a, b, h]) => { const s = k => arcAt(p, c, M(grid.cx(l.nodes[k][0])), M(grid.cy(l.nodes[k][1]))), e = h ? C/2 : w; return [Math.max(0, s(a)-e), Math.min(c.at(-1), s(b)+e)]; });
  function flowLine(q, opt){ // 비치는 관 안에 물을 넣어 두고, 앞머리가 온 데까지만 보여 준다
    if (!L.flow.children.length) lines = []; const [l, n, , p] = q, [a, b] = q[7] || [], R = fat ? .034 : .0105, cover = (st.up.length || st.fin) && !opt.spread, y = fat || cover ? TOP+.012+(cover ? R*.5+(st.fin ? .006 : 0) : 0) : Y0+under(l.t)+R;
    const raw = [...(a?.w || []), ...p, ...(l.closed && b ? [...b.w].reverse() : [])].map(v => [v[0], y, v[2]]).filter((v, i, r) => !i || Math.hypot(v[0]-r[i-1][0], v[2]-r[i-1][2]) > .0005), full = [raw[0]];
    for (let i = 1; i < raw.length; i++) { const u = raw[i-1], v = raw[i], m = Math.max(1, Math.ceil(Math.hypot(v[0]-u[0], v[2]-u[2])/.05)); for (let k = 1; k <= m; k++) full.push([u[0]+(v[0]-u[0])*k/m, y, u[2]+(v[2]-u[2])*k/m]); }
    if (opt.dry?.includes(n)) { const e = new THREE.Mesh(tube(raw, R, '#fff', 8), mat.clear); e.renderOrder = 8; e.frustumCulled = false; L.flow.add(e); return; }
    const c = arcs(full), at = gapsOf(l, full, c, fat ? .045 : .028), put = (g, m, o) => { const e = new THREE.Mesh(g, m); e.renderOrder = o; e.frustumCulled = false; L.flow.add(e); return e; };
    pieces(full, c, at).forEach(v => put(tube(v, R, '#fff', 8), mat.clear, 8)); const end = at.length ? at[0][0] : c.at(-1), wet = slice(full, c, 0, end) || full.slice(0, 2), wa = put(tube(wet, R*.8, '#fff', 6), mat.water, 7);
    const up = a && put(new THREE.TubeGeometry(a.c, 22, .0062, 6), mat.water, 7), down = l.closed && !at.length && b && put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(b.c.getPoints(22).reverse()), 22, .0062, 6), mat.water, 7), rise = a ? a.c.getLength() : 0, o = { n, wa, wc:arcs(wet), end, up, down, rise, back:down ? b.c.getLength() : 0 };
    if (at.length || !l.closed) o.leak = leak(arcPos(full, c, end), y); lines.push(o); }
  function leak([x, , z], y){ // 웅덩이는 벽을 넘지 않는다
    const N = 40, P0 = room.poly, far = []; for (let i = 0; i < N; i++) { const a = i/N*Math.PI*2, dx = Math.cos(a), dz = Math.sin(a); let m = .62*(.72+.2*Math.sin(a*3+x*7)+.12*Math.sin(a*5+z*9)); P0.forEach((u, k) => { const v = P0[(k+1) % P0.length], ax = M(u[0])-x, az = M(u[1])-z, ex = M(v[0]-u[0]), ez = M(v[1]-u[1]), D = dx*ez-dz*ex; if (Math.abs(D) < 1e-9) return; const t = (ax*ez-az*ex)/D, w = (ax*dz-az*dx)/D; if (t > 0 && w >= 0 && w <= 1) m = Math.min(m, Math.max(0, t-.01)); }); far.push([dx, dz, m]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((N+1)*3), 3)); g.setIndex(far.flatMap((_, i) => [0, (i+1) % N+1, i+1])); const m = new THREE.Mesh(g, mat.puddle); m.position.set(x, Math.max(y, TOP)+.006, z); m.renderOrder = 6; m.frustumCulled = false;
    const d = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat.drop, 44); d.renderOrder = 9; d.frustumCulled = false; m.visible = d.visible = false; L.flow.add(m, d); return { m, d, far, x, y, z }; }
  function flow(v){ if (v == null) { front = 0; leakT.clear(); lines = []; wipe(L.flow); return wake(); } front = v;
    const show = (m, f) => { if (m) { const all = m.geometry.index.count, seg = m.geometry.parameters?.tubularSegments; m.geometry.setDrawRange(0, Math.max(0, Math.min(seg, Math.floor(f*seg)))*(all/seg)); } };
    for (const o of lines) { show(o.up, o.rise ? v/o.rise : 1); const d = v-o.rise; let k = 0; while (k < o.wc.length-1 && o.wc[k+1] <= d) k++; o.wa.geometry.setDrawRange(0, k*36); if (o.down) show(o.down, (d-o.end)/o.back); if (o.leak && d >= o.end-.05 && !leakT.has(o.n)) leakT.set(o.n, 0); } wake(); }
  function drip(dt){ mat.water.map.offset.x -= dt*1.5; for (const o of lines) { const q = o.leak; if (!q || !leakT.has(o.n)) continue; const t = leakT.get(o.n)+dt; leakT.set(o.n, t); q.m.visible = q.d.visible = true;
      const f = 1-Math.exp(-(t+.25)/4.5), p = q.m.geometry.attributes.position; q.far.forEach(([dx, dz, m], i) => { const r = Math.min(m, .7*f*(1+.05*Math.sin(t*3+i))); p.setXYZ(i+1, dx*r, 0, dz*r); }); p.needsUpdate = true;
      for (let i = 0; i < 44; i++) { const a = rnd(i, 3)*6.283, T = .42+rnd(i, 5)*.3, u = ((t+rnd(i, 7)*T) % T), v = .12+rnd(i, 9)*.42, h = T*4.6, s = .0045+rnd(i, 11)*.006; mx.makeScale(s, s*1.35, s); mx.setPosition(q.x+Math.cos(a)*v*u, q.y+h*u*.5-4.6*u*u*.5+.004, q.z+Math.sin(a)*v*u); q.d.setMatrixAt(i, mx); } q.d.instanceMatrix.needsUpdate = true; } }
  // ── 느낌표 ──
  let cur = -1; function marks(list, at = -1){ cur = at; wipe2(L.mark); (list || []).forEach(f => { const g = new THREE.Group(), a = new THREE.Sprite(mat.bang), r = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ color:'#ff3b30', transparent:true, depthTest:false, toneMapped:false })); a.renderOrder = 30; r.renderOrder = 29; g.add(a, r); g.position.set(M(f.x), TOP+.01, M(f.z)); L.mark.add(g); }); wake(3); }
  const wipe2 = g => { for (const o of [...g.children]) { g.remove(o); o.children[1].geometry.dispose(); o.children[1].material.dispose(); } }; let beat = 0;
  function pulse(dt){ beat += dt; L.mark.children.forEach((g, i) => { const [a, r] = g.children, d = cam.position.distanceTo(g.position), on = i === cur, h = Math.max(.07, Math.min(1.1, d*(on ? .085 : .055)))*(on && !calm ? 1+.1*Math.sin(beat*6) : 1), w = on && !calm ? beat*.9 % 1 : .5; a.scale.set(h, h, 1); a.position.y = h*.5+.1+d*.02; r.visible = on; r.scale.setScalar(.07+w*.2); r.material.opacity = on ? 1-w : 0; }); wake(); }
  function focus(p){ const x = M(p.x), z = M(p.z); stopLap(); go = null; rest = 0; auto = false;
    if (view === 'site') { let b = null; for (const r of [1.15, .85, .55, .3]) { for (let i = 0; i < 20; i++) { const a = i/20*Math.PI*2, X = x+Math.sin(a)*r, Z = z+Math.cos(a)*r; if (!inPoly(room.poly, X*1000, Z*1000)) continue; const d = Math.hypot(X-site.x, Z-site.z); if (!b || d < b.d) b = { d, x:X, z:Z, r }; } if (b) break; } if (!b) return;
      let yaw = Math.atan2(b.x-x, b.z-z); while (yaw-site.yaw > Math.PI) yaw -= 2*Math.PI; while (yaw-site.yaw < -Math.PI) yaw += 2*Math.PI; const B = { x:b.x, z:b.z, yaw, pitch:Math.max(-1.4, -Math.atan(1.6/b.r)-.08) }; if (calm) { Object.assign(site, B); applySite(); } else step = { a:{ ...site }, b:B, t:0 }; return wake(); }
    let dx = cam.position.x-ctl.target.x, dz = cam.position.z-ctl.target.z; const l = Math.hypot(dx, dz); if (l < .05) { dx = 0; dz = 1; } else { dx /= l; dz /= l; } const k = cam.aspect < 1 ? 1.25 : 1; fly(new THREE.Vector3(x+dx*1.2*k, 1.5*k, z+dz*1.2*k), new THREE.Vector3(x+dx*.16, 0, z+dz*.16), null, .75); }
  let step = null;

  function drawHints(opt){
    wipe(L.hint); wipe(L.num);
    const so = st.loops[opt.solo], shown = opt.solo == null ? st.loops : st.loops.filter(l => l === so || l.ln && l.ln === so.ln); if (!opt.flow && !opt.sheet) for (const l of shown) for (const [a, b] of breaks(l)) { const k = (a+b) >> 1, q = label('끊김', { bg:'#d92d20', h:.09 }); q.position.set(M(grid.cx(l.nodes[k][0])), TOP+.09, M(grid.cy(l.nodes[k][1]))); L.hint.add(q); }
    if (opt.zone && st.dev[opt.zone]) { const can = opt.can, z = [...zone(grid, can, { ...st.dev[opt.zone], term:opt.zone === 'water' ? terminalOf(grid, st.low, st.dev.water) : null }).values()], used = new Set(st.loops.flatMap(l => l.nodes.map(n => key(...n)))), f = z.filter(c => !used.has(key(c.i, c.j)));
      if (f.length) { const o = new THREE.InstancedMesh(new THREE.RingGeometry(.022, .04, 24).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ color:'#ff5d86', toneMapped:false, depthTest:false, transparent:true, opacity:.95 }), f.length); f.forEach((c, i) => { mx.makeTranslation(M(grid.cx(c.i)), TOP+.004, M(grid.cy(c.j))); o.setMatrixAt(i, mx); }); o.renderOrder = 15; o.frustumCulled = false; L.hint.add(o); } }
    if (opt.head) { const [i, j] = opt.head, o = new THREE.Mesh(new THREE.SphereGeometry(.03, 16, 12), new THREE.MeshBasicMaterial({ color:'#ffe14d', toneMapped:false, depthTest:false, transparent:true })); o.renderOrder = 16; o.position.set(M(grid.cx(i)), TOP+.01, M(grid.cy(j))); L.hint.add(o); }
    if (opt.badge) st.loops.forEach((l, n) => { if (!shown.includes(l) || l.ln && st.loops.some((q, k) => q.ln === l.ln && (q.nodes.length > l.nodes.length || q.nodes.length === l.nodes.length && k < n))) return; const a = l.nodes.reduce((k, q) => [k[0]+q[0]/l.nodes.length, k[1]+q[1]/l.nodes.length], [0, 0]); let c = l.nodes[0], d = 1e9; for (const q of l.nodes) { const e = Math.hypot(q[0]-a[0], q[1]-a[1]); if (e < d) { d = e; c = q; } } const b = label(`${l.ln || n+1}라인`, { bg:loopColor(l, n), fg:'#111', h:view === 'site' ? .16 : Math.min(.42, Math.max(.24, room.box.s*.055)) }); b.renderOrder = 22; b.position.set(M(grid.cx(c[0])), TOP+.03, M(grid.cy(c[1]))); L.num.add(b); });
    if (opt.nums) { for (const l of shown) for (const [k, r] of runs(l.nodes).entries()) if (r.n >= (l.closed ? 5 : 2)) { const a = l.nodes[r.from], b = l.nodes[r.to], q = l.closed ? .22+.56*((k*.381966)%1) : .5, s = label(String(r.n), { fg:'#ffffff', bg:'rgba(20,21,23,.88)', h:opt.edge ? Math.min(.2, Math.max(.1, room.box.s*.029)) : .07 }); s.position.set(M(grid.cx(a[0])*(1-q)+grid.cx(b[0])*q), TOP+.02, M(grid.cy(a[1])*(1-q)+grid.cy(b[1])*q)); L.num.add(s); } }
    if (opt.dims) { // 벽마다 안쪽에 치수선을 긋는다
      const c = new THREE.MeshBasicMaterial({ color:'#ff5f7e', toneMapped:false, depthTest:false, transparent:true }), s = room.box.s, off = Math.min(.3, Math.max(.12, s*.04)), t = Math.min(.022, Math.max(.01, s*.0026)), p = room.poly, bar = (x, z, w, a) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, .002, t), c); o.position.set(x, .055, z); o.rotation.y = -a; o.renderOrder = 18; L.num.add(o); };
      p.forEach((a, i) => { const b = p[(i+1) % p.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]); if (l < 50) return; const an = Math.atan2(b[1]-a[1], b[0]-a[0]); let nx = -Math.sin(an), nz = Math.cos(an); if (!inPoly(p, (a[0]+b[0])/2+nx*30, (a[1]+b[1])/2+nz*30)) { nx = -nx; nz = -nz; }
        const X = v => M(v)+nx*off, Z = v => M(v)+nz*off, x = X((a[0]+b[0])/2), z = Z((a[1]+b[1])/2); bar(x, z, M(l), an); for (const q of [a, b]) bar(X(q[0]), Z(q[1]), off*.7, an+Math.PI/2);
        const g = label((Math.round(l)/10).toLocaleString('ko-KR')+'cm', { fg:'#2b0d15', bg:'#ff9db3', h:opt.eye ? .13 : Math.min(.36, Math.max(.15, s*.045)) }); g.position.set(x, opt.eye ? 1.3 : .06, z); L.num.add(g); }); }
    if (opt.edge) { const d = st.dev.water || st.dev.elec, b = room.box, fx = d && M(d.x) > b.cx, fz = d && M(d.z) > b.cz; const I = grid.cells.map(c => c[0]), J = grid.cells.map(c => c[1]), i0 = Math.min(...I), i1 = Math.max(...I), j0 = Math.min(...J), j1 = Math.max(...J);
      const put = (n, x, z) => { if (n !== 1 && n % 5) return; const s = label(String(n), { fg:'#2b0d15', bg:'#ff9db3', h:Math.min(.28, Math.max(.13, room.box.s*.04)) }); s.position.set(x, .06, z); L.num.add(s); };
      for (let i = i0; i <= i1; i++) put(fx ? i1-i+1 : i-i0+1, M(grid.cx(i)), (fz ? b.z1 : b.z0)+(fz ? .3 : -.3)); for (let j = j0; j <= j1; j++) put(fz ? j1-j+1 : j-j0+1, (fx ? b.x1 : b.x0)+(fx ? .3 : -.3), M(grid.cy(j))); }
  }

  // ── 손에 든 것 ──
  function ghost(g){ wipe(L.ghost); if (!g) return wake();
    if (g.piece) { const { piece:p, kind, ok } = g, o = plates([p], kind, true); o.position.y = .02; L.ghost.add(o); frame(p, ok ? '#37d67a' : '#ff3b3b', kind === 'low' ? .042 : .044); }
    if (g.erase) frame(g.erase, '#ff3b3b', TOP+.004);
    if (g.pick) frame(g.pick, '#ffe14d', TOP+.004);
    if (g.cut) { const { p, d } = g.cut; frame(p, '#ffe14d', TOP+.004); const x = M(grid.ox)+p[0]*C, z = M(grid.oy)+p[1]*C, w = p[2]*C, h = p[3]*C, o = new THREE.Mesh(new THREE.BoxGeometry(d === 'v' ? .008 : w+.06, .004, d === 'v' ? h+.06 : .008), new THREE.MeshBasicMaterial({ color:'#ff3b3b', toneMapped:false, depthTest:false })); o.renderOrder = 18; o.position.set(x+w/2, TOP+.006, z+h/2); L.ghost.add(o); }
    if (g.route) { const ns = g.route, c = g.ok === false ? '#ff3b3b' : '#ffe14d'; if (ns.length > 1) { const o = new THREE.Mesh(tube(path(ns, TOP), .011, c), new THREE.MeshBasicMaterial({ color:c, toneMapped:false, transparent:true, opacity:.9, depthTest:false })); o.renderOrder = 17; L.ghost.add(o); } }
    if (g.cell) { const o = new THREE.Mesh(new THREE.RingGeometry(.03, .05, 24).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ color:g.ok === false ? '#ff3b3b' : '#ffe14d', toneMapped:false, depthTest:false, transparent:true })); o.renderOrder = 17; o.position.set(M(grid.cx(g.cell[0])), TOP+.005, M(grid.cy(g.cell[1]))); L.ghost.add(o); }
    if (g.strip != null) { const c = stripPoly(g.strip); if (c.length > 2) { const o = flat(c, .006, new THREE.MeshBasicMaterial({ color:'#dfe6ff', transparent:true, opacity:.55, side:THREE.DoubleSide })); L.ghost.add(o); } }
    if (g.dev) { const o = device(g.dev.t, 4, undefined, view !== 'site'); o.position.set(M(g.dev.x), 0, M(g.dev.z)); o.rotation.y = Math.atan2(g.dev.nx, g.dev.nz); L.ghost.add(o); }
    wake(); }
  function frame(p, c, y, G = L.ghost, t = .009){ const x0 = M(grid.ox)+p[0]*C, z0 = M(grid.oy)+p[1]*C, w = p[2]*C, h = p[3]*C, m = new THREE.MeshBasicMaterial({ color:c, toneMapped:false, depthTest:false, transparent:true });
    for (const [x, z, a, b] of [[w/2, 0, w+t, t],[w/2, h, w+t, t],[0, h/2, t, h],[w, h/2, t, h]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(a, .003, b), m); o.position.set(x0+x, y, z0+z); o.renderOrder = 16; G.add(o); } }
  function select(p){ wipe(L.sel); if (p) { frame(p, '#ff5f7e', TOP+.006, L.sel, .022); const o = new THREE.Mesh(new THREE.PlaneGeometry(p[2]*C, p[3]*C).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial({ color:'#ff8fa3', toneMapped:false, depthTest:false, transparent:true, opacity:.38 })); o.renderOrder = 15; o.position.set(M(grid.ox)+(p[0]+p[2]/2)*C, TOP+.005, M(grid.oy)+(p[1]+p[3]/2)*C); L.sel.add(o); } wake(); }

  // ── 어디를 가리키나 ──
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(up, -TOP), hit = new THREE.Vector3();
  function aim(e){ const b = canvas.getBoundingClientRect(); ndc.set((e.clientX-b.left)/b.width*2-1, 1-(e.clientY-b.top)/b.height*2); cam.updateMatrixWorld(); ray.setFromCamera(ndc, cam); }
  let tws = null; function twist(ps, kind, done){ // 판을 제자리에서 돌려 앉히는 모습. ps: [돌린 뒤의 판, ...]
    if (tws) endTwist(); if (calm) return done(); const G = ps.map(p => { const o = plates([p], kind), x = M(grid.ox)+(p[0]+p[2]/2)*C, z = M(grid.oy)+(p[1]+p[3]/2)*C, q = new THREE.Group(); o.position.set(-x, 0, -z); q.position.set(x, 0, z); q.add(o); L.turn.add(q); return q; }); tws = { G, t:0, done }; wake(); }
  function endTwist(){ const d = tws.done; tws = null; wipe(L.turn); d(); wake(3); }
  function floorAt(e){ aim(e); return ray.ray.intersectPlane(plane, hit) && hit.distanceTo(cam.position) < (pose === 'all' ? 240 : 60) ? { x:hit.x*1000, z:hit.z*1000 } : null; }
  function wallAt(e){ aim(e); const o = ray.ray.origin, d = ray.ray.direction, p = room.poly, H = view === 'site' ? WALL : WALL*LOWWALL; let best = null;
    const edge = (i, t) => { const a = p[i], b = p[(i+1) % p.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]); t = Math.min(1-250/l, Math.max(250/l, t)); let nx = -(b[1]-a[1])/l, nz = (b[0]-a[0])/l; const x = a[0]+(b[0]-a[0])*t, z = a[1]+(b[1]-a[1])*t; if (!inPoly(p, x+nx*30, z+nz*30)) { nx = -nx; nz = -nz; } return { x, z, nx, nz, e:i, t }; };
    p.forEach((a, i) => { const b = p[(i+1) % p.length], ax = M(a[0]), az = M(a[1]), ex = M(b[0])-ax, ez = M(b[1])-az, den = d.x*ez-d.z*ex; if (Math.abs(den) < 1e-9) return; const s = ((ax-o.x)*ez-(az-o.z)*ex)/den, t = ((ax-o.x)*d.z-(az-o.z)*d.x)/den; if (s <= 0 || t < 0 || t > 1) return; const y = o.y+d.y*s; if (y < 0 || y > H) return;
      const w = edge(i, t); if (w.nx*d.x+w.nz*d.z > 0) return; if (!best || s < best.s) best = { s, w }; });
    if (best) return best.w;
    const f = floorAt(e); if (!f) return null; let bd = 1200, r = null; p.forEach((a, i) => { const b = p[(i+1) % p.length], l2 = (b[0]-a[0])**2+(b[1]-a[1])**2, t = Math.min(1, Math.max(0, ((f.x-a[0])*(b[0]-a[0])+(f.z-a[1])*(b[1]-a[1]))/l2)), q = Math.hypot(a[0]+(b[0]-a[0])*t-f.x, a[1]+(b[1]-a[1])*t-f.z); if (q < bd) { bd = q; r = edge(i, t); } }); return r; }

  // ── 보는 자리 ──
  function hand(on){ const B = THREE.MOUSE, F = THREE.TOUCH; ctl.mouseButtons = on ? { LEFT:B.ROTATE, MIDDLE:B.DOLLY, RIGHT:B.PAN } : { LEFT:null, MIDDLE:B.PAN, RIGHT:B.ROTATE }; ctl.touches = on ? { ONE:F.ROTATE, TWO:F.DOLLY_PAN } : { ONE:null, TWO:F.DOLLY_ROTATE }; }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fly(pos, tar, done, sp = 2){ if (calm) { cam.position.copy(pos); ctl.target.copy(tar); done && done(); wake(); return; } tw = { a:cam.position.clone(), b:pos, c:ctl.target.clone(), d:tar, t:0, done, sp }; wake(); }
  function fit(){ const a = cam.aspect, v = Math.tan(cam.fov*Math.PI/360), b = seen(), w = b.x1-b.x0+.9, h = b.z1-b.z0+.9; return Math.max(w/(2*v*a), h/(2*v))*(pose === 'all' ? a < 1 ? 1.22 : 1.1 : 1); }
  let auto = false, pose = 'orbit'; ctl.addEventListener('start', () => { auto = false; }); canvas.addEventListener('wheel', () => { auto = false; }, { passive:true });
  function look(v, now){ stopLap(); pose = v; auto = true; tw = go = step = null; rest = 0; const b = seen(), was = view; ctl.maxDistance = v === 'all' ? 110 : 40; cam.near = v === 'all' ? .4 : .02; cam.far = v === 'all' ? 260 : 120; view = v === 'site' ? 'site' : 'orbit'; ctl.enabled = view === 'orbit'; cam.fov = view === 'site' ? 62 : 45; cam.updateProjectionMatrix(); const t = new THREE.Vector3(b.cx, 0, b.cz+(v === 'all' && cam.aspect < 1 ? fit()*.05 : 0));
    house.scale.y = own.scale.y = view === 'site' ? 1 : LOWWALL; if (patch) patch.scale.y = own.scale.y; lowTop(); tagAll(); sunRoom();
    if (view === 'site') { if (was !== 'site' || !inPoly(room.poly, site.x*1000, site.z*1000)) startSite(); applySite(); }
    else { const d = fit(); if (was === 'site') { cam.position.set(site.x, 1.6, site.z); ctl.target.copy(t); } const q = v === 'top' ? new THREE.Vector3(b.cx, d*1.06, b.cz+.01) : v === 'all' ? new THREE.Vector3(b.cx, d*.98, b.cz+d*.56) : new THREE.Vector3(b.cx+d*.1, d*.92, b.cz+d*.66); if (now) { tw = null; cam.position.copy(q); ctl.target.copy(t); cam.lookAt(t); cam.updateMatrixWorld(); } else fly(q, t); } wake(4); }
  const lowTop = () => { top.visible = own.visible && view === 'site'; }; // 위에서 볼 때는 문과 창 윗부분을 걷어 안이 보인다
  function startSite(){ const b = room.box, d = st && (st.dev.water || st.dev.elec); // 분배기 앞에서, 없으면 방 모서리에서 안쪽을 본다
    let best = null; const tx = b.cx, tz = b.cz; if (d) best = [M(d.x)+d.nx*.55, M(d.z)+d.nz*.55]; else { let q = -1; for (const [i, j] of grid.cells) { const x = M(grid.cx(i)), z = M(grid.cy(j)), s = Math.hypot(x-tx, z-tz) - (i+j)*-.01; if (s > q && grid.mask.has(key(i+2, j)) + grid.mask.has(key(i-2, j)) + grid.mask.has(key(i, j+2)) + grid.mask.has(key(i, j-2)) >= 2) { q = s; best = [x, z]; } } }
    best ||= [tx, tz]; site.x = best[0]; site.z = best[1]; let vx = tx-site.x, vz = tz-site.z; if (d) { vx += d.nx*.8; vz += d.nz*.8; } site.yaw = Math.atan2(-vx, -vz); site.pitch = -.42; }
  function applySite(){ cam.position.set(site.x, 1.6, site.z); cam.rotation.set(site.pitch, site.yaw, 0, 'YXZ'); wake(); }
  // 돌리기: 방이 시계방향으로 한 바퀴. 다시 부르거나 화면을 잡으면 멈춘다
  let lap = null; const LAP = 9, lapAt = t => { const k = .12; return t < k ? t*t/(2*k*(1-k)) : t > 1-k ? 1-(1-t)**2/(2*k*(1-k)) : (t-k/2)/(1-k); };
  function round(end){ if (lap) return stopLap(); if (tw) { cam.position.copy(tw.b); ctl.target.copy(tw.d); tw = null; } auto = false; rest = 0; go = step = null; lap = { t:0, a:0, s:1, k:roomy(), end }; wake(); }
  function roomy(){ // 도는 동안 방이 화면 밖으로 안 나가려면 얼마나 물러나야 하나. 일부러 크게 보고 있으면 그대로 둔다
    if (view !== 'orbit') return 1; const p = cam.position.clone(), q = cam.quaternion.clone(), v = new THREE.Vector3(), far = () => { cam.updateMatrixWorld(); return Math.max(...(pose === 'all' && names.length ? (b => [[b.x0, b.z0],[b.x1, b.z0],[b.x1, b.z1],[b.x0, b.z1]].map(q => q.map(k => k*1000)))(boxAll()) : room.poly).map(c => { v.set(M(c[0]), TOP, M(c[1])).project(cam); return Math.max(Math.abs(v.x), Math.abs(v.y)); })); }; const m0 = far(); let m = m0;
    if (m0 < 1.08) for (let i = 0; i < 24; i++) { spinBy(Math.PI/12); m = Math.max(m, far()); } cam.position.copy(p); cam.quaternion.copy(q); cam.updateMatrixWorld(); return m0 < 1.08 ? Math.min(2.4, Math.max(1, m/Math.max(.92, m0))) : 1; }
  function stopLap(){ if (!lap) return; const f = lap.end; lap = null; f && f(); }
  canvas.addEventListener('pointerdown', stopLap);
  let rest = 0; function spin(a){ stopLap(); if (tw) { cam.position.copy(tw.b); ctl.target.copy(tw.d); tw = null; } auto = false; rest += a; if (calm) { spinBy(rest); rest = 0; } wake(); }
  function spinBy(a){ if (view === 'site') { site.yaw += a; return applySite(); } cam.position.sub(ctl.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).add(ctl.target); cam.lookAt(ctl.target); wake(); }
  function turn(dx, dy){ step = null; site.yaw += dx*.004; site.pitch = Math.max(-1.45, Math.min(.7, site.pitch+dy*.004)); applySite(); }
  function faceDev(d){ if (view !== 'site' || !d) return; go = null; let q = .5; while (q < 1.5 && inPoly(room.poly, d.x+d.nx*(q+.2)*1000, d.z+d.nz*(q+.2)*1000)) q += .1; site.x = M(d.x)+d.nx*q; site.z = M(d.z)+d.nz*q; site.yaw = Math.atan2(site.x-M(d.x), site.z-M(d.z)); if (d === st.dev.boiler) { site.x += d.nz*.05; site.z -= d.nx*.05; } site.pitch = d === st.dev.boiler ? -Math.atan(.42/q) : d === st.dev.elec ? -.5 : -Math.atan(1.2/q); applySite(); }
  function walk(f, s){ step = null; const x = site.x-Math.sin(site.yaw)*f+Math.cos(site.yaw)*s, z = site.z-Math.cos(site.yaw)*f-Math.sin(site.yaw)*s; const ok = (a, b) => inPoly(room.poly, a*1000, b*1000); if (ok(x, z)) { site.x = x; site.z = z; } else if (ok(x, site.z)) site.x = x; else if (ok(site.x, z)) site.z = z; applySite(); }
  function walkTo(p){ if (inPoly(room.poly, p.x, p.z)) { go = [M(p.x), M(p.z)]; wake(); } }

  // ── 따뜻해지는 그림 ──
  function heat(Tm){ if (!Tm) { wipe(L.heat); heatTex = null; run = 0; mat.pipe.emissiveIntensity = 0; return wake(); }
    const w = grid.nx, h = grid.ny; if (!heatTex) { wipe(L.heat); heatTex = new THREE.DataTexture(new Uint8Array(w*h*4), w, h); heatTex.magFilter = heatTex.minFilter = THREE.LinearFilter; heatTex.colorSpace = THREE.SRGBColorSpace;
      const g = new THREE.PlaneGeometry(w*C, h*C).rotateX(-Math.PI/2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1-uv.getY(i)); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map:heatTex, transparent:true, toneMapped:false, depthWrite:false })); o.position.set(M(grid.ox)+w*C/2, TOP+.012, M(grid.oy)+h*C/2); o.renderOrder = 5; L.heat.add(o); }
    const d = heatTex.image.data, ramp = [[60,110,200],[250,205,90],[255,140,40],[235,50,40]];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = (j*w+i)*4, k = key(i, j), t = Math.min(.999, Math.max(0, Tm.get(k) || 0))*3, a = ramp[t | 0], b = ramp[Math.min(3, (t | 0)+1)], f = t-(t | 0); for (let c = 0; c < 3; c++) d[o+c] = a[c]+(b[c]-a[c])*f; d[o+3] = grid.mask.has(k) ? 40+Math.min(1, t)*120 : 0; }
    heatTex.needsUpdate = true; run = 1; mat.pipe.emissiveIntensity = 1.2; wake(); }

  // ── 제품 보기 ──
  function product(kind, w, h){ const g = new THREE.Group(), add = (ge, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const ph = g.userData.phase = new THREE.Vector2();
    const cells = (k, list) => { const o = new THREE.InstancedMesh(geo[k], mat[k], list.length); list.forEach(([x, z, y = 0], n) => { mx.makeTranslation(x, y, z); o.setMatrixAt(n, mx); }); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const plate = (k, a, b, y = 0) => { ph.set(a%2 ? .5 : 0, b%2 ? .5 : 0); const l = []; for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) l.push([(i-(a-1)/2)*C, (j-(b-1)/2)*C, y]); cells(k, l); if (k === 'low') for (const [x, z, r, n] of [[0, -b/2, 0, a],[0, b/2, 0, a],[-a/2, 0, 1, b],[a/2, 0, 1, b]]) if (n%2 === 0) add(half(r ? x : z, r), mat.lock, x*C, H.water, z*C); };
    const half = (s, r) => { const w = .031, d = .0042, q = new THREE.Shape(), k = r ? (s > 0 ? 1 : -1) : s > 0 ? 1 : -1; q.moveTo(-w, 0); q.lineTo(w, 0); q.lineTo(w-.003, d); q.lineTo(-w+.003, d); q.closePath(); const e = extrude(q, 0, .0004); if (r) e.rotateY(k > 0 ? Math.PI/2 : -Math.PI/2); else if (k < 0) e.rotateY(Math.PI); return e; }; // 온장 가장자리의 이음 홈
    const coil = (R, r, turns, layers, m, ties, tieMat) => { const pts = [], N = turns*layers*40, H = turns*r*2; for (let t = 0; t <= N; t++) { const a = t/40*Math.PI*2, k = Math.floor(t/(turns*40)), f = (t%(turns*40))/(turns*40), rr = R-k*r*1.85+Math.sin(a*.37+k)*r*.45+Math.sin(a*2.01)*r*.3, y = r+(k%2 ? 1-f : f)*(H-r)+Math.sin(a*.71)*r*.35; pts.push(new THREE.Vector3(Math.cos(a)*rr, Math.max(r, y), Math.sin(a)*rr)); }
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N*1.2 | 0, r, 8), m); const T0 = layers*r*1.85+r*2.2; for (let k = 0; k < ties; k++) { const a = k/ties*Math.PI*2+.5, s = new THREE.Shape(); s.moveTo(-T0/2, 0); s.lineTo(T0/2, 0); s.lineTo(T0/2, H+r*2.4); s.lineTo(-T0/2, H+r*2.4); s.closePath(); const i = new THREE.Path(), z = r*.35; i.moveTo(-T0/2+z, z); i.lineTo(T0/2-z, z); i.lineTo(T0/2-z, H+r*2.4-z); i.lineTo(-T0/2+z, H+r*2.4-z); i.closePath(); s.holes.push(i); const o = add(new THREE.ExtrudeGeometry(s, { depth:r*2.6, bevelEnabled:false }), tieMat, Math.cos(a)*(R-T0/2+r*1.5), 0, Math.sin(a)*(R-T0/2+r*1.5)); o.rotation.y = -a; } };
    if (kind === 'low') plate('low', w || 4, h || 2); if (kind === 'up') plate('up', w || 2, h || 2, UPH-H.water);
    if (kind === 'term') add(geo.tlow, mat.tlow); if (kind === 'termup') add(geo.tup, mat.term, 0, -TLOW*H.water/.0201);
    if (kind === 'termset') { add(geo.tlow, mat.tlow); const u = add(geo.tup, mat.term, C, .07); u.castShadow = true; const l = []; for (let j = -2; j <= 1; j++) for (let i = -2; i <= 2; i++) if (i === 2 || j < -1 || j > 0) l.push([(i+.5)*C, (j+.5)*C]); cells('low', l);
      for (let n = 0; n < 10; n++) { const w = lanePath(n, -.06).map(([s, l]) => [s-2*C, .0130, l]), z = w[w.length-1]; w.push(n === 4 || n === 5 ? [3*C, .0130, z[2]] : [z[0], .0130, Math.sign(z[2])*2*C]); add(tube(w, .0078, '#f4f4f1', 14), mat.tube); } }
    if (kind === 'set') { plate('low', 4, 4); const e = .42, bend = []; for (let t = 0; t <= 16; t++) { const a = -Math.PI/2+t/16*Math.PI; bend.push([-C-Math.cos(a)*C/2, .0131, Math.sin(a)*C/2]); } add(tube([[e, .0131, -.5*C], ...bend, [e, .0131, .5*C]], .0078, '#f4f4f1', 14), mat.tube); add(tube([[-e, .0131, 1.5*C],[e, .0131, 1.5*C]], .0078, '#f4f4f1', 14), mat.tube); const l = []; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) l.push([(i+.5)*C, (j-.5)*C]); cells('up', l); }
    if (kind === 'water') coil(.27, .008, 7, 4, mat.tube, 3, mat.tag); if (kind === 'elec') { coil(.13, .0036, 11, 7, mat.wire, 3, mat.white); add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.1, .012, .08],[.16, .006, .11],[.2, .005, .06],[.23, .005, .1]].map(q => new THREE.Vector3(...q))), 30, .0045, 10), mat.cord); }
    if (kind === 'ins') { const R = .075, o = add(new THREE.CylinderGeometry(R, R, .9, 40, 1), [mat.ins, mat.rollEnd, mat.rollEnd], 0, R, -.2); o.rotation.z = Math.PI/2; const f = add(new THREE.BoxGeometry(.9, .002, .6), [mat.foamed, mat.foamed, mat.ins, mat.foamed, mat.foamed, mat.foamed], 0, .001, .1); f.receiveShadow = true; }
    if (kind === 'bond') { add(new THREE.CylinderGeometry(.033, .033, .24, 24), new THREE.MeshStandardMaterial({ color:'#f4a3b8', roughness:.5 }), 0, .12, 0); add(new THREE.CylinderGeometry(.012, .026, .03, 16), mat.white, 0, .255, 0); const n = add(new THREE.CylinderGeometry(.004, .004, .16, 8), mat.white, .07, .275, 0); n.rotation.z = -1.25; for (let i = 0; i < 7; i++) add(new THREE.IcosahedronGeometry(.014+rnd(i, 1)*.012, 1), mat.foam, .1+i*.022, .012, .06+rnd(i, 3)*.015); }
    if (kind === 'devboiler' || kind === 'devboilface') { const o = device('boiler'); if (kind === 'devboilface') o.rotation.x = -.9; g.add(o); } if (kind === 'devwater') g.add(device('water', 5)); if (kind === 'develec') g.add(device('elec')); if (kind === 'devface') { const o = device('elec'); o.children.filter(c => c.position.y < 1.2 || c.position.y > 1.4).forEach(c => o.remove(c)); o.rotation.x = -.9; g.add(o); } g.traverse(o => { if (o.isSprite) o.visible = false; });
    return g; }
  function shoot(g, w, h){ const wn = walls.n.value; walls.n.value = 0; const keep = phase.value.clone(); if (g.userData.phase) phase.value.copy(g.userData.phase); const s = new THREE.Scene(); s.environment = scene.environment; s.environmentIntensity = .5; const l = new THREE.DirectionalLight('#fff', 2.1); l.position.set(-1.1, 1.9, .5); s.add(l, g); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length()/2, q = new THREE.PerspectiveCamera(28, w/h, .01, 20); q.position.copy(c).add(new THREE.Vector3(.35, .95, 1).normalize().multiplyScalar(r/Math.sin(.245)*1.02)); q.lookAt(c);
    const o = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.setClearColor(0, 0); renderer.render(s, q); const u = canvas.toDataURL('image/png'); walls.n.value = wn; phase.value.copy(keep); renderer.setPixelRatio(pr); renderer.setSize(o.x, o.y, false); wake(3); return u; }
  function inspect(kind, dims){ walls.n.value = 0; if (!kind) { if (room) setWalls(room.poly); insp.visible = false; world.visible = true; if (saved) { cam.position.copy(saved.p); ctl.target.copy(saved.t); view = saved.v; ctl.enabled = view === 'orbit'; cam.fov = saved.f; cam.updateProjectionMatrix(); if (view === 'site') applySite(); saved = null; } phase.value.set(M(grid.ox)/C, M(grid.oy)/C); sunRoom(); return wake(4); }
    if (!saved) saved = { p:cam.position.clone(), t:ctl.target.clone(), v:view, f:cam.fov }; tw = null; wipe(insp); const g = product(kind); phase.value.copy(g.userData.phase); insp.add(g); const b = new THREE.Box3().setFromObject(g), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), r = s.length()/2; const f = new THREE.Mesh(new THREE.CircleGeometry(r*14, 48).rotateX(-Math.PI/2), new THREE.MeshStandardMaterial({ color:'#c9c5bd', roughness:.9 })); f.position.y = b.min.y-.001; f.receiveShadow = true; insp.add(f);
    if (dims && kind === 'devboiler') [[dims[0], 0, BY+BH+.035, BD], [dims[1], -BW/2-.055, BY+BH-.02, .03], [dims[2], -BW/2-.055, BY+BH/2, BD]].forEach(([t, x, y, z]) => { const l = label(t, { bg:'#17181a', h:.03 }); l.position.set(x, y, z); insp.add(l); });
    else if (dims) { const h = r*.13; [[dims[0], c.x, b.min.y+.002, b.max.z+h],[dims[1], b.max.x+h*1.7, b.min.y+.002, c.z],[dims[2], b.min.x-h*1.7, b.max.y, b.min.z]].forEach(([t, x, y, z]) => { if (!t) return; const l = label(t, { bg:'#17181a', h }); l.position.set(x, y, z); insp.add(l); }); }
    insp.visible = true; world.visible = false; view = 'orbit'; ctl.enabled = true; cam.fov = 35; cam.updateProjectionMatrix(); const d = r/Math.sin(.3)*(cam.aspect < 1 ? 1/cam.aspect : 1)*1.05; ctl.target.copy(c); cam.position.set(c.x+d*.3, c.y+d*.62, c.z+d*.72); if (kind === 'devboiler') { ctl.target.set(.05, BY+.06, .04); cam.position.set(.42, BY+.22, 1.3*(cam.aspect < 1 ? 1/cam.aspect : 1)); } if (kind === 'devwater') { ctl.target.set(0, .43, .04); cam.position.set(.42, .72, 1.25*(cam.aspect < 1 ? 1/cam.aspect : 1)); } if (kind === 'develec') { ctl.target.set(0, 1.27, 0); cam.position.set(.14, 1.33, .5); } sun.position.set(c.x+1.5, 3, c.z+1); sun.target.position.copy(c); wake(4); }

  // ── 한 장씩 그리기 ──
  function size(){ const p = canvas.parentElement, w = p.clientWidth, h = p.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w/h; cam.updateProjectionMatrix(); if (room && auto && view === 'orbit' && !insp.visible) look(pose, true); wake(3); }
  const ro = new ResizeObserver(size); ro.observe(canvas.parentElement); size();
  let last = performance.now(), opts = {};
  function tick(now){ const raw = Math.min(.3, (now-last)/1000), dt = Math.min(.05, raw); last = now;
    if (tw) { tw.t = Math.min(1, tw.t+dt*tw.sp); const e = tw.sp < 1 ? tw.t*tw.t*(3-2*tw.t) : 1-(1-tw.t)**3; cam.position.lerpVectors(tw.a, tw.b, e); ctl.target.lerpVectors(tw.c, tw.d, e); if (tw.t === 1) tw = null; wake(); }
    if (tws) { tws.t = Math.min(1, tws.t+dt*2.2); const e = 1-(1-tws.t)**3; tws.G.forEach(q => { q.rotation.y = -Math.PI/2*(1-e); q.position.y = .09*Math.sin(Math.PI*tws.t); }); wake(); if (tws.t === 1) endTwist(); }
    if (lap) { lap.t = Math.min(1, lap.t+raw/LAP); const a = 2*Math.PI*lapAt(lap.t); spinBy(a-lap.a); lap.a = a; if (lap.k > 1) { const u = Math.min(1, lap.t/.16, (1-lap.t)/.16), z = 1+(lap.k-1)*u*u*(3-2*u); cam.position.sub(ctl.target).multiplyScalar(z/lap.s).add(ctl.target); lap.s = z; } if (lap.t === 1) stopLap(); }
    if (rest) { const a = Math.abs(rest) < .004 ? rest : rest*Math.min(1, dt*9); rest -= a; spinBy(a); }
    if (go) { const dx = go[0]-site.x, dz = go[1]-site.z, l = Math.hypot(dx, dz), s = Math.min(l, dt*2.6); if (l < .02 || view !== 'site') go = null; else { site.x += dx/l*s; site.z += dz/l*s; applySite(); } }
    if (Math.abs(spread-spreadTo) > .001) { spread += (spreadTo-spread)*(calm ? 1 : Math.min(1, dt*6)); L.low.position.y = L.gap.position.y = L.bond.position.y = spread*.35; L.pipe.position.y = L.flow.position.y = L.num.position.y = spread*.85; L.up.position.y = L.heat.position.y = spread*1.5; L.fin.position.y = spread*2.1; wake(3); }
    if (step) { step.t = Math.min(1, step.t+dt*.75); const e = step.t*step.t*(3-2*step.t); for (const k of ['x','z','yaw','pitch']) site[k] = step.a[k]+(step.b[k]-step.a[k])*e; if (step.t === 1) step = null; if (view === 'site') applySite(); else step = null; }
    if (lines.length) { drip(dt); wake(); } if (L.mark.children.length) pulse(dt);
    if (run && !calm) { mat.pipe.emissiveMap.offset.x -= dt*.9; wake(); }
    if (ctl.enabled) ctl.update(dt);
    if (st && room && !insp.visible) { const f = view === 'orbit' && opts.wide !== false && cam.position.distanceTo(ctl.target) > 2.6 && (spreadTo || !st.up.length || opts.flow); if (f !== fat) { fat = f; drawPipes(opts); wake(); } }
    onFrame && onFrame(dt);
    if (dirty > 0) { dirty--; renderer.render(scene, cam); } }
  renderer.setAnimationLoop(tick);

  return { tris:() => Object.fromEntries(Object.keys(geo).map(k => [k, (geo[k].index || geo[k].attributes.position).count/3])), loadHouse, setRoom, draw:(s, o = {}) => { opts = o; draw(s, o); }, ghost, select, twist, floorAt, wallAt, look, hand, turn, spin, round, stopLap, get lapping(){ return !!lap; }, faceDev, walk, walkTo, flow, marks, focus, leaking:n => leakT.has(n), joints:() => joint, heat, inspect, product, shoot, wake,
    mates:() => kept.size, hue:v => { if (v === hue) return; hue = v; if (room) { setMates(mateList); showMates(); wake(3); } }, setPicks:(a, b) => { picks = new Set(a); laid = new Set(b); tagAll(); wake(); }, spread:v => { spreadTo = v ? 1 : 0; wake(); }, bg:c => { scene.background = new THREE.Color(c); wake(); }, get view(){ return view; }, setSheet:(w, dir) => { sheet = { w:w/1000, dir }; }, stripAt:p => Math.floor((M(sheet.dir ? p.z : p.x)-lo())/sheet.w), strips:() => Math.ceil((hi()-lo())/sheet.w-.001), stripPoly, info:() => renderer.info.render, skip:n => { while (n-- > 0) tick(last+50); last = performance.now(); },
    screen:(x, z) => { v3.set(M(x), TOP, M(z)).project(cam); const b = canvas.getBoundingClientRect(); return [(v3.x+1)/2*b.width+b.left, (1-v3.y)/2*b.height+b.top]; } };
}
