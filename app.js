import { P, LOW, UP, TERM, TERMUP, termHalves, termSpot, terminalOf, exits, bringBack, fitRoll, LIMIT, WATT, key, makeGrid, polyArea, inPoly, occ, cellsOf, fits, autoLower, autoUpper, seamsOf, sheets, zone, pipeLen, runs, reach, autoLoops, sidePos, rollFor, breaks, real, coldOf, bestWire, heatStep, cutPlan, sheetDir } from './core.js';
import { createStage, loopColor } from './stage.js';
import { openCad, findRooms, readSizes, sketch, wallSegs } from './plan.js';

const $ = id => document.getElementById(id), KEY = 'sro-site-v1';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const blank = () => ({ ins:[], low:[], up:[], bond:[], dev:{ water:null, elec:null }, loops:[], fin:false });
const f1 = v => (Math.round(v*10)/10).toLocaleString('ko-KR');
const I = { room:'<path d="M4 10.5L12 4l8 6.5V20H4zM10 20v-6h4v6"/>', ins:'<path d="M12 4l9 4.5-9 4.5-9-4.5zM3 12.5l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5"/>', dev:'<rect x="6" y="3" width="12" height="18" rx="3"/><path d="M9.5 7.5h5"/><circle cx="12" cy="14.5" r="2.6"/>', low:'<rect x="3" y="3" width="18" height="18" rx="3.5"/><circle cx="8.5" cy="8.5" r="2"/><circle cx="15.5" cy="8.5" r="2"/><circle cx="8.5" cy="15.5" r="2"/><circle cx="15.5" cy="15.5" r="2"/>', wire:'<path d="M4 20V7a2.7 2.7 0 0 1 5.4 0v10a2.6 2.6 0 0 0 5.2 0V7A2.7 2.7 0 0 1 20 7v13"/>', up:'<rect x="3" y="3" width="13" height="13" rx="3"/><path d="M20 9v8a3 3 0 0 1-3 3H9"/>', run:'<path d="M12 3c1 4 5.5 5.5 5.5 10.5a5.500 5.500 0 0 1-11 0c0-2 1-3.500 2-4.500.3 1.500 1 2.300 2 2.500C10 8 10.500 5 12 3z"/>',
  sel:'<path d="M6 3.500l12.500 8-5.700 1.200-2.900 5.300z"/>', plus:'<path d="M12 5v14M5 12h14"/>', go:'<path d="M9 5l7 7-7 7"/>', rot:'<path d="M20 12a8 8 0 1 1-2.6-5.9M20 3v4.5h-4.5"/>', cut:'<circle cx="6" cy="6.500" r="2.500"/><circle cx="6" cy="17.500" r="2.500"/><path d="M8.200 8L20 17M8.200 16L20 7"/>', move:'<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>', erase:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', all:'<path d="M5 12.500l4.500 4.500L19 7.500"/>' };
I.cuts = I.snip = I.cut; I.seelow = '<path d="M3 12s3.300-6 9-6 9 6 9 6-3.300 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.600"/>'; I.plan = '<path d="M4 4h16v16H4zM4 11h7V4M11 15v5"/>'; I.dims = '<path d="M3 12h18M3 8v8M21 8v8M7 9.500L4 12l3 2.500M17 9.500l3 2.500-3 2.500"/>'; I.other = I.rot; I.why = I.seelow; I.bondoff = I.erase; I.tour = I.go; I.turnins = I.rot;
const ico = k => I[k] ? `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>` : '';
const ring = (p, w) => `<svg class="ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${50-w/2}" stroke-width="${w}"/>${p > 0 ? `<circle class="p" cx="50" cy="50" r="${50-w/2}" stroke-width="${w}" pathLength="100" stroke-dasharray="${Math.min(100, p*100)} 100"/>` : ''}</svg>`;
const SHORT = { room:'현장', ins:'단열', dev:'기기', low:'하판', wire:'배선', up:'상판', run:'시운전' };
const STEPS = [['room','현장'],['ins','단열 시트'],['dev','분배기·조절기'],['low','하판'],['wire','배선'],['up','상판'],['run','시운전']];
const NAME = { water:'온수 배관', elec:'전열선' }, HEAD = { water:'분배기', elec:'온도조절기', boiler:'보일러' }, BOIL = 24 // 보일러 한 대가 데우는 넓이(㎡), 회사 홈페이지;
const INFO = {
  low:['차콜 하판', '606 × 303 × 20mm. 1박스 9장, 19kg. 동그란 돌기 사이 홈으로 배관이 지나가요.', ['606mm', '303mm', '20mm']],
  term:['터미널 하판', '606 × 303 × 15.5mm. 분배기 바로 앞에 먼저 놓는 판이에요. 분배기에서 온 관이 한쪽으로 모여 들어와 양옆과 앞으로 갈라져 나가요. 한 장에 다섯 줄(열 가닥)까지예요.', ['606mm', '303mm', '15.5mm']],
  termup:['터미널 상판', '303 × 303 × 4.5mm. 터미널 하판 한 장에 두 장을 덮어요.', ['303mm', '303mm', '4.5mm']],
  termset:['터미널에서 관이 갈라지는 모습', '왼쪽이 분배기 쪽이에요. 홈페이지 그림처럼 옆으로 네 가닥씩, 앞으로 두 가닥이 나가요.', []],
  up:['차콜 상판', '303 × 303 × 3.3mm. 1박스 36장, 6.3kg. 구멍으로 하판 돌기가 올라와 평평해지고, 하판 이음매를 덮어 잡아 줘요.', ['303mm', '303mm', '3.3mm']],
  set:['하판, 배관, 상판이 맞물린 모습', '배관은 홈에 눕고, 상판이 그 위를 덮어요.', []],
  water:['온수 배관', 'XL·PE-RT, 안지름 12mm, 바깥지름 16mm. 한 줄(1구)은 90m, 13㎡를 넘지 않게 해요.', []],
  elec:['무자계 전열선', '1평에 20m, 1m에 25W예요. 한 홈마다 지그재그로 깔고, 양쪽 끝을 모두 온도조절기로 가져와요. 절대로 잘라 쓰면 안 돼요.', []],
  ins:['단열 시트', '두께 2mm. 알루미늄 면이 위로 오게 깔아요. 은박에 눈금이 찍힌 시공 사진 속 시트를 본떴어요.', []], bond:['본드(폼)', '하판이 안 들어가는 벽 쪽 틈을 메워요.', []],
  devwater:['분배기', '배관이 나가고 돌아오는 곳이에요. 시공 사진처럼 위쪽 줄마다 황동 밸브와 나비 손잡이가 달려 있어요.', []], develec:['온도조절기', '시공 사진에 나온 UTH-170 모양이에요. 전열선 양쪽 끝이 검은 선으로 이어져 여기로 올라와요.', []],
  devboiler:['에스로 보일러', 'SRO-N23, 230 × 370 × 115mm, 2.6kg. 2.5kW, 220V 15A 콘센트에 꽂아 써요. 물통 1.6리터, 최고 80℃, 한 대에 24㎡까지예요. 옆의 룸콘 크기는 어림이에요.', ['230mm', '115mm', '370mm']] };

let S = { v:1, cur:null, rooms:[] }, room, grid, L, step = 'low', tool = 'put', size = { low:0, up:0 }, rot = 0, wt = 'water', open = -1, hand = false, nums = null, tint = null, half = false, spread = false;
let hist = [], futr = [], T = null, on = false, thumbs = {}, pics = {}, house = null;
const stage = createStage($('cv'), frame);

// ── 저장 ──
const pack = () => { const o = { v:1, cur:S.cur, roll:S.roll, game:S.game, rooms:S.rooms.map(({ box, ...r }) => ({ ...r, L:{ ...r.L, loops:r.L.loops.map(({ _ends, _lane, ...l }) => l) } })) }; if (held) { const q = o.rooms.find(r => r.id === room.id).L; q[step] = [...q[step], from]; if (was) Object.assign(q, JSON.parse(was)); } return o; };
let sv; function save(){ clearTimeout(sv); sv = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch (e) {} }, 250); }
const snap = () => JSON.stringify({ ...L, loops:L.loops.map(({ _ends, _lane, ...l }) => l), open });
function mark(){ hist.push(snap()); if (hist.length > 80) hist.shift(); futr = []; }
function back(a, b){ if (!a.length) return; b.push(snap()); const o = JSON.parse(a.pop()); open = o.open; delete o.open; room.L = L = o; stopRun(); refresh(); }

// ── 단열 시트 자르기 ──
const cm = v => Math.round(v/10).toLocaleString('ko-KR'), roll = () => S.roll ||= { w:1000, r:50000 }, dirOf = (r, j = !!roll().j) => r.L.dir ?? (r.L.ins.length ? 0 : memo('d'+j, [r.poly], () => sheetDir(r.poly, roll().w, roll().r, j))), kin = () => S.rooms.filter(r => r.src === room.src && r.plan === room.plan);
const memos = new Map(); function memo(k, v, f){ const id = k+JSON.stringify([roll(), v]); if (!memos.has(id)) { if (memos.size > 200) memos.clear(); memos.set(id, f()); } return memos.get(id); }
const planOf = (rs, j = !!roll().j, turn = 0) => { const q = rs.map(r => ({ id:r.id, name:r.name, poly:r.poly, dir:turn ? 1-dirOf(r, j) : dirOf(r, j) })); return memo('p'+j, q, () => cutPlan(q, roll().w, roll().r, j)); };
const joinsOf = p => p.jobs.reduce((n, j) => n+j.parts.length-1, 0);
function turnIns(lift){ mark(); const t = lift && L.ins.length ? above('ins', new Set(grid.mask)) : '', d = 1-dirOf(room), full = L.ins.length >= stripsOf(room, dirOf(room)); L.dir = d; L.ins = full ? allIns(room, d) : []; refresh(); return t; }
const stripsOf = (r, d) => { const v = r.poly.map(p => p[d]); return Math.ceil((Math.max(...v)-Math.min(...v))/roll().w-.001); }, allIns = (r, d) => Array.from({ length:stripsOf(r, d) }, (_, i) => i);
function setRoll(w, r){ if (w === roll().w && r === roll().r) return; const was = S.rooms.map(q => q.L.ins.length ? [q, dirOf(q), q.L.ins.length >= stripsOf(q, dirOf(q))] : null).filter(Boolean); S.roll = { ...roll(), w, r }; for (const [q, d, full] of was) { q.L.dir = d; q.L.ins = full ? allIns(q, d) : []; } hist = []; futr = []; refresh(); }
let cutAll = false;
function cutView(){ const g = kin(), rs = cutAll ? g : [room], p = planOf(rs), W = roll().w, many = rs.length > 1, max = Math.max(...p.cuts.map(c => c.len)), sum = p.used/1000, pct = Math.round(p.waste/(p.used*W)*100);
  const tag = q => { const n = q.job.parts.length > 1 ? `${q.job.no}-${q.job.parts.indexOf(q)+1}` : q.job.no; return `${n}번`; }, full = q => (many ? q.job.room.name+' ' : '')+tag(q);
  const groups = new Map(); for (const c of p.cuts) { const k = many && !c.parts.some(q => q.reuse) ? c.parts[0].job.room.id : '', id = [k, Math.round(c.len), c.parts.map(q => [q.x, q.y, q.w, q.l].map(Math.round)), p.keep.filter(o => o.c === c).map(o => [o.x, o.y, o.w, o.l].map(Math.round))].join('|'); groups.has(id) ? groups.get(id).push(c) : groups.set(id, [c]); }
  const strip = cs => { const c = cs[0], k = 1000/max, h = W*k, w = c.len*k, fs = 32, over = [...c.parts.filter(q => q.reuse), ...p.keep.filter(o => o.c === c)], box = (q, cls, t) => { const x = q.y*k, y = q.x*k, bw = q.l*k, bh = q.w*k, up = bw < bh && bw < 150 && bh > 90; let f = Math.min(fs, (up ? bw : bh)*.62, (up ? bh : bw)/Math.max(3, t.length)*1.5); let tx = x+bw/2, ty = y+bh/2; if (cls === 'use' && over.length) { const hw = t.length*f*.42, hit = (a, b) => over.some(o => a+hw > o.y*k && a-hw < (o.y+o.l)*k && b+f*.6 > o.x*k && b-f*.6 < (o.x+o.w)*k); let ok = !hit(tx, ty); for (const v of [.5, .22, .78]) for (let n = 0; n < 9 && !ok; n++) { const a = x+hw+8+(bw-2*hw-16)*n/8, b = y+bh*v; if (!hit(a, b)) { ok = true; tx = a; ty = b; } } if (!ok) f = 0; }
      return `<rect class="${cls}" x="${x+1.5}" y="${y+1.5}" width="${Math.max(1, bw-3)}" height="${Math.max(1, bh-3)}" rx="9"/>${f > 23 ? `<text class="${cls}" x="${tx}" y="${ty}" font-size="${f}"${up ? ` transform="rotate(-90 ${tx} ${ty})"` : ''}>${esc(t)}</text>` : ''}`; };
    return `<svg class="cut" viewBox="0 0 1000 ${h}" role="img" aria-label="롤에서 자른 조각 그림"><rect class="scrap" x="1.5" y="1.5" width="${w-3}" height="${h-3}" rx="9"/>${c.parts.map(q => box(q, q.reuse ? 're' : 'use', cs.length > 1 ? cs.map(d => tag(d.parts[c.parts.indexOf(q)])).join(' ') : full(q))).join('')}${p.keep.filter(o => o.c === c).map(o => box(o, 'keep', `남김 ${cm(o.w)}×${cm(o.l)}`)).join('')}</svg>`; };
  const steps = [...groups.values()].map((cs, i) => { const c = cs[0], re = c.parts.filter(q => q.reuse), own = c.parts.filter(q => !q.reuse), nm = many ? own[0].job.room.name+', ' : '';
    return `<li><b>${nm}롤에서 ${cm(c.len)}cm${cs.length > 1 ? `씩 ${cs.length}장` : ' 한 장'} 자르기</b>${own.length > 1 ? `<p>폭을 ${cm(own[0].turn ? own[0].l : own[0].w)}cm씩 ${own.length}줄로 갈라 이어 깔아요.</p>` : own[0].w < W-5 ? `<p>${own[0].job.l > 2*own[0].w ? `세로로 길게 폭 ${cm(own[0].w)}cm를 갈라 한 장으로 깔아요.` : `폭은 ${cm(own[0].w)}cm만 써요.`}</p>` : ''}${re.length ? `<p class="hot">남은 쪽에서 ${re.map(q => `${full(q)} ${cm(q.turn ? q.l : q.w)}×${cm(q.len)}cm`).join(', ')}를 오려 써요.</p>` : ''}${strip(cs)}</li>`; }).join('');
  const maps = rs.map(r => { const js = p.jobs.filter(j => j.room.id === r.id), d = dirOf(r), xs = r.poly.map(q => q[0]), ys = r.poly.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs)-x0, h = Math.max(...ys)-y0, u = Math.max(w, h)/40, id = 'cp'+r.id, pins = [];
    const inside = (x, y) => { let c = false; r.poly.forEach(([ax, ay], i) => { const [bx, by] = r.poly[(i+1)%r.poly.length]; if ((ay > y) !== (by > y) && x < (bx-ax)*(y-ay)/(by-ay)+ax) c = !c; }); return c; };
    const spot = ([x, y, w, h], f) => { const m = f*.75, fit = (a, b) => [[-m,-m],[m,-m],[-m,m],[m,m],[0,0]].every(([p, q]) => inside(a+p, b+q)); let best = null; for (let i = 0; i < 17; i++) for (let j = 0; j < 17; j++) { const a = x+w*(i+.5)/17, b = y+h*(j+.5)/17, e = Math.hypot(a-x-w/2, b-y-h/2); if ((!best || e < best[0]) && fit(a, b)) best = [e, a, b]; } return best ? [best[1], best[2], f] : [x+w/2, y+h/2, f]; };
    const label = (q, x, y, f) => { const t = tag(q).replace('번', ''), c = q.reuse ? 're' : 'use'; if (f > u*1.3) return `<text class="${c}" x="${x}" y="${y}" font-size="${f}">${t}</text>`; const z = u*1.7, bw = z*(t.length*.6+.9); x = Math.max(x0+bw/2, Math.min(x0+w-bw/2, x)); y = Math.max(y0+z*.7, Math.min(y0+h-z*.7, y)); pins.push(`<rect class="${c}" x="${x-bw/2}" y="${y-z*.7}" width="${bw}" height="${z*1.4}" rx="${z*.7}" stroke-width="${u*.3}"/><text class="${c}" x="${x}" y="${y}" font-size="${z}">${t}</text>`); return ''; };
    return `<figure><svg class="lay" viewBox="${x0-u} ${y0-u} ${w+2*u} ${h+2*u}" role="img" aria-label="${esc(r.name)}에 까는 자리"><clipPath id="${id}"><polygon points="${r.poly.map(q => q.join()).join(' ')}"/></clipPath><g clip-path="url(#${id})">${js.map(j => { let at = j.y; return j.parts.map(q => { const a = d ? [at, j.x, q.len, j.w] : [j.x, at, j.w, q.len]; at += q.len; return `<rect class="${q.reuse ? 're' : 'use'}" x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}" stroke-width="${u*.35}"/>${label(q, ...spot(a, Math.min(u*3, a[2]*.42, a[3]*.7)))}`; }).join(''); }).join('')}</g><polygon class="edge" points="${r.poly.map(q => q.join()).join(' ')}" stroke-width="${u*.5}"/>${pins.join('')}</svg>${many ? `<figcaption>${esc(r.name)}</figcaption>` : ''}</figure>`; }).join('');
  const kg = new Map(); p.keep.forEach(o => { const [a, b] = [o.w, o.l].sort((q, r) => q-r), k = `${cm(a)}×${cm(b)}cm`; kg.set(k, (kg.get(k) || 0)+1); }); const keepT = [...kg].map(([k, n]) => k+(n > 1 ? ` ${n}장` : '')).join(', '), left = p.left.filter(v => v > 10);
  const pl = planOf(rs, false), pj = planOf(rs, true), sl = joinsOf(pl), sj = joinsOf(pj), diff = (pl.used-pj.used)/1000, turned = !many && planOf(rs, !!roll().j, 1), less = turned ? (p.used-turned.used)/1000 : 0, j = !!roll().j, sm = n => n ? `중간 이음 ${n}곳` : '중간 이음 없음';
  const how = sj === sl && Math.abs(diff) < .05 ? '' : `<section class="c"><h3>좁고 긴 자리는</h3><div class="seg wide in2"><button data-join="" aria-pressed="${!j}">세로로 길게 한 장</button><button data-join="1" aria-pressed="${j}">짧게 잘라 잇기</button></div><p>길게 자르면 롤 ${f1(pl.used/1000)}m, ${sm(sl)}. 짧게 이으면 롤 ${f1(pj.used/1000)}m, ${sm(sj)}.</p></section>`;
  const tip = less > .3 ? `<section class="c"><h3>시트 방향을 돌리면 ${f1(less)}m 덜 써요</h3><p>${joinsOf(turned) > joinsOf(p) ? `대신 ${sm(joinsOf(turned))}이에요. ` : ''}지금 깐 방향을 90도 돌려요.</p><button class="go" data-turn="1">방향 돌리기</button></section>` : '';
  $('cutB2').innerHTML = `${g.length > 1 ? `<div class="seg wide"><button data-all="" aria-pressed="${!cutAll}">${esc(room.name)}만</button><button data-all="1" aria-pressed="${cutAll}">도면 전체 ${g.length}곳</button></div>` : ''}
<div class="four"><div class="c"><div class="m">롤</div><div class="n">${p.rolls.length}<small>개</small></div><div class="d">모두 ${f1(sum)}m 써요</div></div><div class="c"><div class="m">남는 롤</div><div class="n">${f1(left.reduce((a, b) => a+b, 0)/1000)}<small>m</small></div><div class="d">${left.length > 1 ? left.map(v => f1(v/1000)+'m').join(', ') : '안 자르고 그대로'}</div></div><div class="c"><div class="m">남는 조각</div><div class="n">${p.keep.length}<small>장</small></div><div class="d">${p.reused.length ? `${p.reused.length}장은 다른 자리에 써요` : p.keep.length ? '보관할 만한 크기' : '보관할 것이 없어요'}</div></div><div class="c"><div class="m">버리는 양</div><div class="n">${f1(p.waste/1e6)}<small>㎡</small></div><div class="d">${pct ? `자른 시트의 ${pct}%` : p.waste > 5e4 ? '자른 시트의 1%도 안 돼요' : '거의 없어요'}</div></div></div>
${how}${tip}<section class="c"><h3>남는 것은 이렇게</h3><ul class="say">${p.reused.length ? `<li>분홍 자리 ${p.reused.length}곳은 새로 안 자르고 남은 조각으로 채워요.</li>` : ''}${left.length ? `<li>남는 롤 ${left.map(v => f1(v/1000)+'m').join(', ')}는 말아서 다음 방이나 다음 현장에 써요.</li>` : ''}${keepT ? `<li>${keepT} 조각은 보관했다가 문턱이나 좁은 자리에 써요.</li>` : '<li>따로 보관할 만한 조각은 안 남아요.</li>'}${p.waste > 5e4 ? '<li>나머지는 폭 15cm가 안 되는 자투리라 버려요.</li>' : ''}${!cutAll && g.length > 1 && p.keep.length ? '<li>도면 전체를 누르면 이 조각을 다른 방에 쓸 수 있는지도 계산해요.</li>' : ''}</ul></section>
<section class="c"><h3>까는 자리</h3><div class="lays${many ? ' many' : ''}">${maps}</div></section><section class="c"><h3>자르는 순서</h3><ol class="steps">${steps}</ol></section>`; }
const openCut = () => { $('rw').value = roll().w/10; $('rl').value = roll().r/1000; cutView(); $('cutD').showModal(); $('cutD').scrollTop = 0; };

// ── 계산 ──
const termSet = () => new Set(occ(L.low.filter(p => p[4])).keys()), runSet = () => { const t = termSet(); return new Set([...occ(L.low).keys()].filter(k => !t.has(k))); }, theTerm = () => terminalOf(grid, L.low, L.dev.water), devOf = t => L.dev[t] && { ...L.dev[t], t, term:t === 'water' ? theTerm() : null };
const lowSet = () => new Set(occ(L.low).keys()), upSet = () => new Set(occ(L.up).keys()), pipeSet = () => new Set(L.loops.flatMap(l => real(l).map(n => key(...n))));
const len = l => L.dev[l.t] ? pipeLen(grid, { ...L.dev[l.t], t:l.t }, l.nodes, l.closed) : 0;
const whole = l => l.closed && !breaks(l).length, trimCuts = l => { l.cuts = (l.cuts || []).filter(c => (Array.isArray(c) ? c[1] : c) < l.nodes.length-1); };
const tintOn = () => tint ?? (step === 'wire' && L.loops.length > 1), lineCol = (l, i) => tintOn() ? loopColor(l, i) : l.t === 'water' ? '#f1f1ec' : '#ee7a32';
const total = (n, box) => { const w = Math.ceil(n*1.05); return [w, Math.ceil(w/box)]; };
const farCells = () => { const pk = pipeSet(); if (L.loops.some(l => l.t === 'water')) termSet().forEach(k => pk.add(k)); return coldOf(lowSet(), pk); };
function spotOf(ks){ // 가장 크게 모인 자리의 가운데 칸
  const left = new Set(ks); let best = []; while (left.size) { const q = [left.values().next().value]; left.delete(q[0]); for (let h = 0; h < q.length; h++) { const [i, j] = q[h].split(',').map(Number); for (const [a, b] of [[1,0],[-1,0],[0,1],[0,-1]]) { const k = key(i+a, j+b); if (left.delete(k)) q.push(k); } } if (q.length > best.length) best = q; }
  const v = best.map(k => k.split(',').map(Number)), mi = v.reduce((s, c) => s+c[0], 0)/v.length, mj = v.reduce((s, c) => s+c[1], 0)/v.length; v.sort((a, b) => Math.hypot(a[0]-mi, a[1]-mj)-Math.hypot(b[0]-mi, b[1]-mj)); return { x:grid.cx(v[0][0]), z:grid.cy(v[0][1]), n:best.length }; }
const needTerm = () => L.dev.water && (!L.loops.length || L.loops.some(l => l.t === 'water')) && !theTerm() && termSpot(grid, L.dev.water);
function faults(){ // 난방을 켰을 때 짚어 줄 자리. 새는 곳부터
  const F = [], lk = lowSet(), uk = upSet(), pt = c => ({ x:grid.cx(c[0]), z:grid.cy(c[1]) }), mid = { x:room.poly.reduce((s, p) => s+p[0], 0)/room.poly.length, z:room.poly.reduce((s, p) => s+p[1], 0)/room.poly.length }, d0 = L.dev.water || L.dev.elec, near = d => ({ x:d.x+d.nx*250, z:d.z+d.nz*250 }), add = (o, h, p, step, x = {}) => F.push({ x:o.x, z:o.z, h, p, step, ...x }), seen = new Map(), tk = termSet();
  L.loops.forEach((l, i) => { const w = l.t === 'water', nm = `${i+1}라인`, cs = breaks(l), n = l.nodes, m = len(l), have = real(l);
    if (cs.length) cs.forEach(([k, e, h], q) => { const o = pt(n[(k+e) >> 1]), g = h && F.find(f => f.loop === i && f.hole && Math.hypot(f.x-o.x, f.z-o.z) < 750); if (g) return void g.cut.push([k, e, h]); add(pt(n[h ? (k+e) >> 1 : k]), h ? `${nm}이 빠진 데가 있어요` : `${nm}이 끊겼어요`, w ? (q ? '여기도 끊겨서 이 뒤로는 물이 안 가요.' : '여기서 물이 새고, 이 뒤로는 따뜻해지지 않아요.') : '전기가 안 통해서 이 줄은 통째로 차가워요. 전열선은 잘라 쓰면 안 돼요.', 'wire', { loop:i, cut:[[k, e, h]], hole:h, t:l.t, leak:w && !q, at:1.2+k*P/1000 }); });
    else if (!l.closed) add(pt(n.at(-1)), `${nm} 끝이 열려 있어요`, w ? '분배기까지 안 이어져서 이 끝으로 물이 새요.' : '온도조절기까지 안 이어져서 전기가 안 통해요.', 'wire', { loop:i, t:l.t, open:true, leak:w, at:1.2+n.length*P/1000 });
    else if (!zone(grid, runSet(), devOf(l.t)).has(key(...n.at(-1)))) add(pt(n.at(-1)), `${nm} 끝이 ${w ? '분배기' : '온도조절기'}에서 멀어요`, '바로 앞까지 와야 이어 붙일 수 있어요.', 'wire', { loop:i, t:l.t });
    const off = have.find(c => !lk.has(key(...c)) || w && tk.has(key(...c))); if (off) add(pt(off), `${nm}이 하판 없는 자리를 지나가요`, '하판 홈이 없으면 줄을 잡아 줄 수 없어요.', 'low'); const jump = n.findIndex((c, k) => k && Math.abs(c[0]-n[k-1][0])+Math.abs(c[1]-n[k-1][1]) !== 1); if (jump > 0) add(pt(n[jump]), `${nm}이 홈을 건너뛰어요`, '줄은 이어진 홈으로만 지나갈 수 있어요.', 'wire', { t:l.t });
    let x = null; have.forEach(c => { const k = key(...c); if (seen.has(k)) x ||= c; seen.set(k, i); }); if (x) add(pt(x), '줄이 서로 겹쳐요', '한 홈에는 줄이 하나만 들어가요.', 'wire', { t:l.t });
    const a = n.length*P*P/1e6; if (w && (m > LIMIT.m || a > LIMIT.area+.3)) add(pt(n[Math.min(n.length-1, Math.floor((LIMIT.m-1)/(P/1000)))]), m > LIMIT.m ? `${nm}이 ${f1(m)}m예요` : `${nm}이 ${f1(a)}㎡를 덮어요`, '한 줄은 90m, 13㎡까지예요. 넘으면 끝까지 따뜻하기 어려우니 두 줄로 나누세요.', 'wire', { t:l.t });
    if (!w && whole(l)) { const r = rollFor('elec', m); if (!r) add(pt(n.at(-1)), `${nm}이 120m를 넘어요`, '맞는 롤이 없어요. 두 줄로 나누세요.', 'wire', { t:l.t }); else if (r-m > 3) add(pt(n.at(-1)), `${nm}이 ${f1(r-m)}m 남아요`, `자르면 안 되니 ${r}m에 가깝게 더 돌려 까세요.`, 'wire', { t:l.t }); } });
  F.sort((a, b) => !!b.leak-!!a.leak || (a.leak ? a.at-b.at : 0));
  if (!d0) add(mid, '분배기나 온도조절기가 없어요', '벽에 걸어야 줄을 이을 수 있어요.', 'dev'); else if (!L.loops.length) add(near(d0), '배관이나 전열선이 없어요', '줄을 깔아야 방이 따뜻해져요.', 'wire');
  F.forEach(f => { f.wrong = true; }); if (needTerm()) add(near(L.dev.water), '분배기 앞에 터미널 하판이 없어요', '관이 모이는 자리라 맨 먼저 놓는 판이에요.', 'low', { wrong:true });
  const E = grid.cells.map(c => key(c[0], c[1])).filter(k => !lk.has(k)); if (E.length) add(spotOf(E), `하판이 ${E.length}칸 비었어요`, '받쳐 줄 판이 없어서 바닥이 꺼질 수 있어요.', 'low');
  if (L.loops.length && L.loops.every(whole)) { const f = farCells(); if (f.length) add(spotOf(f), `${f.length}칸은 따뜻해지지 않아요`, '줄이 가까이 안 지나가요. 줄을 이쪽까지 돌려 주세요.', 'wire', { t:L.loops[0].t }); }
  if (L.up.length) { const e = [...lk].filter(k => !uk.has(k)); if (e.length) add(spotOf(e), `상판이 ${e.length}칸 비었어요`, '상판이 없으면 줄이 눌리고 바닥이 울퉁불퉁해요.', 'up'); }
  return F; }
// ── 방 도면 치수 ──
let ruler = true; const c1 = v => (Math.round(v)/10).toLocaleString('ko-KR');
function sizeOf(r){ const x = r.poly.map(p => p[0]), y = r.poly.map(p => p[1]), a = polyArea(r.poly)/1e6; return { w:Math.max(...x)-Math.min(...x), h:Math.max(...y)-Math.min(...y), x0:Math.min(...x), y0:Math.min(...y), a, py:a/3.3058 }; }
function opensOf(r){ // 벽에 난 문과 창: [벽 번호, 시작(mm), 끝(mm), 종류]
  return r.poly.flatMap((a, e) => { const b = r.poly[(e+1) % r.poly.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]), u = [(b[0]-a[0])/l, (b[1]-a[1])/l], out = r.open ? r.open.filter(o => o.e === e).map(o => [e, o.t*l-o.w/2, o.t*l+o.w/2, o.k]) : [];
    if (r.src === 'house') for (const o of house.openings) { const k = Math.abs(u[0]) > .5 ? 0 : 1; if (a[1-k] < o[1-k]-60 || a[1-k] > o[3-k]+60) continue; const q = [(o[k]-a[k])*u[k], (o[k+2]-a[k])*u[k]].sort((m, n) => m-n), s = Math.max(0, q[0]), t = Math.min(l, q[1]); if (t-s > 300 && Math.abs(o[k+2]-o[k]) > Math.abs(o[3-k]-o[1-k])) out.push([e, s, t, 'door']); } return out; }); }
function planSvg(r){
  const s = sizeOf(r), m = Math.max(s.w, s.h), F = m*.062, W = m*.022, pad = F*1.9, p = r.poly, box = [s.x0-pad, s.y0-pad, s.w+2*pad, s.h+2*pad].map(Math.round), c = mid(p);
  const at = (e, d) => { const a = p[e], b = p[(e+1) % p.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]), u = [(b[0]-a[0])/l, (b[1]-a[1])/l]; let n = [-u[1], u[0]]; if (!inPoly(p, (a[0]+b[0])/2+n[0]*30, (a[1]+b[1])/2+n[1]*30)) n = [-n[0], -n[1]]; return { q:[a[0]+u[0]*d, a[1]+u[1]*d], n, l, u }; };
  const txt = (e, d, off, t, f, cl = '') => { const { q, n, u } = at(e, d), x = q[0]+n[0]*off, y = q[1]+n[1]*off; let g = Math.atan2(u[1], u[0])*180/Math.PI; if (g > 90.1) g -= 180; if (g <= -90) g += 180; if (Math.abs(Math.abs(g)-90) < 1) g = -90; return `<text class="${cl}" font-size="${Math.round(f)}" transform="translate(${Math.round(x)} ${Math.round(y)}) rotate(${g.toFixed(1)})">${t}</text>`; };
  return `<svg class="plan" viewBox="${box.join(' ')}" role="img" aria-label="${esc(r.name)} 도면, 가로 ${c1(s.w)}cm 세로 ${c1(s.h)}cm"><polygon points="${p.map(q => q.map(Math.round).join()).join(' ')}" stroke-width="${Math.round(W)}"/>${opensOf(r).map(([e, a, b, k]) => { const A = at(e, a).q, B = at(e, b).q; return `<line class="op ${k}" x1="${Math.round(A[0])}" y1="${Math.round(A[1])}" x2="${Math.round(B[0])}" y2="${Math.round(B[1])}" stroke-width="${Math.round(W*1.15)}"/>`+txt(e, (a+b)/2, F*.75, `${k === 'win' ? '창' : '문'} ${c1(b-a)}`, Math.min(F*.68, at(e, 0).l/4.6), 'sub'); }).join('')}${p.map((a, e) => { const { l } = at(e, 0), t = c1(l); if (l < 50) return ''; const { q, n } = at(e, l/2), tight = [.5, 1, 1.5, 2].some(k => inPoly(p, q[0]-n[0]*F*k, q[1]-n[1]*F*k)); return txt(e, l/2, tight ? F*.85 : -F*.95, t, Math.min(F, Math.max(F*.6, l/(t.length*.62)))); }).join('')}<text class="sub" x="${Math.round(c[0])}" y="${Math.round(c[1])}" font-size="${Math.round(F*1.05)}">${f1(s.a)}㎡</text></svg>`; }
const sizeList = r => { const s = sizeOf(r); return `<dl class="dl">${[['가로', c1(s.w)+'cm'], ['세로', c1(s.h)+'cm'], ['넓이', f1(s.a)+'㎡'], ['평수', f1(s.py)+'평']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`; };
function openPlan(){ $('plT').textContent = `${room.name} 도면`; $('plB').innerHTML = `<div class="c">${planSvg(room)}</div>${sizeList(room)}<p class="fine">그림 속 숫자는 센치예요.${opensOf(room).some(o => o[3] === 'door') ? ' 문은 벽이 끊긴 자리예요.' : ''}</p>`; $('plD').showModal(); $('plD').scrollTop = 0; }
$('plX').onclick = () => $('plD').close(); $('side').addEventListener('click', e => { if (e.target.closest('.plan')) openPlan(); });
// ── 예상 견적: 개당 가격을 적으면 지금 방의 개수와 곱한다. 가격은 이 기기에만 저장된다 ──
const PKEY = 'sro-price'; let price = { v:{}, u:{} }, est = []; try { const q = JSON.parse(localStorage.getItem(PKEY)); if (q?.v && q?.u) price = q; } catch (e) {}
const keepPrice = () => { try { localStorage.setItem(PKEY, JSON.stringify(price)); } catch (e) {} }, won = n => Math.round(n).toLocaleString('ko-KR'), qn = q => (Math.round(q*10)/10).toLocaleString('ko-KR');
function estRows({ ln, lb, un, ub, lo, u, cp, tn, tu }){ // k 이름표, n 이름, U 고를 수 있는 단위 [이름, 개수]
  const R = [{ k:'low', n:'차콜 하판', U:[['박스', lo ? lb : 0], ['장', lo ? ln : 0]] }, { k:'up', n:'차콜 상판', U:[['박스', u ? ub : 0], ['장', u ? un : 0]] }, { k:'ins', n:'단열 시트', U:[['m', cp.used/1000], ['롤', cp.rolls.length]] }];
  for (const t of ['water','elec']) { const ls = L.loops.filter(l => l.t === t); if (!ls.length) continue; const by = new Map(); let m = 0, no = 0; ls.forEach(l => { const v = len(l), r = rollFor(t, v); m += r || v; if (r) by.set(r, (by.get(r) || 0)+1); else no++; });
    const U = [['m', m], ['롤', 0]]; if (price.u[t] === '롤') [...by].sort((a, b) => a[0]-b[0]).forEach(([r, c], i) => R.push({ k:t+r, g:t, n:`${NAME[t]} ${r}m 롤`, U:[['롤', c], ['m', 0]] })); if (price.u[t] !== '롤' || !by.size) R.push({ k:t, g:t, n:NAME[t], U, one:!by.size, d:no ? '맞는 롤이 없는 줄은 깔린 길이로 셌어요' : '롤째 사는 길이로 셌어요' }); }
  const T = new Set(L.loops.map(l => l.t)), dv = t => L.dev[t] && (!T.size || T.has(t)); if (tn) R.push({ k:'tlow', n:'터미널 하판', U:[['장', tn]] }); if (tu) R.push({ k:'tup', n:'터미널 상판', U:[['장', tu]] });
  if (dv('water')) R.push({ k:'dwater', n:'분배기', U:[['개', 1]] }); if (dv('elec')) R.push({ k:'delec', n:'온도조절기', U:[['개', 1]] }); if (L.dev.boiler) R.push({ k:'boiler', n:'에스로 보일러', U:[['대', 1]] });
  R.push({ k:'etc', n:'시공비와 그 밖의 비용', U:[['', 1]] });
  return R.map(r => { const g = r.g || r.k, w = r.one || r.k !== g ? r.U[0] : r.U.find(q => q[0] === price.u[g]) || r.U[0], id = r.k+':'+w[0], q = Math.round(w[1]*10)/10; return { ...r, g, un:w[0], q, id, alt:r.one ? null : r.U.find(o => o[0] !== w[0])?.[0] }; }); }
const estSum = r => price.v[r.id] == null ? null : r.q*price.v[r.id], estAll = () => { const v = est.map(estSum), miss = est.filter((r, i) => v[i] == null && r.q && r.k !== 'etc').length, some = v.some(x => x != null); return { t:v.reduce((a, b) => a+(b || 0), 0), miss, some }; };
const estNote = a => !a.some ? '빈칸에 가격을 적으면 바로 계산돼요.' : `${a.miss ? `아직 ${a.miss}가지는 빈칸이라 빼고 더했어요. ` : ''}적은 가격을 그대로 더한 값이에요.`;
const estHtml = () => { const a = estAll(); return `<div class="est">${est.map(r => { const v = estSum(r); return `<div class="er"><b>${r.n}</b><output data-eo="${r.id}">${v == null ? '' : won(v)+'원'}</output><div class="eq"><span>${r.k === 'etc' ? '모두 합쳐' : `${qn(r.q)}${r.un} ×`}</span><label><input data-pr="${r.id}" inputmode="numeric" autocomplete="off" placeholder="${r.k === 'etc' ? '금액' : `1${r.un} 가격`}" aria-label="${r.n} ${r.k === 'etc' ? '금액' : `1${r.un} 가격`}" value="${price.v[r.id] == null ? '' : won(price.v[r.id])}"><i>원</i></label>${r.alt ? `<button data-pu="${r.g}" data-to="${r.alt}" aria-label="${r.n} 가격을 1${r.alt} 값으로 적기">${r.alt}당</button>` : ''}</div>${r.d ? `<small>${r.d}</small>` : ''}</div>`; }).join('')}<div class="et"><span>예상 합계</span><strong id="estT">${won(a.t)}<small>원</small></strong></div><p id="estN">${estNote(a)}</p></div>`; };
$('side').addEventListener('input', e => { const i = e.target.closest('[data-pr]'); if (!i) return; const right = i.value.slice(i.selectionStart).replace(/\D/g, '').length, d = i.value.replace(/\D/g, '').slice(0, 9), id = i.dataset.pr; if (d) price.v[id] = +d; else delete price.v[id]; keepPrice(); i.value = d ? won(+d) : ''; let p = i.value.length, c = 0; while (p > 0 && c < right) if (/\d/.test(i.value[--p])) c++; i.setSelectionRange(p, p);
  const r = est.find(q => q.id === id), v = estSum(r), a = estAll(); $('side').querySelector(`[data-eo="${id}"]`).textContent = v == null ? '' : won(v)+'원'; $('estT').innerHTML = `${won(a.t)}<small>원</small>`; $('estN').textContent = estNote(a); $('estS').textContent = a.some ? won(a.t)+'원' : '가격을 적어 보세요'; });
$('side').addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.matches('[data-pr]')) return; const A = [...$('side').querySelectorAll('[data-pr]')], n = A[A.indexOf(e.target)+1]; n ? n.focus() : e.target.blur(); });
$('side').addEventListener('click', e => { const b = e.target.closest('[data-pu]'); if (!b) return; price.u[b.dataset.pu] = b.dataset.to; keepPrice(); side(); const k = $('side').querySelector(`[data-pu="${b.dataset.pu}"]`); k?.parentNode.querySelector('input').focus(); });
const folds = new Set(['est']); $('side').addEventListener('toggle', e => { const k = e.target.dataset?.f; if (k && e.target.isConnected) folds[e.target.open ? 'add' : 'delete'](k); }, true);
function side(){
  const lo = sheets(L.low, 'low'), u = sheets(L.up, 'up'), rows = [], lk = lowSet(), uk = upSet(), pk = pipeSet(), bond = new Set(L.bond);
  const [ln, lb] = total(lo.n, 9), [un, ub] = total(u.n, 36), ga = grid.gaps.reduce((s, g) => s+g.area, 0)/1e6, gd = grid.gaps.filter(g => bond.has(g.k)).reduce((s, g) => s+g.area, 0)/1e6;
  const tn = L.low.filter(p => p[4]).length, tu = L.up.filter(p => p[4]).length, fi = Math.min(1, insArea()/(grid.area/1e6)), card = (t, n, u, d, p) => `<div class="c"><div class="m">${t}</div><div class="n">${n}<small>${u}</small></div><div class="d">${d}</div><div class="bar"><i style="width:${Math.round(p*100)}%"></i></div></div>`;
  const cp = planOf([room]), cards = card('차콜 하판', lo.n ? lb : 0, '박스', lo.n ? `${lo.n}장 깔림${lo.cut ? `, 자른 조각 ${lo.cut}개` : ''}. 여유 5% 더해 ${ln}장` : '1박스 9장', lk.size/grid.cells.length)+card('차콜 상판', u.n ? ub : 0, '박스', u.n ? `${u.n}장 깔림${u.cut ? `, 자른 조각 ${u.cut}개` : ''}. 여유 5% 더해 ${un}장` : '1박스 36장', lk.size ? uk.size/lk.size : 0)+'<!--cut-->'+card('단열 시트', f1(cp.used/1000), 'm', `${fi > .99 ? '다 깔았어요' : fi ? `${f1(insArea())}㎡ 깔림` : '롤에서 자를 길이'}`, fi)+(L.bond.length ? card('본드 자리', f1(ga), '㎡', '벽 쪽 틈', ga ? gd/ga : 1) : '')+(L.dev.boiler ? card('에스로 보일러', 1, '대', `SRO-N23, 2.5kW. 한 대에 ${BOIL}㎡까지예요`, 1) : '')+(tn || L.dev.water ? card('터미널 하판', tn, '장', '분배기 앞에 먼저 놓는 판', Math.min(1, tn))+card('터미널 상판', tu, '장', `${tn*2}장 덮어요`, tn ? tu/tn/2 : 0) : '');
  L.loops.forEach((l, i) => { const m = len(l), r = rollFor(l.t, m); rows.push(`<div class="li"${L.loops.length > 1 ? ` data-line="${i}"${solo === i ? ' data-on="1"' : ''}` : ''}><i class="dot" style="background:${lineCol(l, i)}"></i><b>${i+1}라인 ${NAME[l.t]}</b><em>${f1(m)}m</em><span class="d">${breaks(l).length ? '중간이 끊겼어요' : l.closed ? (r ? `${r}m 롤 1개, ${f1(r-m)}m 남음${l.t === 'elec' ? `, ${(r*WATT).toLocaleString('ko-KR')}W` : ''}` : '맞는 롤이 없어요') : '아직 연결 안 됨'}</span></div>`); });
  const bad = [], good = [], emp = grid.cells.length-lk.size;
  if (!L.low.length) bad.push('하판을 아직 안 깔았어요.'); else if (emp) bad.push(`하판이 빈 칸이 ${emp}칸 있어요.`); else good.push('하판을 넣을 수 있는 자리에 다 깔았어요.');
  if (needTerm()) bad.push('분배기 앞에 터미널 하판이 없어요.'); else if (theTerm()) good.push('분배기 앞에 터미널 하판을 놓았어요.');
  if (!L.dev.water && !L.dev.elec) bad.push('분배기나 온도조절기를 벽에 걸어 주세요.');
  if (L.low.length && !L.loops.length) bad.push('배관이나 전열선이 없어요.');
  L.loops.forEach((l, i) => { const m = len(l), a = l.nodes.length*P*P/1e6; if (!l.closed) bad.push(`${i+1}라인 끝을 ${HEAD[l.t]}에 연결해 주세요.`); if (breaks(l).length) bad.push(`${i+1}라인 중간이 끊겼어요.`);
    if (l.t === 'water') { if (m > LIMIT.m) bad.push(`${i+1}라인이 ${f1(m)}m예요. 90m를 넘으면 두 줄로 나눠요.`); if (a > LIMIT.area+.3) bad.push(`${i+1}라인이 ${f1(a)}㎡를 덮어요. 한 줄은 13㎡까지예요.`); }
    else if (l.closed) { const r = rollFor('elec', m); if (!r) bad.push(`${i+1}라인이 120m를 넘어요. 두 줄로 나눠요.`); else if (r-m > 3) bad.push(`${i+1}라인이 ${f1(r-m)}m 남아요. 자르면 안 되니 ${r}m에 가깝게 더 돌려요.`); } });
  if (L.loops.length && L.loops.every(whole)) { const far = farCells().length; far ? bad.push(`줄이 가까이 지나지 않아 식을 자리가 ${far}칸 있어요.`) : good.push('줄이 방 전체를 고르게 지나가요.'); }
  if (L.up.length) { const e = lk.size-uk.size; if (e) bad.push(`상판이 빈 칸이 ${e}칸 있어요.`); else good.push('상판을 다 덮었어요.'); const ls = seamsOf(L.low), us = seamsOf(L.up); let h = 0; us.forEach(x => ls.has(x) && h++); if (us.size && h/us.size > .2) bad.push('상판 이음매가 하판 이음매와 많이 겹쳐요. 한 칸 엇갈리게 놓으면 더 튼튼해요.'); }
  if (L.dev.boiler && grid.area/1e6 > BOIL) bad.push(`이 방은 ${f1(grid.area/1e6)}㎡예요. 에스로 보일러 한 대는 ${BOIL}㎡까지라 ${Math.ceil(grid.area/1e6/BOIL)}대가 필요해요.`);
  const F = { ins:fi, dev:+!!(L.dev.water || L.dev.elec), low:lk.size/grid.cells.length, wire:L.loops.length ? L.loops.filter(whole).length/L.loops.length : 0, up:lk.size ? uk.size/lk.size : 0 }, V = Object.values(F), all = V.reduce((a, v) => a+v, 0)/V.length, pc = all > .999 ? 100 : Math.min(99, Math.round(all*100)); F.run = +on;
  const fold = (k, t, v, x) => `<details class="c fold" data-f="${k}"${folds.has(k) ? ' open' : ''}><summary><b>${t}</b><span>${v}</span>${CHEV}</summary>${x}</details>`, cs = cards.split('<!--cut-->');
  est = playing() ? [] : estRows({ ln, lb, un, ub, lo:lo.n, u:u.n, cp, tn, tu }); const ea = estAll(), ae = document.activeElement, foc = ae?.dataset?.pr, car = foc && ae.selectionStart;
  const top = $('side').scrollTop; $('side').innerHTML = `${step === 'room' ? `<div class="c"><h2>${esc(room.name)} 도면</h2>${planSvg(room)}${sizeList(room)}</div>` : ''}<div class="c hero"><div class="big">${ring(all, 4.5)}<div><b>${pc}<small>%</small></b><span>시공 진행</span></div></div><p>${esc(bad[0] || (!L.up.length ? '이제 상판을 덮으면 돼요.' : fi < .99 ? '단열 시트가 덜 깔렸어요.' : '다 깔았어요. 시운전해 보세요.'))}</p></div><div class="two">${cs[0]}</div>${est.length ? fold('est', '예상 견적', `<span id="estS">${ea.some ? won(ea.t)+'원' : '가격을 적어 보세요'}</span>`, estHtml()) : ''}${fold('mat', '다른 자재', ['단열 시트', L.dev.boiler ? '보일러' : '', tn || L.dev.water ? '터미널' : ''].filter(Boolean).join(', '), `<div class="two">${cs[1]}</div>`)}${step === 'ins' || L.ins.length ? fold('left', '시트 남는 부분', cp.keep.length ? `${cp.keep.length}장` : '없음', `<p class="txt">${cp.keep.length ? `${cp.keep.slice(0, 3).map(o => `${cm(Math.min(o.w, o.l))}×${cm(Math.max(o.w, o.l))}cm`).join(', ')}${cp.keep.length > 3 ? ` 등 ${cp.keep.length}장` : ''}이 남아요.` : '다시 쓸 만한 조각은 안 남아요.'} ${cp.waste < 5e4 ? '버릴 것도 거의 없어요.' : `버리는 양은 ${f1(cp.waste/1e6)}㎡예요.`}</p><button class="go" id="cutB">자르는 법 보기</button>`) : ''}${rows.length ? fold('wire', '배선', `${rows.length}라인, ${f1(L.loops.reduce((q, l) => q+len(l), 0))}m`, rows.join('')) : ''}${fold('chk', '확인할 것', bad.length ? `<em class="warn">${bad.length}가지</em>` : '모두 좋아요', `<ul id="chk">${bad.map(x => `<li>${esc(x)}</li>`).join('')}${good.map(x => `<li class="ok">${esc(x)}</li>`).join('')}</ul>`)}${fold('see', '제품 자세히 보기', `${Object.keys(INFO).length}가지`, Object.entries(INFO).map(([k, v]) => `<button class="see" data-see="${k}"><img alt="" src="${pics[k] || ''}"><span>${v[0]}</span>${ico('go')}</button>`).join(''))}${fold('src', '계산 기준', '에스로 홈페이지', `<p class="note">하판과 상판, 터미널 크기와 박스 수, 한 줄 한도는 에스로난방 홈페이지 기준이에요. 처음 걸려 있는 분배기와 조절기 자리는 예시라 현장에 맞게 옮기면 돼요. 전열선 길이와 발열량, 지그재그로 까는 방식은 홈페이지의 전열온돌 구성표와 예시도를 따랐어요.</p>`)}`; $('side').scrollTop = top; if (foc) { const i = $('side').querySelector(`[data-pr="${foc}"]`); if (i) { i.focus({ preventScroll:true }); i.setSelectionRange(car, car); } }
  $('sheetBtn').innerHTML = ring(all, 7)+`<span>${pc}%</span>`; $('rN').textContent = room.name; $('rS').textContent = playing() ? `연습 ${clock(room.game.s)}` : `${f1(grid.area/1e6)}㎡, 시공 ${pc}%`; $('recB').hidden = playing(); $('quitB').hidden = !playing();
  $('steps').innerHTML = '<h1>에스로 현장 시뮬레이션</h1>'+STEPS.map(([k, t]) => `<button data-s="${k}" aria-label="${t}" ${k === step ? 'aria-current="step"' : ''}><span class="ti">${k === 'room' ? '' : ring(F[k], 6)}${ico(k)}</span><span class="l">${t}</span><span class="sh">${SHORT[k]}</span></button>`).join('')+`<button id="newBtn"><span class="ti">${ico('plus')}</span><span class="l">새 도면</span></button>`;
  $('undo').disabled = !hist.length; $('redo').disabled = !futr.length;
}
const insArea = () => L.ins.reduce((s, n) => { const p = stage.stripPoly(n); return s+(p.length > 2 ? polyArea(p) : 0); }, 0)/1e6;

// ── 도구 줄 ──
const B = (id, t, o = {}) => `<button class="${o.go ? 'go' : 't'}" data-t="${id}" ${o.on != null ? `aria-pressed="${!!o.on}"` : o.p != null ? `aria-pressed="${!!o.p && !hand}"` : ''} ${o.off ? 'disabled' : ''}>${ico(id === 'all' ? 'all' : id === 'none' ? 'erase' : id)}${t}</button>`;
// 자주 쓰는 것만 밖에 두고 나머지는 눌러야 나온다
let menu = null; const STAY = new Set(['rot','nums','tint','dims','seelow','spread','fin','half']), numsOn = () => step === 'wire' && (nums ?? !!(L.loops[open] && !L.loops[open].closed)), CHEV = '<svg class="i cv" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const Mn = (id, t, on) => `<button class="t mn" data-m="${id}"${id === 'more' ? ' aria-label="더보기"' : ''} aria-haspopup="true" aria-expanded="${menu === id}"${on != null ? ` aria-pressed="${!!on}"` : ''}>${id === 'more' ? `<span>${t}</span>` : t}${CHEV}</button>`;
function closeMenu(){ if (menu) { menu = null; tools(); } }
function tools(){
  let h = ''; const sep = '<span class="sep"></span>', pop = {}, act = (id, t) => tool === id && !hand ? B(id, t, { p:1 }) : '', box = (t, x) => x ? `<section>${t ? `<h3>${t}</h3>` : ''}<div>${x}</div></section>` : '';
  const items = (list, k) => list.map((p, i) => [p, i]).sort((a, b) => !!b[0][4]-!!a[0][4]).map(([p, i]) => `<button class="t item" data-size="${i}" aria-pressed="${!hand && tool === 'put' && size[k] === i}"><img alt="" src="${thumbs[k+i] || ''}"${rot ? ' class="turned"' : ''}><b>${p[2].split(' ')[0] === '길게' ? '길게 반' : p[2].replace(/ \d.*/, '')}</b><small>${rot ? p[2].match(/\d+×\d+/)[0].split('×').reverse().join('×') : p[2].match(/\d+×\d+/)[0]}cm</small></button>`).join('');
  if (step === 'room') { const mk = room.src !== 'house'; h = B('pick', '다른 방 고르기', { go:1 })+B('plan', '도면 크게 보기')+(mk ? act('door', '문 내기')+act('win', '창 내기') : '')+Mn('more', '더보기'); pop.more = box('보기', B('dims', '치수 보기', { on:ruler })+B('site', '현장에 서 보기'))+(mk ? box('벽', B('door', '문 내기', { p:tool === 'door' })+B('win', '창 내기', { p:tool === 'win' })) : ''); }
  if (step === 'ins') { h = B('all', '전부 깔기', { go:1 })+B('put', '한 폭씩 깔기', { p:tool === 'put' })+B('erase', '걷기', { p:tool === 'erase' })+Mn('more', '더보기'); pop.more = box('', B('cuts', '자르는 법 보기')+B('turnins', '방향 돌리기')); }
  if (step === 'dev') { h = ['water','boiler','elec'].map(t => `<button class="t item" data-t="hang${t}" aria-pressed="${!hand && tool === 'dev' && wt === t}"><img alt="" src="${thumbs['dev'+t] || ''}"><b>${HEAD[t]}</b><small>${L.dev[t] ? '걸려 있음' : '아직 없음'}</small></button>`).join('')+Mn('more', '더보기'); pop.more = box(HEAD[wt], B('seedev', '앞에 서서 보기', { off:!L.dev[wt] })+B('offdev', HEAD[wt]+' 떼기', { off:!L.dev[wt] })); }
  if (step === 'low' || step === 'up') { const q = kinds()[size[step]], nm = q[2].split(' ')[0] === '길게' ? '길게 반' : q[2].replace(/ \d.*/, ''); h = Mn('size', `<img alt="" src="${thumbs[step+size[step]] || ''}">${nm}`, !hand && tool === 'put')+B('all', '나머지 채우기', { go:1 })+B('sel', '마우스', { p:tool === 'sel' })+(held ? B('rot', '돌리기') : '')+B('cut', '자르기', { p:tool === 'cut' })+act('move', '옮기기')+act('erase', '빼기')+act('bond', '본드 쏘기')+Mn('more', '더보기');
    pop.size = box('놓을 판 고르기', items(kinds(), step))+box('', B('rot', '놓을 방향 돌리기')); pop.more = box('', B('move', '옮기기', { p:tool === 'move' })+B('erase', '빼기', { p:tool === 'erase' }))+(step === 'up' ? box('본드', B('bond', '본드 쏘기', { p:tool === 'bond' })+B('bondall', '본드 전부')+B('bondoff', '본드 제거', { off:!L.bond.length })) : ''); }
  const lines = lineBtns(), si = soloIn(), lineM = lines ? Mn('line', si == null ? '라인 보기' : `${tintOn() ? `<i class="dot" style="background:${lineCol(L.loops[si], si)}"></i>` : ''}${si+1}라인만`, si != null) : ''; if (lines) pop.line = box('어느 라인을 볼까요', lines);
  if (step === 'wire') { const l = L.loops[open]; h = (l && !l.closed ? B('close', HEAD[wt]+'에 연결', { go:1, off:!canClose() })+B('step', '한 번 뒤로')+sep : '')+recSeg()+Mn('kind', NAME[wt])+B('put', '줄 짜기', { p:tool === 'put' })+act('erase', '줄 걷기')+act('snip', '줄 끊기')+act('dev', HEAD[wt]+(L.dev[wt] ? ' 옮기기' : ' 놓기'))+lineM+Mn('more', '더보기');
    pop.kind = box('무엇을 깔까요', B('water', '온수 배관', { p:wt === 'water' })+B('elec', '전열선', { p:wt === 'elec' }));
    pop.more = (playing() ? '' : box('모양 제안', (wt === 'elec' ? B('zigzag', '지그재그')+B('spiral', '뺑뺑이') : B('spiral', '뺑뺑이')+B('zigzag', '지그재그'))+B('half', '방 절반만', { on:half })))+box('보기', B('nums', '칸 수 숫자', { on:numsOn() })+B('tint', '줄마다 색', { on:tintOn() })+(L.loops.length ? B('seelow', '하판 보기', { on:seeLow }) : ''))+box('고치기', B('erase', '줄 걷기', { p:tool === 'erase' })+(playing() ? '' : B('snip', '줄 끊기', { p:tool === 'snip' }))+B('dev', HEAD[wt]+(L.dev[wt] ? ' 옮기기' : ' 놓기'), { p:tool === 'dev' })); }
  if (step === 'run') { h = B('fire', on ? '난방 끄기' : '난방 켜기', { go:1 })+recSeg()+lineM+(on && flts.length ? B('tour', `고칠 곳 ${flts.length}곳`) : '')+Mn('more', '더보기'); pop.more = box('보기', B('spread', '층 벌려 보기', { on:spread })+B('fin', '마감재 덮기', { on:L.fin }))+(byRec() && !playing() ? box('추천', B('why', '추천 설명')+B('other', `${NAME[OTHER[recR.t]]}으로 다시 깔기`)) : ''); }
  if (menu && !pop[menu]) menu = null; $('pop').hidden = !menu; $('pop').innerHTML = menu ? pop[menu] : '';
  $('tools').innerHTML = h+B('none', '모두 빼기', { off:!filled() });
  document.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === cam)); $('pad').hidden = cam !== 'site';
}
let tipT = 0; const TL = i => !!LOWS[i][4], TU = i => !!UPS[i][4], show = t => { const e = $('tip'); e.textContent = t; e.className = ''; };
const say = (t, bad) => { show(t); if (bad) $('tip').className = 'bad'; clearTimeout(tipT); tipT = setTimeout(() => { tipT = 0; guide(); }, bad ? 2600 : 4200); }, hush = () => { clearTimeout(tipT); tipT = 0; };
function guide(){
  if (tipT) return;
  const l = L.loops[open]; let t = '';
  if (hand) t = cam === 'site' ? '끌어서 둘러보고, 바닥을 누르면 그리로 걸어가요.' : step === 'room' ? (q => `가로 ${c1(q.w)}cm, 세로 ${c1(q.h)}cm, 넓이 ${f1(q.a)}㎡예요.`)(sizeOf(room)) : step === 'run' ? '끌어서 돌리고, 두 손가락이나 휠로 키워요.' : '끌어도 돌아가요. 다시 깔려면 아래 도구를 누르세요.';
  else if (step === 'room') t = tool === 'door' || tool === 'win' ? '문이나 창을 낼 벽을 누르세요. 다시 누르면 없어져요.' : `${room.name} 현장이에요. 순서대로 깔아 보세요.`;
  else if (step === 'ins') t = `바닥을 눌러 ${cm(roll().w)}cm 폭 시트를 깔아요.${L.low.length ? ' 하판은 잠깐 숨겼어요.' : ''}`;
  else if (step === 'dev') t = `${HEAD[wt]}를 ${L.dev[wt] ? '옮길' : '걸'} 벽을 누르세요.`;
  else if (tool === 'cut') t = '자를 판에 대면 칼이 지나갈 선이 보여요.'; else if (tool === 'sel') t = held ? '놓을 자리를 누르세요.' : picked() ? '끌어서 옮기거나, 판 위의 단추를 누르세요.' : `${step === 'up' ? '상판' : '하판'}을 하나 눌러 잡으세요.`; else if (tool === 'turn') t = `돌릴 ${step === 'up' ? '상판' : '하판'}을 누르세요. 누를 때마다 돌아가요.`; else if (tool === 'move') t = held ? '놓을 자리를 누르세요.' : step === 'low' && L.loops.length ? '옮길 판을 누르거나 끌어 옮기세요. 위의 줄은 저절로 빠져요.' : '옮길 판을 누르거나 끌어 옮기세요.';
  else if (tool === 'bond') t = '벽 쪽 분홍 틈을 문지르면 본드가 채워져요.'; else if (tool === 'erase') t = step === 'wire' ? '걷을 줄을 누르세요.' : '뺄 판을 누르세요.'; else if (tool === 'snip') t = '끊을 자리를 누르세요. 끊긴 데를 누르면 다시 이어져요.';
  else if (step === 'low' && TL(size.low)) t = '분배기 앞에 대면 자리에 딱 맞춰져요.'; else if (step === 'up' && TU(size.up)) t = '터미널 하판 위에 두 장을 덮으세요.';
  else if (step === 'low') t = L.dev.water && !theTerm() ? '분배기 앞에 터미널 하판부터 놓으세요.' : '바닥을 누르면 한 장, 끌면 이어서 깔려요.'; else if (step === 'up') t = '하판과 한 칸 엇갈리게 놓으면 이음매가 덮여요.';
  else if (step === 'wire') t = tool === 'dev' || !L.dev[wt] ? `${HEAD[wt]}를 걸 벽을 누르세요.` : l && !l.closed ? (canClose() ? `${HEAD[wt]} 앞이에요. 연결을 누르면 한 줄이 끝나요.` : '홈을 따라 끌거나, 갈 자리를 누르세요.') : L.loops.length && L.loops.every(q => q.closed) ? '줄이 연결됐어요. 분홍 동그라미에서 한 줄 더 시작해도 돼요.' : '분홍 동그라미에서 줄을 시작하세요.';
  else t = on ? '배관에서 온기가 퍼지는 모습이에요. 실제 온도 계산은 아니에요.' : '난방을 켜서 고르게 따뜻해지는지 보세요.';
  show(t);
}
let solo = -1; const soloIn = () => (step === 'wire' || step === 'run') && L.loops.length > 1 && solo >= 0 && solo < L.loops.length ? solo : null;
const filled = () => { const all = [L.ins, L.low, L.loops, L.up, L.bond].some(a => a.length); return { ins:L.ins.length, dev:Object.values(L.dev).some(Boolean), low:L.low.length, wire:L.loops.length, up:L.up.length+L.bond.length }[step] ?? all; };
function takeAll(){ // 지금 단계의 것을 모두 뺀다. 그 위에 얹혀 있던 것도 같이 빠진다
  if (!filled()) return; mark(); stopRun(); const had = { low:L.low.length, up:L.up.length, wire:L.loops.length, bond:L.bond.length }, also = [], off = k => { if (k === 'low' && had.low) also.push('하판'); if (k === 'wire' && had.wire) also.push('배선'); if (k === 'up' && had.up) also.push('상판'); if (k === 'bond' && had.bond) also.push('본드'); if (k === 'wire') L.loops = []; else L[k] = []; };
  let t = ''; if (step === 'ins') { L.ins = []; ['low', 'wire', 'up', 'bond'].forEach(off); t = '단열 시트를'; } else if (step === 'up') { L.up = []; L.bond = []; t = '상판을'; }
  else if (step === 'wire') { L.loops = []; off('up'); t = '배선을'; } else if (step === 'low') { L.low = []; off('wire'); off('up'); off('bond'); t = '하판을'; }
  else if (step === 'dev') { L.dev = Object.fromEntries(Object.keys(L.dev).map(k => [k, null])); off('wire'); if (had.wire) off('up'); t = '분배기와 조절기를'; } else { const dv = L.dev; room.L = L = blank(); L.dev = dv; }
  L.rec = (L.rec || []).filter(k => ({ low:L.low, wire:L.loops, up:L.up })[k].length); open = solo = -1; free(); if (step === 'wire' || step === 'dev') tool = L.dev[wt] ? 'put' : 'dev'; if (step === 'dev') tool = 'dev'; refresh(); say(t ? `${t} 모두 뺐어요.${also.length ? ` 위에 있던 ${also.join(', ')}도 같이 뺐어요.` : ''} 되돌리기로 살릴 수 있어요.` : '깔아 둔 것을 모두 뺐어요. 벽에 건 것은 남겼어요. 되돌리기로 살릴 수 있어요.'); }
// 라인 번호는 기기를 마주 보고 왼쪽 끝부터 1, 2, 3
function orderLines(){ if (L.loops.length < 2) return; const a = L.loops[open], b = L.loops[solo], v = new Map(L.loops.map(l => [l, L.dev[l.t] ? sidePos(grid, devOf(l.t), l.nodes) : 0])); L.loops.sort((p, q) => (p.t === q.t ? 0 : p.t === 'water' ? -1 : 1) || !!q.closed-!!p.closed || v.get(p)-v.get(q)); open = L.loops.indexOf(a); solo = L.loops.indexOf(b); }
const needN = t => { const n = runSet().size*P, k = t === 'water' ? Math.max(n/1000/LIMIT.m-.08, n*P/1e6/LIMIT.area-.03) : n/1000/120-.05; return Math.max(1, Math.ceil(k)); };
const recSeg = () => { const t = step === 'run' ? L.loops[0]?.t : wt; if (playing() || !t || !L.dev[t] || !L.low.length) return ''; const n = L.loops.filter(l => l.t === t && l.closed).length, A = [[1, '1라인'], [2, '2라인'], ...(needN(t) > 2 ? [[0, '알맞게']] : [])]; return `<div class="seg" role="group" aria-label="추천 라인 수"><span class="cap">추천</span>${A.map(([k, x]) => `<button data-n="${k}" aria-pressed="${k ? n === k : n > 2}">${x}</button>`).join('')}</div>`; };
function pickN(n){ // 추천을 1라인짜리, 2라인짜리로 바로 바꾼다. 하판과 상판은 그대로 둔다
  const fired = on, t = step === 'run' ? L.loops[0].t : wt; wt = t; if (on) stopRun(); hush(); solo = -1; propose(t === 'water' ? 'spiral' : 'zigzag', n); if (fired) fire(); }
const lineBtns = () => L.loops.length > 1 ? `<div class="seg" role="group" aria-label="라인 골라 보기"><button data-ln="-1" aria-pressed="${soloIn() == null}">전체</button>${L.loops.map((l, i) => `<button data-ln="${i}" aria-pressed="${soloIn() === i}">${tintOn() ? `<i class="dot" style="background:${lineCol(l, i)}"></i>` : ''}${i+1}라인</button>`).join('')}</div>` : '';
function showLine(i){ solo = i; if (step !== 'wire' && step !== 'run') setStep('wire'); hush(); refresh(); const l = L.loops[i]; say(l ? `${i+1}라인만 보고 있어요. ${NAME[l.t]} ${f1(len(l))}m예요.` : '모든 라인을 보고 있어요.'); }
let seeLow = false; const onlyWire = () => step === 'wire' && !seeLow && L.loops.length > 0; // 배선 화면은 줄만 보인다. 줄을 짜기 시작하면 홈을 따라가게 하판이 다시 보인다
function refresh(all = true){ stage.setSheet(roll().w, dirOf(room)); stage.draw(L, { sheet:step === 'ins', flow:on, devs:step === 'dev', gaps:step === 'up' && tool === 'bond', zone:step === 'wire' && tool === 'put' && !hand && L.dev[wt] ? wt : null, can:runSet(), head:step === 'wire' && open >= 0 && !L.loops[open]?.closed ? L.loops[open]?.nodes.at(-1) : null, nums:numsOn(), edge:numsOn() && cam !== 'site', real:!tintOn(), thin:step === 'up' || (step === 'run' && !spread), wide:step === 'wire', only:onlyWire(), solo:soloIn(), badge:(step === 'wire' || step === 'run') && L.loops.length > 1, dims:step === 'room' && ruler, name:step === 'dev' ? wt : null, eye:cam === 'site', spread }); if (all) { side(); tools(); guide(); save(); } }

// ── 방 바꾸기 ──
let cam = 'orbit';
function enter(id){ if (room) drop(); room = S.rooms.find(r => r.id === id) || S.rooms[0]; S.cur = room.id; L = room.L; L.fin = false; grid = makeGrid(room.poly); hist = []; futr = []; open = -1; held = null; lastF = lastP = flip = sel = null; solo = -1; stage.select(null); stopRun(); ensureDev(); mendElec(); orderLines(); if (L.loops.length && !L.loops.some(l => l.t === wt)) wt = L.loops[0].t; stage.setRoom(room, grid); refresh(); stage.look(cam); stage.ghost(null); }
function add(name, poly, src, o = {}){ const r = { id:'r'+Date.now().toString(36)+Math.random().toString(36).slice(2, 5), name, poly, src, open:[], L:blank(), ...o }; S.rooms.push(r); return r; }
function rooms(){ // 도면마다 작은 지도와 방 이름. 새로 넣은 도면이 위에 온다
  const g = new Map(); for (const r of S.rooms) { const k = r.src === 'house' ? '예시 아파트' : r.plan || '내가 만든 방'; g.has(k) ? g.get(k).push(r) : g.set(k, [r]); }
  $('rooms').innerHTML = [...g].reverse().sort((a, b) => b[1].includes(room)-a[1].includes(room)).map(([k, rs]) => { let m = ''; if (k !== '내가 만든 방') { const xs = rs.flatMap(r => r.poly.map(p => p[0])), ys = rs.flatMap(r => r.poly.map(p => p[1])), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs)-x0, h = Math.max(...ys)-y0, f = Math.max(w, h)/46;
      m = `<svg class="map" viewBox="${x0-f} ${y0-f} ${w+2*f} ${h+2*f}" aria-hidden="true">${rs.map(r => { const c = mid(r.poly), bw = Math.max(...r.poly.map(p => p[0]))-Math.min(...r.poly.map(p => p[0])), z = Math.min(f*1.5, bw/Math.max(3, r.name.length)); return `<g data-r="${esc(r.id)}" class="${r === room ? 'on' : ''}"><polygon points="${r.poly.map(p => p.join()).join(' ')}" stroke-width="${f*.22}"/><text x="${c[0]}" y="${c[1]}" font-size="${z}">${esc(r.name)}</text></g>`; }).join('')}</svg>`; }
    return `<section class="c"><h3>${esc(k)}</h3>${m}<div class="rooms">${rs.map(r => `<button data-r="${esc(r.id)}" aria-current="${r === room}">${esc(r.name)}<small>${f1(polyArea(r.poly)/1e6)}㎡${r.L.low.length ? ', 까는 중' : ''}</small></button>`).join('')}</div></section>`; }).join(''); }
const mid = p => { let best = [0, 0], bd = -1; const xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const x = x0+(x1-x0)*i/12, y = y0+(y1-y0)*j/12; if (!inPoly(p, x, y)) continue; let d = 1e9; p.forEach((a, k) => { const b = p[(k+1) % p.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1, t = Math.max(0, Math.min(1, ((x-a[0])*(b[0]-a[0])+(y-a[1])*(b[1]-a[1]))/l/l)); d = Math.min(d, Math.hypot(a[0]+(b[0]-a[0])*t-x, a[1]+(b[1]-a[1])*t-y)); }); if (d > bd) { bd = d; best = [x, y]; } } return best; };

// ── 손으로 하는 일 ──
let held = null, from = null, stroke = null;
const drop = () => { if (held) { if (was) Object.assign(L, JSON.parse(was)); list().push(from); held = from = was = null; } };
const LOWS = [...LOW, TERM], UPS = [...UP, TERMUP], list = () => step === 'low' ? L.low : L.up, kinds = () => step === 'low' ? LOWS : UPS;
const dims = () => { const [a, b, , t] = [kinds()[size[step]][0], kinds()[size[step]][1], 0, kinds()[size[step]][3]]; return [...(rot ? [b, a] : [a, b]), t]; };
const pieceAt = (f, w, h, t) => { const p = [Math.round((f.x-grid.ox)/P-w/2), Math.round((f.z-grid.oy)/P-h/2), w, h]; if (!t) return p;
  if (step === 'up') { const [i, j] = grid.at(f.x, f.z), k = key(i, j); return L.low.filter(q => q[4]).flatMap(termHalves).find(q => cellsOf(q).includes(k)) || [...p, 't']; }
  const s = L.dev.water && termSpot(grid, L.dev.water); return s && Math.hypot(f.x-grid.ox-(s[0]+s[2]/2)*P, f.z-grid.oy-(s[1]+s[3]/2)*P) < 650 ? s : [...p, 't']; };
const blankWall = (w, m) => [-m, 0, m].every(d => !inDoor({ ...w, x:w.x-w.nz*d, z:w.z+w.nx*d, t:w.t+d*w.sg/w.l }));
const roomFor = (b, d) => (!d.water || Math.hypot(b.x-d.water.x, b.z-d.water.z) > 480) && (!d.elec || Math.hypot(b.x-d.elec.x, b.z-d.elec.z) > 380);
function boilerSpot(d){ // 분배기 옆 벽. 문을 피하고 가까운 데부터
  const w = d.water; if (!w) return null; const c = wallSpots().filter(q => Math.min(q.d, q.l-q.d) > 250 && blankWall(q, 230) && roomFor(q, d)).map(q => [Math.hypot(q.x-w.x, q.z-w.z)+(q.nx*w.nx+q.nz*w.nz > .99 && Math.abs((q.x-w.x)*w.nx+(q.z-w.z)*w.nz) < 40 ? 0 : 3000), q]).sort((a, b) => a[0]-b[0])[0]; return c ? { x:Math.round(c[1].x), z:Math.round(c[1].z), nx:c[1].nx, nz:c[1].nz } : null; }
function wallSpots(){ const p = room.poly, W = [];
  p.forEach((a, e) => { const b = p[(e+1) % p.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]); if (l < 600) return; let nx = -(b[1]-a[1])/l, nz = (b[0]-a[0])/l; const mx = (a[0]+b[0])/2, mz = (a[1]+b[1])/2; if (!inPoly(p, mx+nx*30, mz+nz*30)) { nx = -nx; nz = -nz; } const sg = Math.sign((b[0]-a[0])*-nz+(b[1]-a[1])*nx) || 1;
    for (let d = 200; d <= l-200; d += 100) W.push({ e, l, sg, t:d/l, d, x:a[0]+(b[0]-a[0])*d/l, z:a[1]+(b[1]-a[1])*d/l, nx, nz }); }); return W; }
function ensureDev(){ // 처음 여는 방에는 분배기와 조절기를 벽에 걸어 둔다(옮길 수 있다)
  if (room.devs || L.dev.water || L.dev.elec || L.loops.length) return; room.devs = true; const W = wallSpots();
  const doors = W.filter(w => inDoor(w)), near = w => doors.length ? Math.min(...doors.map(q => Math.hypot(q.x-w.x, q.z-w.z))) : 0, put = w => ({ x:Math.round(w.x), z:Math.round(w.z), nx:w.nx, nz:w.nz });
  let e = null, es = 1e9; for (const w of W) { if (!blankWall(w, 90)) continue; const n = Math.abs(near(w)-250); if (n < es) { es = n; e = w; } } if (e) L.dev.elec = put(e);
  const med = a => { const v = grid.cells.map(c => a ? grid.cy(c[1]) : grid.cx(c[0])).sort((x, y) => x-y); return v[v.length >> 1]; }, cx = med(0), cz = med(1), apart = w => e && ((w.x < cx) !== (e.x < cx) || (w.z < cz) !== (e.z < cz));
  let best = null, bs = -1e9; for (const w of W) { if (Math.min(w.d, w.l-w.d) < 400 || !blankWall(w, 330) || e && Math.hypot(w.x-e.x, w.z-e.z) < 900) continue; const s = termSpot(grid, w); if (!s) continue; const n = exits(s, w).filter(q => grid.mask.has(key(q.i, q.j))).length*10+(apart(w) ? 21 : 0)-Math.hypot(w.x-cx, w.z-cz)/300-Math.abs(near(w)-900)/900; if (n > bs) { bs = n; best = w; } }
  if (best) L.dev.water = put(best); }
function mendElec(){ // 예전에 한쪽 끝을 방 안에서 끝낸 전열선은 조절기까지 이어 준다
  for (const l of L.loops) { if (l.t !== 'elec' || !l.closed || !L.dev.elec) continue; const can = runSet(), dev = { ...L.dev.elec, t:'elec' }; if (zone(grid, can, dev).has(key(...l.nodes.at(-1)))) continue;
    const n = bringBack(grid, can, dev, l.nodes, pipeSet()); if (n) l.nodes = fitRoll(grid, dev, n); else l.closed = false; } }
function putTerm(quiet){ // 분배기 앞에 터미널을 놓고, 걸리는 하판은 맞게 다시 깐다
  const s = L.dev.water && termSpot(grid, L.dev.water); if (!s) return '분배기 앞에 터미널이 들어갈 자리가 없어요. 분배기를 옮겨 주세요.';
  const c = new Set(cellsOf(s)), hit = L.low.filter(p => p[4] || cellsOf(p).some(k => c.has(k))), hc = hit.flatMap(cellsOf); freeDev('water'); above('low', new Set([...hc, ...c]));
  L.low = [...L.low.filter(p => !hit.includes(p)), s]; const mask = new Set(hc.filter(k => !c.has(k))); if (mask.size) L.low.push(...autoLower({ ...grid, mask }, [])); return ''; }
function why(p, ex){ const c = cellsOf(p), can = step === 'low' ? grid.mask : lowSet(), u = occ(list().filter(q => q !== ex));
  if (!c.every(k => can.has(k))) return step === 'low' ? '벽에 걸려요. 자른 조각을 쓰거나 돌려 보세요.' : '하판이 없는 자리예요. 하판부터 깔아 주세요.';
  if (c.some(k => u.has(k))) return '이미 판이 있어요.'; if (step === 'up') { const t = termSet(); if (p[4] ? !c.every(k => t.has(k)) : c.some(k => t.has(k))) return p[4] ? '터미널 상판은 터미널 하판 위에만 맞아요.' : '터미널 자리예요. 터미널 상판을 놓아 주세요.'; } return ''; }
const at = f => { if (!f) return null; const [i, j] = grid.at(f.x, f.z), k = key(i, j); return list().find(p => i >= p[0] && i < p[0]+p[2] && j >= p[1] && j < p[1]+p[3]); };
const cellAt = f => { if (!f) return null; const c = grid.at(f.x, f.z); return grid.mask.has(key(...c)) ? c : null; };
function cutOf(p, f){ const w = p[2] > 1, h = p[3] > 1; if (!w && !h) return null; const x = Math.abs((f.x-grid.ox)/P-p[0]-p[2]/2), y = Math.abs((f.z-grid.oy)/P-p[1]-p[3]/2); return { p, d:w && (!h || x <= y) ? 'v' : 'h' }; }
function canClose(){ const l = L.loops[open]; if (!l || l.closed || l.nodes.length < 6 || !L.dev[l.t]) return false; return zone(grid, runSet(), devOf(l.t)).has(key(...l.nodes.at(-1))); }
function closeLoop(){ if (!canClose()) return say(`줄 끝을 ${HEAD[wt]} 앞 분홍 동그라미까지 가져오세요.`, true); mark(); const l = L.loops[open]; l.closed = true; open = -1; orderLines(); refresh(); open = L.loops.findIndex(q => q.t === wt && !q.closed); if (open >= 0) refresh(); const m = len(l); say(`${f1(m)}m 줄이 연결됐어요.${rollFor(l.t, m) ? ` ${rollFor(l.t, m)}m 롤 1개면 돼요.` : ''}`); }
function route(c){ // 지금 줄에서 c까지 갈 길
  const l = L.loops[open], can = runSet(), used = pipeSet(), free = (i, j) => { const k = key(i, j); return can.has(k) && !used.has(k); };
  if (!l || l.closed) { const k = key(...c); if (termSet().has(k)) return { bad:'터미널은 분배기 관이 모이는 자리예요. 옆의 분홍 동그라미에서 시작하세요.' }; if (!can.has(k)) return { bad:'하판이 없는 칸이에요. 하판부터 깔아 주세요.' }; if (used.has(k)) return { hit:L.loops.findIndex(q => q.nodes.some(n => key(...n) === k)), bad:'이미 줄이 지나가는 칸이에요.' }; return zone(grid, can, devOf(wt)).has(k) ? { start:c } : { bad:'분홍 동그라미에서 시작해 주세요.' }; }
  const n = l.nodes.findIndex(q => q[0] === c[0] && q[1] === c[1]); if (n >= 0) return { cut:n };
  const w = reach(l.nodes.at(-1), c, free); return w && w.length ? { add:w } : { bad:'한 번에 갈 수 없는 자리예요. 빈 홈을 따라 가 주세요.' };
}
function hover(e){
  const F = $('float'); F.hidden = true; if (hand || on || inspecting) return stage.ghost(null);
  const f = stage.floorAt(e), show = t => { const b = $('view').getBoundingClientRect(); F.textContent = t; F.hidden = false; F.style.transform = `translate(${Math.min(b.width-130, e.clientX-b.left+16)}px,${Math.max(6, e.clientY-b.top-44)}px)`; };
  if ((step === 'room' && (tool === 'door' || tool === 'win'))) return stage.ghost(null);
  if (step === 'dev' || step === 'wire' && (tool === 'dev' || !L.dev[wt])) { const w = stage.wallAt(e); return stage.ghost(w ? { dev:{ ...w, t:wt } } : null); }
  if (!f) return stage.ghost(null); if (inPoly(room.poly, f.x, f.z)) lastF = f;
  if (step === 'ins') { const n = stage.stripAt(f); return stage.ghost(n >= 0 && n < stage.strips() && inPoly(room.poly, f.x, f.z) ? { strip:n } : null); }
  if (step === 'low' || step === 'up') {
    if (tool === 'put' || held) { const [w, h, t] = held ? held.slice(2) : dims(), p = pieceAt(f, w, h, t); if (!inPoly(room.poly, f.x, f.z)) return stage.ghost(null); return stage.ghost({ piece:p, kind:step, ok:!why(p) }); }
    const p = at(f); if (tool === 'cut') { const c = p && cutOf(p, f); return stage.ghost(c ? { cut:c } : null); }
    if (tool === 'erase') return stage.ghost(p ? { erase:p } : null); if (['move','turn','sel'].includes(tool)) return stage.ghost(p ? { pick:p } : null); return stage.ghost(null); }
  if (step === 'wire') { const c = cellAt(f); if (!c) return stage.ghost(null);
    if (tool === 'snip') return stage.ghost({ cell:c, ok:false });
    if (tool === 'erase') { const l = L.loops.find(q => q.nodes.some(n => n[0] === c[0] && n[1] === c[1])); return stage.ghost(l ? { route:l.nodes, ok:false } : null); }
    const r = route(c), l = L.loops[open];
    if (r.add) { const t = runs([l.nodes.at(-1), ...r.add]); show(t.map(q => `${['→','↓','←','↑'][q.d]} ${q.n}칸`).join('  ')); return stage.ghost({ route:[l.nodes.at(-1), ...r.add] }); }
    if (r.cut != null && r.cut < l.nodes.length-1) { show('여기까지 되감기'); return stage.ghost({ route:l.nodes.slice(r.cut), ok:false }); }
    if (r.hit >= 0) { const q = L.loops[r.hit]; show(`${r.hit+1}라인 ${f1(len(q))}m`); return stage.ghost(null); }
    return stage.ghost({ cell:c, ok:!r.bad }); }
  stage.ghost(null);
}
function join(i, cs){ // 끊긴 자리를 다시 잇는다. 판 한 장에서 빠진 여러 가닥은 한 번에
  const l = L.loops[i], can = runSet(), pk = pipeSet(), q = cs.filter(c => c[2]).flatMap(([a, b]) => l.nodes.slice(a, b+1).map(n => key(...n))), no = q.some(k => !can.has(k)) ? '하판이 없는 자리예요. 하판부터 다시 놓아 주세요.' : q.some(k => pk.has(k)) ? '다른 줄이 지나가고 있어요. 그 줄부터 걷어 주세요.' : ''; if (no) { say(no, true); return false; }
  mark(); l.cuts = (l.cuts || []).filter(c => !cs.some(([a, , h]) => Array.isArray(c) ? h && c[0] === a : !h && c === a)); const t = wireOver(cs.flatMap(([a, b]) => l.nodes.slice(a, b+1))); refresh(); say(`끊긴 데를 이어 붙였어요.${t ? ' '+t : ''}`); return true; }
const mates = (l, [a, b, h]) => { const at = ([a, b]) => l.nodes[(a+b) >> 1], o = at([a, b]); return h ? breaks(l).filter(c => c[2] && Math.hypot(at(c)[0]-o[0], at(c)[1]-o[1]) < 5) : [[a, b, h]]; };
// 단계는 단열 시트, 하판, 배선, 상판 순서로 쌓인다. 아래를 건드리면 막지 않고 바로 하고, 위가 저절로 빠진다.
// 추천이 깔아 준 윗단계(L.rec)는 통째로 풀리고, 손으로 깐 것은 닿은 데만 빠진다
const UPON = ['low', 'wire', 'up'], WORD = { low:'하판', wire:'배선', up:'상판' };
function above(s, c, term){
  const R = L.rec || [], hit = q => cellsOf(q).some(k => c.has(k)), out = []; let cut = false;
  if (s === 'ins') { const go = R.includes('low') ? L.low : L.low.filter(hit); if (go.length) { out.push('low'); c = new Set([...c, ...go.flatMap(cellsOf)]); term = go.some(q => q[4]); L.low = L.low.filter(q => !go.includes(q)); } }
  if (s !== 'wire' && L.loops.length) { if (R.includes('wire')) { L.loops = []; out.push('wire'); } else if (snipAll(c, term)) { cut = L.loops.length > 0; out.push('wire'); } }
  if (L.up.length) { const n = L.up.length; L.up = R.includes('up') ? [] : L.up.filter(q => !hit(q)); if (L.up.length < n) out.push('up'); }
  L.rec = R.filter(k => !(UPON.indexOf(k) > UPON.indexOf(s))); if (s !== 'wire') open = L.loops.findIndex(l => l.t === wt && !l.closed);
  return tell(out, cut); }
const tell = (a, cut) => a.length ? `위의 ${a.map(k => WORD[k]).join(', ')}도 같이 빠졌어요.${cut ? ' 줄은 다시 이어야 난방이 돼요.' : ''}` : '';
const wireOver = c => { const t = L.up.length ? above('wire', new Set(c.map(n => key(...n)))) : ''; if (t) say(t); return t; };
function freeDev(t){ // 기기를 옮기거나 떼면 거기 이어진 줄과 그 위의 상판이 빠진다
  const g = L.loops.filter(l => l.t === t); if (!g.length) return ''; L.loops = L.loops.filter(l => l.t !== t); open = -1; const n = L.up.length; above('wire', new Set(g.flatMap(l => l.nodes.map(q => key(...q))))); if (!L.loops.length) L.rec = (L.rec || []).filter(k => k !== 'wire'); return L.up.length < n ? '이어진 배선과 상판도 같이 빠졌어요.' : '이어진 배선도 같이 빠졌어요.'; }
let was = null; // 판을 들기 전의 상판과 줄. 그대로 내려놓으면 되살린다
function pull(p){ // 하판을 들면 그 위의 상판과 줄도 같이 빠진다
  return step === 'low' ? above('low', new Set(cellsOf(p)), p[4]) : ''; }
function snipAll(c, term){ // 빠진 자리를 지나던 줄을 그 자리에서 끊는다
  let cut = 0;
  L.loops = L.loops.filter(l => { const hit = l.nodes.map((q, i) => c.has(key(...q)) ? i : -1).filter(i => i >= 0); if (term && l.t === 'water' && l.closed) { l.closed = false; cut++; return true; } if (!hit.length) return true; cut++;
    if (!l.closed) { l.nodes.length = hit[0]; trimCuts(l); return hit[0] > 1; }
    const gone = new Set(hit), R = []; breaks(l).forEach(([a, b, h]) => { if (h) for (let i = a; i <= b; i++) gone.add(i); }); [...gone].sort((a, b) => a-b).forEach(i => { const r = R.at(-1); r && r[1] === i-1 ? r[1] = i : R.push([i, i]); });
    l.cuts = [...(l.cuts || []).filter(q => !Array.isArray(q) && !gone.has(q)), ...R]; return gone.size < l.nodes.length-1; });
  return cut; }
function act(e, first){ // 누르거나 끌 때마다
  const f = stage.floorAt(e), once = m => { if (first) say(m, true); }, edit = fn => { if (!stroke.marked) { mark(); stroke.marked = true; } fn(); refresh(false); };
  if (step === 'room') { if (!first || (tool !== 'door' && tool !== 'win')) return; const w = stage.wallAt(e); if (!w) return once('벽을 눌러 주세요.'); const i = room.open.findIndex(o => o.e === w.e && Math.abs(o.t-w.t) < .12); if (i >= 0) room.open.splice(i, 1); else { const a = room.poly[w.e], b = room.poly[(w.e+1) % room.poly.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]), W = tool === 'door' ? 900 : Math.min(1500, l*.6), t = Math.min(1-(W/2+60)/l, Math.max((W/2+60)/l, w.t)); if (l < W+160) return once('벽이 짧아서 못 내요.'); room.open.push({ e:w.e, t, w:W, k:tool === 'door' ? 'door' : 'win' }); } stage.setRoom(room, grid); return refresh(); }
  if (step === 'dev' || step === 'wire' && (tool === 'dev' || !L.dev[wt])) { if (!first) return; const w = stage.wallAt(e); if (!w) return once('벽을 눌러 주세요.');
    if (inDoor(w)) return once('문이나 뚫린 자리예요. 벽에 걸어 주세요.'); if (wt === 'boiler' ? !roomFor(w, L.dev) : wt === 'water' && L.dev.boiler && !roomFor(L.dev.boiler, { water:w })) return once('보일러와 분배기, 조절기는 조금 더 띄워 걸어 주세요.'); let gone = '';
    edit(() => { gone = freeDev(wt); L.dev[wt] = { x:Math.round(w.x), z:Math.round(w.z), nx:w.nx, nz:w.nz }; if (wt === 'water' && L.low.length) L.low.some(p => p[4]) || lowSet().size > grid.cells.length*.8 ? putTerm() : 0; }); if (step === 'wire') tool = 'put'; refresh(); return say((gone ? gone+' ' : '')+(wt === 'boiler' ? (L.dev.water ? '보일러를 걸고 분배기까지 배관을 이었어요.' : '보일러를 걸었어요. 분배기도 걸면 배관이 이어져요.') : wt === 'elec' ? '온도조절기를 걸었어요.' : theTerm() ? '분배기를 걸고 앞에 터미널 하판을 맞췄어요.' : '분배기를 걸었어요. 하판에서 터미널부터 놓으세요.')); }
  if (!f) return;
  if (step === 'ins') { const n = stage.stripAt(f); if (!inPoly(room.poly, f.x, f.z)) return; const h = L.ins.includes(n); if (tool === 'erase' ? h : !h) { let t = ''; edit(() => { L.dir = dirOf(room); L.ins = h ? L.ins.filter(x => x !== n) : [...L.ins, n]; if (h) t = above('ins', new Set(grid.cells.filter(([i, j]) => stage.stripAt({ x:grid.cx(i), z:grid.cy(j) }) === n).map(q => key(...q)))); }); if (t) say(t); } return; }
  if (step === 'low' || step === 'up') {
    if (tool === 'put') { const [w, h, t] = dims(); if (t && !first) return; let p = pieceAt(f, w, h, t); if (stroke.o) { p = [stroke.o[0]+Math.round((p[0]-stroke.o[0])/w)*w, stroke.o[1]+Math.round((p[1]-stroke.o[1])/h)*h, w, h]; } const b = why(p); if (b && t && step === 'low' && !theTerm() && L.dev.water) { let m = ''; edit(() => { m = putTerm(); }); return m ? once(m) : say('분배기 앞에 터미널 하판을 맞춰 넣었어요.'); } if (b) return once(b); stroke.o ||= p; lastP = p; return edit(() => list().push(p)); }
    if (tool === 'turn') { if (!first) return; const p = at(f); if (p) return turnAt(p); if (!inPoly(room.poly, f.x, f.z)) return; tool = 'put'; if (kinds()[size[step]][3]) size[step] = 0; tools(); return act(e, first); }
    if (tool === 'sel' && !held) { if (first) { const p = at(f); choose(p || null); stroke.at = [e.clientX, e.clientY]; return; }
      const p = picked(); if (!p || !stroke.at || Math.hypot(e.clientX-stroke.at[0], e.clientY-stroke.at[1]) < 10) return; stroke.lift = stroke.at; stroke.marked = true; return lift(p); }
    if (tool === 'move' || tool === 'sel') { if (!first) return; if (held) { const p = pieceAt(f, held[2], held[3], held[4]), b = why(p); if (b) return once(b); if (was && p.join() === from.join()) Object.assign(L, JSON.parse(was)); held = from = was = null; stroke.marked = true; lastP = p; list().push(p); if (tool === 'sel') choose(p); } else { const p = at(f); if (!p) return once('판을 눌러 주세요.'); stroke.lift = [e.clientX, e.clientY]; let t = ''; edit(() => { was = JSON.stringify({ up:L.up, rec:L.rec || [], loops:JSON.parse(snap()).loops }); t = pull(p); list().splice(list().indexOf(p), 1); }); held = p; from = [...p]; refresh(); if (t) say(t); return; } return refresh(); }
    if (tool === 'bond') { let hit = false; const have = new Set(L.bond); const nr = grid.gaps.filter(g => !have.has(g.k) && Math.hypot(g.poly.reduce((s, q) => s+q[0], 0)/g.poly.length-f.x, g.poly.reduce((s, q) => s+q[1], 0)/g.poly.length-f.z) < 190); if (nr.length) { hit = true; edit(() => L.bond.push(...nr.map(g => g.k))); } if (!hit) once('본드는 벽 쪽 분홍 틈에 쏴요.'); return; }
    const p = at(f); if (!p) return once('판을 눌러 주세요.');
    if (tool === 'erase') { let t = ''; edit(() => { t = pull(p); list().splice(list().indexOf(p), 1); }); if (t) say(t); return; }
    if (tool === 'cut' && first) { if (p[4]) return once('터미널 판은 통으로 써요.'); const c = cutOf(p, f); if (!c) return once('가장 작은 조각이라 더 못 잘라요.'); const [i, j, w, h] = p; if (c.d === 'v' ? w % 2 : h % 2) return once('반으로만 자를 수 있어요.'); let t = ''; edit(() => { t = pull(p); list().splice(list().indexOf(p), 1); c.d === 'v' ? list().push([i, j, w/2, h],[i+w/2, j, w/2, h]) : list().push([i, j, w, h/2],[i, j+h/2, w, h/2]); }); return say(`반으로 잘랐어요.${t ? ' '+t : ' 옮기기로 들어 보세요.'}`); }
    return; }
  if (step === 'wire') { const d = L.dev[wt];
    if (first && wt === 'water' && open >= 0 && canClose() && Math.hypot(f.x-d.x, f.z-d.z) < 170) return closeLoop();
    const c = cellAt(f); if (!c) return;
    if (step === 'wire' && soloIn() != null) { const i = L.loops.findIndex(q => q.nodes.some(n => n[0] === c[0] && n[1] === c[1])); if (i >= 0 && i !== solo) return once(`${i+1}라인은 지금 숨겼어요. 전체를 누르면 보여요.`); }
    if (tool === 'snip') { if (!first) return; const i = L.loops.findIndex(q => q.nodes.some(n => n[0] === c[0] && n[1] === c[1])); if (i < 0) return once('끊을 줄을 눌러 주세요.'); const l = L.loops[i], k = l.nodes.findIndex(n => n[0] === c[0] && n[1] === c[1]);
      const hit = breaks(l).find(([a, b]) => k >= a-1 && k <= b+1); if (hit) return join(i, mates(l, hit)); if (k < 1 || k > l.nodes.length-2) return once('줄 끝 말고 가운데를 눌러 주세요.'); let t = ''; edit(() => { l.cuts = [...(l.cuts || []), k]; t = wireOver([l.nodes[k]]); }); refresh(); return say((t ? t+' ' : '')+(l.t === 'water' ? '줄을 끊었어요. 난방을 켜면 여기서 물이 새요. 다시 누르면 이어져요.' : '전열선을 끊었어요. 원래는 자르면 안 돼요. 다시 누르면 이어져요.')); }
    if (first && tool === 'put' && (open < 0 || L.loops[open]?.closed)) { const i = L.loops.findIndex(l => l.closed && breaks(l).some(([a, b, h]) => l.nodes.some((n, q) => n[0] === c[0] && n[1] === c[1] && (h ? q >= a && q <= b : q === a)))); if (i >= 0) { const l = L.loops[i], q = l.nodes.findIndex(n => n[0] === c[0] && n[1] === c[1]); return join(i, mates(l, breaks(l).find(([a, b]) => q >= a && q <= b))); } }
    if (tool === 'erase') { const i = L.loops.findIndex(q => q.nodes.some(n => n[0] === c[0] && n[1] === c[1])); if (i < 0) return once('줄을 눌러 주세요.'); if (first) { edit(() => { wireOver(L.loops[i].nodes); L.loops.splice(i, 1); }); open = L.loops.findIndex(l => !l.closed); } return; }
    const r = route(c); if (r.start) { if (!first) return; seeLow = true; solo = -1; return edit(() => { wireOver([c]); L.loops.push({ t:wt, nodes:[c], closed:false }); open = L.loops.length-1; }); }
    if (r.cut != null) { const l = L.loops[open]; if (r.cut < l.nodes.length-1) edit(() => { l.nodes.length = r.cut+1; trimCuts(l); }); return; }
    if (r.add) { seeLow = true; return edit(() => { wireOver(r.add); L.loops[open].nodes.push(...r.add); }); } once(r.bad); }
}
function inDoor(w){ const x = w.x-w.nx*40, z = w.z-w.nz*40; if (room.src === 'house') return !!house.openings.find(o => x > o[0]-60 && x < o[2]+60 && z > o[1]-60 && z < o[3]+60) || room.free?.includes(w.e);
  const a = room.poly[w.e], b = room.poly[(w.e+1) % room.poly.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]); return room.open.some(o => o.e === w.e && o.k === 'door' && Math.abs(o.t-w.t)*l < o.w/2+100); }

// ── 누르기, 끌기 ──
const cv = $('cv'), pts = new Map(); let down = null, inspecting = false;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', () => { if (tour) tour.auto = false; }, { passive:true });
cv.addEventListener('pointerdown', e => { if (tour) tour.auto = false; pts.set(e.pointerId, e); cv.focus({ preventScroll:true }); if (pts.size > 1) { if (stroke?.marked && down?.touch) finish(); down = null; stroke = null; stage.ghost(null); return; }
  if (e.button || inspecting) { down = e.button && cam === 'site' && !inspecting ? { look:true, x:e.clientX, y:e.clientY } : null; return; }
  if (cam === 'site' && hand) { down = { look:true, x:e.clientX, y:e.clientY, x0:e.clientX, y0:e.clientY }; return; } if (hand || on || step === 'run') return;
  stroke = {}; down = { x:e.clientX, y:e.clientY, touch:e.pointerType !== 'mouse', go:e.pointerType === 'mouse' }; hover(e); if (down.go) act(e, true); });
cv.addEventListener('pointermove', e => { const q = pts.get(e.pointerId);
  if (cam === 'site' && pts.size === 2 && q) { stage.turn((e.clientX-q.clientX)*.6, (e.clientY-q.clientY)*.6); pts.set(e.pointerId, e); return; } if (q) pts.set(e.pointerId, e);
  if (down?.look) { stage.turn(e.clientX-down.x, e.clientY-down.y); down.x = e.clientX; down.y = e.clientY; return; }
  if (!down) { if (!pts.size && e.pointerType === 'mouse') hover(e); return; }
  if (!down.go) { if (Math.hypot(e.clientX-down.x, e.clientY-down.y) < 9) return; down.go = true; const a = { clientX:down.x, clientY:down.y }; act(a, true); }
  if (stroke) { const x0 = down.lx ?? down.x, y0 = down.ly ?? down.y, n = Math.min(80, Math.ceil(Math.hypot(e.clientX-x0, e.clientY-y0)/7) || 1); for (let k = 1; k <= n; k++) act({ clientX:x0+(e.clientX-x0)*k/n, clientY:y0+(e.clientY-y0)*k/n }, false); down.lx = e.clientX; down.ly = e.clientY; hover(e); } });
function finish(){ const m = stroke?.marked; stroke = null; down = null; if (m) refresh(); }
const upEv = e => { pts.delete(e.pointerId); if (!down) return; if (down.look) { if (hand && down.x0 != null && Math.hypot(e.clientX-down.x0, e.clientY-down.y0) < 7) { const f = stage.floorAt(e); if (f) stage.walkTo(f); } down = null; return; }
  if (e.type === 'pointerup') { if (!down.go) act(e, true); else if (held && stroke?.lift && Math.hypot(e.clientX-stroke.lift[0], e.clientY-stroke.lift[1]) > 14) act(e, true); } finish(); if (e.pointerType !== 'mouse') { stage.ghost(null); $('float').hidden = true; } else hover(e); };
addEventListener('pointerup', upEv); addEventListener('pointercancel', upEv); cv.addEventListener('pointerleave', () => { if (!down) { stage.ghost(null); $('float').hidden = true; } });

// ── 추천: 가장 알맞게 까는 법 ──
function planAt(d, t){ const T = t === 'water' ? termSpot(grid, d) : null; if (t === 'water' && !T) return null; const low = T ? [T, ...autoLower(grid, [T])] : autoLower(grid, []), warm = T ? cellsOf(T) : [], can = new Set([...occ(low).keys()]); warm.forEach(k => can.delete(k));
  const r = bestWire(grid, can, { ...d, t, term:T }, t, t === 'water' ? 'spiral' : 'zigzag', warm); return r.err || r.hard ? null : { ...r, d, low }; }
async function bestPlan(t){ // 지금 걸린 자리에서 실수 없이 되면 그대로 두고, 안 되면 벽을 따라 더 나은 자리를 찾는다
  const have = L.dev[t], other = L.dev[t === 'water' ? 'elec' : 'water'], far = w => !other || Math.hypot(w.x-other.x, w.z-other.z) > 600, id = room.id, t0 = performance.now(); let best = have && planAt(have, t), n = 0;
  if (!best || best.bad) { const m = t === 'water' ? 330 : 90, W = wallSpots().filter(w => blankWall(w, m) && Math.min(w.d, w.l-w.d) > (t === 'water' ? 400 : 200) && far(w)).sort((a, b) => Math.abs(a.t-.5)-Math.abs(b.t-.5)), used = [];
    for (const w of W) { if (used.some(q => Math.hypot(q.x-w.x, q.z-w.z) < 500)) continue; used.push(w); await wait(0); if (room.id !== id) return null; const r = planAt({ x:Math.round(w.x), z:Math.round(w.z), nx:w.nx, nz:w.nz }, t); if (r && (!best || r.s < best.s)) best = r; if (best && !best.bad || performance.now()-t0 > 5000 && best || ++n > 24) break; } }
  if (!best) return null; const dir = dirOf(room); return { ...best, t, moved:best.d !== have, L:{ ...blank(), ins:allIns(room, dir), dir, dev:{ ...L.dev, [t]:best.d }, low:best.low, loops:best.loops.map(nodes => ({ t, nodes, closed:true })), up:autoUpper(grid, best.low, []) } }; }
let recR = null, auto = null; const OTHER = { water:'elec', elec:'water' }, byRec = () => !!recR && recR.L.loops === L.loops;
function bar(t, p){ $('autoT').textContent = t; $('autoP').style.width = `${Math.round(p*100)}%`; $('auto').hidden = false; const v = $('view').getBoundingClientRect(); $('auto').style.left = `${v.left+v.width/2}px`; $('auto').style.bottom = `${innerHeight-v.bottom+12}px`; }
async function autoLay(t = L.loops[0]?.t || 'water'){ // 한 번 누르면 계산부터 난방 켜기까지 스스로 한다
  if (auto || busy) return; const me = auto = { fast:still.matches }; hush(); drop(); stopRun(); $('app').inert = true; $('app').classList.add('autoing'); bar('가장 알맞은 길을 계산하고 있어요', .03);
  try { await wait(60); const r = await bestPlan(t) || await bestPlan(OTHER[t]); if (!r) { setStep('wire'); return say('이 방 모양은 저절로 못 짰어요. 배선에서 직접 짜 주세요.', true); } await layAll(r, me); }
  finally { auto = null; $('auto').hidden = true; $('app').inert = false; $('app').classList.remove('autoing'); refresh(); } }
async function layAll(r, me = { fast:still.matches }){ // 순서대로 깔리는 모습을 보여 준다
  const own = !auto; if (own) { auto = me; hush(); drop(); stopRun(); $('app').inert = true; $('app').classList.add('autoing'); }
  try { mark(); open = solo = -1; wt = r.t; const Q = r.L, nap = async ms => { for (let e = performance.now()+ms; !me.fast && performance.now() < e;) await wait(40); };
    const grow = async (ms, draw) => { const t0 = performance.now(); for (;;) { const k = me.fast ? 1 : Math.min(1, (performance.now()-t0)/ms); draw(k); refresh(false); if (k === 1) return; await wait(40); } };
    if (cam !== 'orbit') { cam = 'orbit'; stage.look(cam); } Object.assign(L, blank(), { dir:Q.dir });
    setStep('ins'); bar('단열 시트를 깔고 있어요', .1); await grow(1100, k => { L.ins = Q.ins.slice(0, Math.ceil(k*Q.ins.length)); });
    if (r.t === 'elec') Q.dev = { ...Q.dev, boiler:null }; else if (grid.area/1e6 > BOIL) Q.dev = { ...Q.dev, boiler:Q.dev.boiler && roomFor(Q.dev.boiler, Q.dev) ? Q.dev.boiler : null }; else if (!Q.dev.boiler || !roomFor(Q.dev.boiler, Q.dev)) Q.dev = { ...Q.dev, boiler:boilerSpot(Q.dev) };
    setStep('dev'); bar(Q.dev.boiler ? '분배기와 보일러를 벽에 걸고 있어요' : `${HEAD[r.t]}를 벽에 걸고 있어요`, .25); await nap(350); L.dev = Q.dev; refresh(); await nap(800);
    setStep('low'); bar('하판을 깔고 있어요', .35); await grow(2200, k => { L.low = Q.low.slice(0, Math.ceil(k*Q.low.length)); });
    setStep('wire'); seeLow = true; bar(r.t === 'water' ? '온수 배관을 짜고 있어요' : '전열선을 짜고 있어요', .55); const N = Q.loops.reduce((s, l) => s+l.nodes.length, 0);
    await grow(3000, k => { let left = Math.ceil(k*N); L.loops = k === 1 ? Q.loops : Q.loops.flatMap(l => { const n = Math.min(left, l.nodes.length); left -= n; return n > 1 ? [{ ...l, nodes:l.nodes.slice(0, n), closed:n === l.nodes.length }] : []; }); });
    seeLow = false; refresh(); await nap(1100);
    setStep('up'); bar('상판을 덮고 있어요', .8); await grow(2000, k => { L.up = Q.up.slice(0, Math.ceil(k*Q.up.length)); }); await nap(400);
    Object.assign(L, Q, { rec:[...UPON] }); recR = r; bar('난방을 켜고 있어요', 1); setStep('run'); await nap(500); if (!on) fire(); }
  finally { if (own) { auto = null; $('auto').hidden = true; $('app').inert = false; $('app').classList.remove('autoing'); refresh(); } }
  const lo = sheets(L.low, 'low'), u = sheets(L.up, 'up'); say(`다 깔고 난방도 켰어요. ${NAME[r.t]} ${f1(r.len.reduce((a, b) => a+b, 0))}m, 하판 ${total(lo.n, 9)[1]}박스, 상판 ${total(u.n, 36)[1]}박스예요.`); }
function openRec(){ const r = recR, t = r.t, lo = sheets(r.L.low, 'low'), u = sheets(r.L.up, 'up'), c = (a, b, d, e) => `<div class="c"><div class="m">${a}</div><div class="n">${b}<small>${d}</small></div><div class="d">${e}</div></div>`, sum = r.len.reduce((a, b) => a+b, 0);
  $('recB2').innerHTML = `<div class="four">${c(NAME[t], f1(sum), 'm', r.len.length > 1 ? `${r.len.length}줄, ${r.len.map(v => f1(v)).join(' + ')}m` : '한 줄로 돌아요')}${c('차콜 하판', total(lo.n, 9)[1], '박스', `${lo.n}장${t === 'water' ? '과 터미널 1장' : ''}`)}${c('차콜 상판', total(u.n, 36)[1], '박스', `${u.n}장`)}${c('단열 시트', f1(planOf([{ ...room, L:r.L }]).used/1000), 'm', '롤에서 자를 길이')}</div>
<ul id="recC">${[[!r.hard, '줄이 끊기거나 겹치는 데가 없어요.'], [!r.cold, r.cold ? `줄이 안 닿는 데가 ${r.cold}칸 있어요.` : '식는 자리가 없어요.'], [!r.roll && !r.over, r.roll ? '전열선이 롤에서 3m 넘게 남아요.' : t === 'water' ? r.over ? '한 라인 한도(90m, 13㎡)를 넘어요.' : '한 줄이 90m, 13㎡를 안 넘어요.' : '롤 길이에 맞아서 안 잘라도 돼요.']].map(([ok, x]) => `<li class="${ok ? 'ok' : ''}">${x}</li>`).join('')}${r.moved ? `<li class="ok">${HEAD[t]}는 가장 잘 나오는 벽에 걸었어요.</li>` : ''}${t === 'water' ? r.L.dev.boiler && grid.area/1e6 <= BOIL ? '<li class="ok">에스로 보일러 한 대로 데울 수 있는 넓이예요.</li>' : grid.area/1e6 > BOIL ? `<li>이 방은 에스로 보일러 한 대(${BOIL}㎡)로는 모자라요. ${Math.ceil(grid.area/1e6/BOIL)}대를 쓰거나 일반 보일러에 이어 주세요.</li>` : '' : ''}</ul>`; $('recD').showModal(); $('recD').scrollTop = 0; }
$('recB').onclick = () => autoLay(); $('autoX').onclick = () => { if (auto) auto.fast = true; }; $('recX').onclick = () => $('recD').close();

// ── 연습하기: 도면 하나 뽑아 깔고 점수 보기 ──
// 치수 출처. 아파트: 312집 평면 연구(2008)의 평균에서 벽 두께 200mm를 뺌. 원룸: 평면 연구(2014) 사례. 교실: 초등학교 10곳 연구(2021). 가게: 1층 점포 33~50㎡, 앞쪽 폭과 깊이 2:3이라는 기사 기준으로 만든 예시.
const DRILL = { apt:['아파트', '312집 평균 치수', [['32평형 거실',4320,3640],['32평형 안방',3950,3660],['32평형 작은방',2990,3150],['32평형 끝방',2840,2880],['25평형 거실',3660,3320],['25평형 안방',3440,3380],['25평형 작은방',2820,2730],['25평형 끝방',2480,2530]]], one:['원룸', '원룸 연구에 나온 크기', [['작은 원룸',5000,3500],['큰 원룸',6600,3700]]], shop:['상가', '1층 가게 기준 크기', [['10평 가게',4700,7050],['15평 가게',5770,8660],['좁고 긴 가게',3000,11000]]], school:['학교', '초등학교 교실 치수', [['교실',8100,8400],['옛 표준 교실',7500,9000],['작은 교실',7500,8400],['네모 교실',8100,8100]]] };
const playing = () => !!room?.game && !room.game.done, clock = t => `${Math.floor(t/60)}:${String(t%60).padStart(2, '0')}`, pickOne = a => a[Math.floor(Math.random()*a.length)];
async function drill(kind, same){ if (busy) return; const k = kind || pickOne(Object.keys(DRILL)), [kn, src, A] = DRILL[k], last = S.game?.last, q = same || (([n, w, h]) => ({ k, n, w, h, flip:Math.random() < .5, t:pickOne([.2,.5,.8]) }))(pickOne(A.filter(a => a[0] !== last || A.length < 2)));
  const r = await form(async () => { const [w, h] = q.flip ? [q.h, q.w] : [q.w, q.h]; preview(null, null, [[[0,0],[w,0],[w,h],[0,h]]]); await stepTo(`${DRILL[q.k][0]} ${q.n}, ${mLen(w)} × ${mLen(h)}`, 50); await wait(500); S.rooms = S.rooms.filter(o => !o.game); S.game = { ...S.game, last:q.n }; return add(q.n, [[0,0],[w,0],[w,h],[0,h]], 'own', { plan:'연습하기', open:setWalls(w, h).map(o => o.k === 'door' ? { ...o, t:Math.min(1-510/w, Math.max(510/w, q.t)) } : o), game:{ ...q, s:0 } }); });
  if (r) { setStep('ins'); say(`${q.n} 도면이에요. 다 깔면 빨간 종료를 누르세요.`); } }
setInterval(() => { if (!playing() || !$('home').hidden || !$('load').hidden || document.hidden || document.querySelector('dialog[open]')) return; room.game.s++; $('rS').textContent = `연습 ${clock(room.game.s)}`; if (room.game.s % 10 === 0) save(); }, 1000);
const using = (l, f) => { const a = L; L = l; try { return f(); } finally { L = a; } };
function tally(full){ const n = grid.cells.length, lk = lowSet(), W = L.loops.filter(whole), on = new Set(W.flatMap(l => l.nodes.map(c => key(...c)))); if (W.some(l => l.t === 'water')) termSet().forEach(k => on.add(k)); const F = faults(), lo = sheets(L.low, 'low').n, u = sheets(L.up, 'up').n;
  return { ins:full ? 1 : Math.min(1, insArea()/(grid.area/1e6)), low:lk.size/n, up:upSet().size/n, warm:on.size ? lk.size/n*(1-coldOf(lk, on).length/Math.max(1, lk.size)) : 0, cells:W.reduce((s, l) => s+l.nodes.length, 0), m:W.reduce((s, l) => s+len(l), 0), lo, u, F, wrong:F.filter(f => f.wrong) }; }
function score(a, b){ const like = (x, y) => x && y ? Math.min(x/y, y/x) : 0, thrift = (x, y, c) => x ? Math.min(1, y*c/x) : 0, P1 = 5*a.ins+10*a.low+10*a.up, P2 = 35*a.warm, P3 = a.warm ? Math.max(0, 20-7*a.wrong.length)*Math.min(1, a.warm*1.25) : 0, P4 = 5*thrift(a.lo, b.lo, a.low)*a.low+5*thrift(a.u, b.u, a.up)*a.up+10*like(a.cells, b.cells); return { all:Math.round(P1+P2+P3+P4), parts:[['바닥을 다 덮었나', P1, 25],['고르게 따뜻한가', P2, 35],['줄에 실수가 없나', P3, 20],['자재를 알맞게 썼나', P4, 20]] }; }
let endR = null;
async function finishDrill(){ drop(); stopRun(); refresh(); const g = room.game, t = L.loops[0]?.t || 'water'; $('endB').innerHTML = '<p role="status">추천대로 깐 것과 견주고 있어요.</p>'; $('endD').showModal(); await wait(40); const r = await bestPlan(t) || await bestPlan(t === 'water' ? 'elec' : 'water'); if (!$('endD').open) return; endR = r; const me = tally(), best = r ? using(r.L, () => tally(true)) : me, A = score(me, best), B = r ? score(best, best) : null, old = S.game?.best?.[g.k] || 0; g.done = true; g.score = A.all; S.game = { ...S.game, best:{ ...S.game?.best, [g.k]:Math.max(old, A.all) } }; refresh();
  const word = A.all >= 95 ? '흠잡을 데가 없어요' : A.all >= 80 ? '아주 잘 깔았어요' : A.all >= 60 ? '거의 다 왔어요' : A.all >= 30 ? '조금만 더 깔아 봐요' : '이제 시작이에요', row = (n, x, y) => `<tr><th>${n}</th><td>${x}</td><td>${y}</td></tr>`;
  $('endB').innerHTML = `<div class="c hero"><div class="big">${ring(A.all/100, 4.5)}<div><b>${A.all}<small>점</small></b><span>${B ? `추천대로면 ${B.all}점` : ''}</span></div></div><p>${word}${A.all > old && old ? '. 최고 점수예요' : ''}</p></div>
<div class="c parts">${A.parts.map(([n, v, m]) => `<div><span>${n}</span><b>${Math.round(v)}<small> / ${m}</small></b><div class="bar"><i style="width:${v/m*100}%"></i></div></div>`).join('')}</div>
${me.F.length ? `<div class="c"><h3>고칠 곳</h3><ul id="recC">${me.F.slice(0, 4).map(f => `<li>${esc(f.h)}</li>`).join('')}${me.F.length > 4 ? `<li>그 밖에 ${me.F.length-4}곳 더 있어요</li>` : ''}</ul></div>` : ''}
<div class="c"><table><tr><td></td><td>내가 깐 것</td><td>추천</td></tr>${row('하판', me.lo+'장', best.lo+'장')}${row('상판', me.u+'장', best.u+'장')}${row(NAME[t], f1(me.m)+'m', f1(best.m)+'m')}${row('따뜻한 자리', Math.round(me.warm*100)+'%', Math.round(best.warm*100)+'%')}${row('걸린 시간', clock(g.s), '')}</table></div>
<div class="acts"><button class="go" data-e="next">다른 도면 하기</button><button data-e="fire">난방 켜서 보기</button>${r ? '<button data-e="best">추천은 이렇게 깔아요</button>' : ''}<button data-e="same">같은 도면 다시</button><button data-e="more">이어서 깔기</button><button data-e="home">처음 화면으로</button></div>`; $('endD').scrollTop = 0; save(); }
$('quitB').onclick = finishDrill; $('endX').onclick = () => $('endD').close();
$('endB').onclick = e => { const b = e.target.closest('[data-e]')?.dataset.e; if (!b) return; $('endD').close(); const { k, n, w, h, flip, t } = room.game; if (b === 'next') return drill(); if (b === 'same') return drill(k, { k, n, w, h, flip, t }); if (b === 'home') return home(); if (b === 'more') { room.game.done = false; return refresh(); } if (b === 'best') return layAll(endR); setStep('run'); fire(); };
$('drillB').onclick = e => { const b = e.target.closest('[data-k]'); if (b) drill(b.dataset.k); };
function drillMenu(){ const b = S.game?.best || {}; $('drillB').innerHTML = `<button class="rand" data-k=""><span>연습하기<small>도면을 하나 뽑아서 깔고 점수를 봐요</small></span>${ico('go')}</button><div>${Object.entries(DRILL).map(([k, v]) => `<button data-k="${k}">${v[0]}<small>${b[k] != null ? `최고 ${b[k]}점` : v[1]}</small></button>`).join('')}</div>`; }

// ── 난방 ──
let acc = 0, src = null, lk = null, walkV = [0, 0];
let flts = [], tour = null, fd = 0, fv = 6;
function stopRun(){ on = false; T = null; endTour(); flts = []; stage.heat(null); stage.flow(null); stage.marks(null); }
function sources(){ // 물이 온 데까지만 따뜻해진다
  src = new Map(); L.loops.forEach(l => { const c = breaks(l)[0]?.[0] ?? l.nodes.length; if (l.t === 'elec') { if (whole(l)) l.nodes.forEach(n => src.set(key(...n), .95)); return; } const reach = Math.min(c, Math.floor((fd-1.2)/(P/1000))); for (let i = 0; i < reach; i++) src.set(key(...l.nodes[i]), 1-.22*i/l.nodes.length); }); if (fd > .8 && L.loops.some(l => l.t === 'water')) termSet().forEach(k => src.set(k, 1)); }
function frame(dt){ if (ready) placeSel(); if (walkV[0] || walkV[1]) stage.walk(walkV[0]*dt*1.9, walkV[1]*dt*1.9);
  if (!on || !T) return; fd += dt*fv; stage.flow(fd); touring(dt); acc += dt; if (acc < .08) return; if (fd < fv*14) sources(); T = heatStep(grid, T, src, lk, .1); acc = 0; stage.heat(T); let w = 0; for (const [i, j] of grid.cells) if ((T.get(key(i, j)) || 0) > .38) w++; hush(); show(`${flts.length ? '' : '잘못된 곳 없이 잘 돌아요. '}따뜻해진 자리 ${Math.round(w/grid.cells.length*100)}%. 이해용 그림이고 실제 온도 계산은 아니에요.`); }
function fire(){ if (on) { stopRun(); return refresh(); } flts = faults(); lk = lowSet(); T = new Map(); on = true; fd = 0; fv = Math.max(4, ...L.loops.filter(l => l.t === 'water').map(l => l.nodes.length*P/1000/9)); sources(); refresh(); stage.heat(T); stage.marks(flts); if (flts.length) tour = { i:-1, auto:true, t:0, wait:flts[0].leak ? Math.max(1.2, flts[0].at/fv-1.2) : 1.6 }; }
// 잘못된 곳을 하나씩 찾아간다
function go2(i){ const f = flts[i]; if (!f) return; tour ||= { auto:false }; Object.assign(tour, { i, t:0, wait:4.6 }); if (f.leak) tour.wait = Math.max(4.6, f.at/fv-fd/fv+3.4); stage.marks(flts, i); stage.focus(f); card(f.h, f.p, `${i+1}/${flts.length}`, f.cut ? '이어 붙이기' : '고치러 가기'); }
function card(h, p, n, fix){ $('fT').textContent = h; $('fP').textContent = p; $('fN').textContent = n; $('fFix').textContent = fix; $('flt').hidden = false; $('app').classList.add('touring'); $('fPrev').hidden = $('fNext').hidden = !tour || tour.i < 0 || flts.length < 2; }
function touring(dt){ if (!tour || !tour.auto) return; tour.t += dt; if (tour.t < tour.wait) return; if (tour.i+1 < flts.length) go2(tour.i+1); else wrapTour(); }
function wrapTour(){ const n = flts.length; tour = { i:-1, auto:false }; stage.marks(flts); if (cam !== 'site') stage.look(cam); card(`고칠 곳이 ${n}곳 있어요`, [...new Set(flts.map(f => f.h))].slice(0, 3).join('. ')+(n > 3 ? ' 등이에요.' : '.'), '', '하나씩 다시 보기'); }
function endTour(){ tour = null; $('flt').hidden = true; $('app').classList.remove('touring'); }
$('fPrev').onclick = () => { tour.auto = false; go2((tour.i-1+flts.length) % flts.length); }; $('fNext').onclick = () => { tour.auto = false; if (tour.i+1 < flts.length) go2(tour.i+1); else wrapTour(); };
$('fX').onclick = () => { endTour(); stage.marks(flts); if (cam !== 'site') stage.look(cam); refresh(); };
$('fFix').onclick = () => { if (!tour || tour.i < 0) { tour = { auto:true }; return go2(0); } const f = flts[tour.i]; if (f.cut && join(f.loop, f.cut)) { stopRun(); fire(); return; }
  const c = cam; setStep(f.step); if (f.step === 'wire' && f.t) { wt = f.t; open = f.open ? f.loop : L.loops.findIndex(l => l.t === wt && !l.closed); tool = L.dev[wt] ? 'put' : 'dev'; refresh(); } if (c !== 'site') stage.focus(f); };

// ── 단추 ──
const setStep = s => { menu = null; if (s !== 'dev' && wt === 'boiler') wt = 'water'; hush(); drop(); step = s; seeLow = false; tool = s === 'dev' || s === 'wire' && !L.dev[wt] ? 'dev' : 'put'; if (s === 'low' && L.dev.water && !theTerm() && termSpot(grid, L.dev.water)) size.low = LOWS.length-1; else if (s === 'low' && TL(size.low)) size.low = 0; if (s !== 'run') { if (on) stopRun(); spread = false; stage.spread(false); if (L.fin) L.fin = false; } if (s === 'run' || s === 'room') hand = true; else hand = false; stage.hand(hand); refresh(); if (s === 'room') $('side').scrollTop = 0; if (s === 'dev') stage.faceDev(L.dev[wt] || L.dev.water || L.dev.elec); };
$('steps').onclick = e => { if (e.target.closest('#newBtn')) return home(); const b = e.target.closest('[data-s]'); if (b) setStep(b.dataset.s); };
$('side').addEventListener('click', e => { const b = e.target.closest('[data-line]'); if (b) showLine(solo === +b.dataset.line && soloIn() != null ? -1 : +b.dataset.line); });
$('tools').onclick = e => { const m = e.target.closest('[data-m]'), had = menu; if (m) { menu = had === m.dataset.m ? null : m.dataset.m; return tools(); } menu = null; toolClick(e); if (had) tools(); };
$('pop').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (!b.dataset.ln && !STAY.has(b.dataset.t)) menu = null; toolClick(e); tools(); };
document.addEventListener('pointerdown', e => { if (menu && !e.target.closest('#pop,[data-m]')) { menu = null; $('pop').hidden = true; document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-expanded', false)); } }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu) { const m = menu; closeMenu(); document.querySelector(`[data-m=${m}]`)?.focus(); } });
const toolClick = e => { const ln = e.target.closest('[data-ln]'); if (ln) return showLine(+ln.dataset.ln); const rn = e.target.closest('[data-n]'); if (rn) return pickN(+rn.dataset.n); if (e.target.closest('.cap')) return; const b = e.target.closest('button'); if (!b) return; hush(); const id = b.dataset.t; if (held && id !== 'rot') drop();
  if (b.dataset.size) { size[step] = +b.dataset.size; tool = 'put'; free(); return refresh(); }
  if (['put','sel','cut','move','erase','snip','bond','dev','door','win'].includes(id)) { drop(); tool = tool === id && (id === 'door' || id === 'win') ? 'put' : id; free(); if (step === 'room') { hand = tool === 'put'; stage.hand(hand); } return refresh(); }
  if (id === 'hangwater' || id === 'hangelec' || id === 'hangboiler') { wt = id.slice(4); tool = 'dev'; free(); stage.faceDev(L.dev[wt]); return refresh(); }
  if (id === 'offdev') { mark(); const t = freeDev(wt); L.dev[wt] = null; refresh(); return say(`${HEAD[wt]}를 뗐어요.${t ? ' '+t : ''}`); }
  if (id === 'seedev') { view('site'); return stage.faceDev(L.dev[wt]); }
  if (id === 'cuts') return openCut(); if (id === 'turnins') { const t = turnIns(true); return say(`이 방향이면 롤을 ${f1(planOf([room]).used/1000)}m 써요.${t ? ' '+t : ''}`); }
  if (id === 'rot') { turnPiece(); } if (id === 'pick') return pick(); if (id === 'site') return view('site');
  if (id === 'water' || id === 'elec') { wt = id; const i = L.loops.findIndex(l => l.t === wt && !l.closed); open = i; tool = L.dev[wt] ? 'put' : 'dev'; free(); return refresh(); }
  if (id === 'other') return autoLay(OTHER[recR.t]); if (id === 'why') return openRec(); if (id === 'plan') return openPlan(); if (id === 'dims') { ruler = !ruler; return refresh(); } if (id === 'seelow') { seeLow = !seeLow; return refresh(); } if (id === 'nums') { nums = !numsOn(); return refresh(); } if (id === 'tint') { tint = !tintOn(); return refresh(); } if (id === 'half') { half = !half; tools(); return say(half ? `제안할 때 ${HEAD[wt]}에서 가까운 절반만 짜요. 남은 절반은 다른 줄로 깔면 돼요.` : '방 전체에 제안해요.'); } if (id === 'close') return closeLoop();
  if (id === 'step') { const l = L.loops[open]; mark(); const r = runs(l.nodes); if (!r.length) { L.loops.splice(open, 1); open = -1; } else { l.nodes.length = r.at(-1).from+1; trimCuts(l); } return refresh(); }
  if (id === 'spiral' || id === 'zigzag') return propose(id); if (id === 'fire') return fire(); if (id === 'tour') { tour = { auto:true }; return go2(0); }
  if (id === 'spread') { spread = !spread; stage.spread(spread); return refresh(); } if (id === 'fin') { L.fin = !L.fin; return refresh(); }
  if (id === 'bondall') { mark(); L.bond = grid.gaps.map(g => g.k); return refresh(); } if (id === 'bondoff') { mark(); L.bond = []; if (tool === 'bond') tool = 'put'; refresh(); return say('본드를 모두 없앴어요. 되돌리기로 살릴 수 있어요.'); }
  if (id === 'none') return takeAll();
  if (id === 'all') { mark(); if (step === 'ins') { L.dir = dirOf(room); L.ins = allIns(room, L.dir); } if (step === 'low') { if (L.dev.water && !theTerm() && !L.loops.length) putTerm(); L.low.push(...autoLower(grid, L.low)); size.low = 0; } if (step === 'up') { if (!L.low.length) { hist.pop(); return say('하판부터 깔아 주세요.', true); } L.up.push(...autoUpper(grid, L.low, L.up)); } return refresh(); } };
let lastF = null;
function free(){ hand = false; stage.hand(false); }
let sel = null; // 마우스 단추로 잡은 판
const picked = () => tool === 'sel' && !hand && !held && sel && (step === 'low' || step === 'up') ? list().find(q => same(q, sel)) : null;
function choose(p){ sel = p ? [...p] : null; stage.select(p); if (p) lastP = [...p]; placeSel(); hush(); guide(); }
function lift(p){ mark(); was = JSON.stringify({ up:L.up, rec:L.rec || [], loops:JSON.parse(snap()).loops }); const t = pull(p); list().splice(list().indexOf(p), 1); held = p; from = [...p]; stage.select(null); refresh(); if (t) say(t); }
let selOn = null; function placeSel(){ // 단추 묶음이 잡은 판을 따라다닌다
  const p = inspecting || on ? null : picked(), b = $('selB'); if (!!p !== !!selOn) { b.hidden = !p; if (!p) stage.select(null); else stage.select(p); } selOn = p; if (!p) return;
  const v = $('view').getBoundingClientRect(), q = [[0, 0],[1, 0],[0, 1],[1, 1]].map(([a, c]) => stage.screen(grid.ox+(p[0]+a*p[2])*P, grid.oy+(p[1]+c*p[3])*P)), x = q.reduce((s, k) => s+k[0], 0)/4-v.left, y0 = Math.min(...q.map(k => k[1]))-v.top, y1 = Math.max(...q.map(k => k[1]))-v.top, w = b.offsetWidth, h = b.offsetHeight, y = y0-h-12 > 58 ? y0-h-12 : y1+12;
  b.style.transform = `translate(${Math.round(Math.max(8, Math.min(v.width-w-8, x-w/2)))}px,${Math.round(Math.max(58, Math.min(v.height-h-70, y)))}px)`; }
function dropSel(){ const p = picked(); if (!p) return; const nm = step === 'up' ? '상판' : '하판'; mark(); const t = pull(p); list().splice(list().indexOf(p), 1); choose(null); stage.ghost(null); refresh(); say(`${nm} 한 장을 지웠어요.${t ? ' '+t : ''}`); }
function turnSel(){ const p = picked(); if (!p) return; turnAt(p); const q = list().find(r => same(r, lastP)); if (q) { sel = [...q]; stage.select(q); placeSel(); } }
$('selB').innerHTML = [['move', 'move', '옮기기'], ['turn', 'rot', '돌리기'], ['del', 'erase', '지우기']].map(([k, i, t]) => `<button data-p="${k}">${ico(i)}${t}</button>`).join('');
$('selB').onclick = e => { const k = e.target.closest('button')?.dataset.p, p = picked(); if (!k || !p) return; hush(); if (k === 'turn') turnSel(); else if (k === 'del') dropSel(); else { lift(p); const c = { x:grid.ox+(p[0]+p[2]/2)*P, z:grid.oy+(p[1]+p[3]/2)*P }; stage.ghost({ piece:pieceAt(c, p[2], p[3], p[4]), kind:step, ok:true }); } };
let lastP = null, flip = null; // 마지막에 놓거나 돌린 판, 바로 앞에 돌린 일(한 번 더 누르면 그대로 되돌린다)
const same = (a, b) => a && b && a.join() === b.join();
function refill(mask){ // 몇 칸만 다시 깔 때는 그 자리만 떼어 계산한다
  const c = [...mask].map(k => k.split(',').map(Number)), a = Math.min(...c.map(q => q[0])), b = Math.min(...c.map(q => q[1])), g = { nx:Math.max(...c.map(q => q[0]))-a+1, ny:Math.max(...c.map(q => q[1]))-b+1, mask:new Set(c.map(q => key(q[0]-a, q[1]-b))) };
  return autoLower(g, []).map(([i, j, ...r]) => [i+a, j+b, ...r]); }
function turnPlan(p){ // 제자리에서 돌릴 때 가장 덜 건드리는 자리. 옆 판이 걸리면 남는 칸에 맞춰 다시 깐다
  const [i, j, w, h] = p, can = step === 'low' ? grid.mask : lowSet(), tm = step === 'up' ? termSet() : new Set(L.low.filter(q => q[4]).flatMap(cellsOf)), oth = list().filter(q => q !== p), who = new Map(oth.flatMap(q => cellsOf(q).map(k => [k, q]))), mine = cellsOf(p), at = [];
  for (let x = i-h+1; x < i+w; x++) for (let y = j-w+1; y < j+h; y++) { const d = Math.hypot(x+h/2-i-w/2, y+w/2-j-h/2); if (d < 2.3) at.push([d, [x, y, h, w]]); }
  let best = null; for (const [d, q] of at.sort((a, b) => a[0]-b[0])) { const c = cellsOf(q); if (!c.every(k => can.has(k) && !tm.has(k))) continue; const hit = [...new Set(c.filter(k => who.has(k)).map(k => who.get(k)))];
    let fill = []; if (hit.length) { if (step === 'up') continue; const cs = new Set(c), mask = new Set([...hit.flatMap(cellsOf), ...mine].filter(k => !cs.has(k))); fill = refill(mask); }
    const s = hit.length*10+fill.filter(r => r[2]*r[3] < 8).length*4+d; if (!best || s < best.s) best = { s, q, hit, fill }; }
  return best; }
function turnAt(p){ const nm = step === 'up' ? '상판' : '하판'; if (p[4]) return say('터미널은 분배기에 맞춰 놓는 판이라 안 돌아가요. 다른 판을 눌러 보세요.', true); if (p[2] === p[3]) return say('네모난 판이라 돌려도 똑같아요.');
  const old = JSON.stringify(list()), back = flip && flip.k === room.id+step && flip.a === old && same(p, flip.q) ? flip : null, b = back ? null : turnPlan(p); if (!back && !b) return say('벽에 걸려서 못 돌려요. 반으로 자르거나 옮겨 보세요.', true);
  const now = list(), next = back ? JSON.parse(back.b) : [...now.filter(r => r !== p && !b.hit.includes(r)), b.q, ...b.fill], q = back ? back.p : b.q, K = new Set(next.map(r => r.join())), out = now.filter(r => !K.has(r.join())), had = new Set(now.map(r => r.join())), fresh = next.filter(r => !had.has(r.join()));
  mark(); if (stroke) stroke.marked = true; const t = out.map(pull).sort((a, b) => b.length-a.length)[0] || ''; flip = { k:room.id+step, a:JSON.stringify(next), b:old, p:[...p], q:[...q] }; lastP = q; rot = q[3] > q[2] ? 1 : 0;
  const key = step === 'low' ? 'low' : 'up'; L[key] = next; stage.ghost(null); refresh(); const mine = L, sp = fresh.filter(r => r[2] !== r[3] && r[2]*r[3] === q[2]*q[3]); L[key] = next.filter(r => !sp.includes(r)); refresh(false); L[key] = next; stage.twist(sp, key, () => { if (L === mine) refresh(false); });
  say(`${nm}을 ${rot ? '세로로' : '가로로'} 돌렸어요.${b && b.hit.length && b.fill.some(r => r[2]*r[3] < 8) ? ' 옆 판은 맞게 잘라 다시 놓았어요.' : ''}${t ? ' '+t : ''}`); }
function turnBtn(){ hush(); if (picked()) return turnSel(); if (step !== 'low' && step !== 'up') setStep('low'); if (held) return turnPiece(); free(); if (kinds()[size[step]][3]) size[step] = 0;
  if (!list().some(p => !p[4])) return turnPiece(); tool = 'turn'; const p = list().find(q => same(q, lastP)); refresh(); if (p) turnAt(p); }
function turnPiece(){ rot = rot ? 0 : 1; if (held) held = [held[0], held[1], held[3], held[2], ...held.slice(4)]; if (!held) tool = 'put'; free(); tools();
  const [w, h, t] = held ? held.slice(2) : dims(), way = h > w ? '세로로' : '가로로'; if (t) return say('터미널은 분배기에 맞춰 저절로 방향이 잡혀요.'); if (w === h) return say('네모난 판이라 돌려도 똑같아요.');
  const b = lastF || { x:(room.box ? room.box.cx : 0)*1000, z:(room.box ? room.box.cz : 0)*1000 }; let best = null; for (const [i, j] of grid.cells) { const p = [i, j, w, h], d = Math.hypot(grid.cx(i)-b.x, grid.cy(j)-b.z); if ((!best || d < best[0]) && !why(p)) best = [d, p]; }
  if (!best) return say(`${way} 돌렸어요. 빈 자리가 없으니 한 장 빼고 놓으세요.`); stage.ghost({ piece:best[1], kind:step, ok:true }); say(`${way} 돌렸어요. 놓을 자리를 누르세요.`); }
function propose(style, fix){ if (!L.dev[wt]) return say(`${HEAD[wt]}부터 벽에 걸어 주세요.`, true); const keep = L.loops.filter(l => l.t !== wt), used = new Set(keep.flatMap(l => l.nodes.map(n => key(...n)))), tm = wt === 'water' && !theTerm() && !L.loops.length && lowSet().size && termSpot(grid, L.dev.water) ? (mark(), putTerm()) : '', can = new Set([...runSet()].filter(k => !used.has(k))); if (!lowSet().size) return say('하판부터 깔아 주세요.', true); if (keep.length && can.size < 30) return say(`${NAME[keep[0].t]}이 홈을 다 쓰고 있어요. 한쪽을 걷으면 같이 깔 수 있어요.`, true);
  if (half && fix == null && !keep.length) { const d = L.dev[wt], d2 = L.dev[wt === 'water' ? 'elec' : 'water'], lx = grid.nx > grid.ny ? 0 : 1, pos = (q, a) => a ? (q.z-grid.oy)/P : (q.x-grid.ox)/P, midOf = a => { const v = [...can].map(k => +k.split(',')[a]).sort((x, y) => x-y); return v[v.length >> 1]; }, apart = a => d2 && (pos(d, a) < midOf(a)) !== (pos(d2, a) < midOf(a)), ax = !apart(lx) && apart(1-lx) ? 1-lx : lx, mid = midOf(ax), at = pos(d, ax); // 다른 쪽 기기 앞은 비워 둔다
    if (d2 && !apart(lx) && !apart(1-lx)) { const near = k => { const [i, j] = k.split(',').map(Number), x = grid.cx(i), z = grid.cy(j); return Math.hypot(x-d.x, z-d.z)-Math.hypot(x-d2.x, z-d2.z); }, v = [...can].sort((a, b) => near(a)-near(b)); v.slice(v.length >> 1).forEach(k => can.delete(k)); } // 두 기기가 한쪽에 몰려 있으면 가까운 쪽끼리 나눈다
    else for (const k of [...can]) if ((+k.split(',')[ax] < mid) !== (at < mid)) can.delete(k); }
  const r = bestWire(grid, can, { ...devOf(wt), fix:fix || 0 }, wt, style, wt === 'water' ? [...termSet()] : []); if ((r.err || r.hard) && fix && wt === 'elec' && needN('elec') > fix) return say(`전열선은 한 줄이 120m까지라 이 방은 ${fix}라인으로 못 깔아요. ${needN('elec')}라인이 알맞아요.`, true); if (r.err || r.hard) return say(r.err || '이 자리에서는 실수 없이 짤 길이 없어요. '+HEAD[wt]+'를 옮겨 주세요.', true); mark(); const lid = L.up.length && fix == null ? above('wire', new Set(grid.mask)) : ''; L.loops = [...keep, ...r.loops.map(nodes => ({ t:wt, nodes, closed:true }))]; open = -1; orderLines(); if (fix != null) { L.rec = [...new Set([...(L.rec || []), 'wire'])]; if (!keep.length) recR = { ...r, t:wt, moved:false, L:{ ...L } }; } refresh();
  if (fix && (r.over || wt === 'elec' && r.cold > 8)) return say(`${r.loops.length}라인으로 바꿨어요. ${r.len.map(v => f1(v)+'m').join(', ')}. ${wt === 'water' ? '한 라인 한도(90m, 13㎡)를 넘어서 끝 쪽이 덜 따뜻할 수 있어요.' : `전열선은 120m가 가장 길어서 ${r.cold}칸은 안 닿아요.`}${needN(wt) > fix ? ` 이 방은 ${needN(wt)}라인이 알맞아요.` : ''}`);
  const m = r.loops.length > 1 ? `${r.loops.length}줄, ${r.len.map(v => f1(v)+'m').join(', ')}예요.` : `한 줄, ${f1(r.len[0])}m예요.`, sw = r.style !== style ? `${style === 'spiral' ? '뺑뺑이' : '지그재그'}는 식는 데가 생겨서 ${r.style === 'spiral' ? '뺑뺑이' : '지그재그'}로 짰어요. ` : ''; say(sw+m+(r.bad ? ` ${r.cold ? `${r.cold}칸은 줄이 안 닿아요.` : '롤에서 3m 넘게 남아요.'} ${HEAD[wt]}를 옮기면 나아질 수 있어요.` : ' 끊기거나 식는 데 없이 맞췄어요.')+(lid ? ' '+lid : '')); }
const view = v => { cam = v; if (v === 'site' && step === 'room') { hand = true; } stage.look(v); stage.hand(hand); tools(); refresh(); };
$('cams').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.v !== cam) { view(b.dataset.v); if (cam !== 'site') say('한 번 더 누르면 보는 방향이 돌아가요.'); return; } hand = true; stage.hand(true); drop(); stage.ghost(null); stage.spin(Math.PI/4); hush(); refresh(); };
$('pad').addEventListener('pointerdown', e => { const b = e.target.closest('[data-w]'); if (b) walkV = b.dataset.w.split(',').map(Number); }); for (const n of ['pointerup','pointercancel']) addEventListener(n, () => { walkV = [0, 0]; });
$('pad').onclick = e => { const b = e.target.closest('[data-w]'); if (b && !e.detail) { const [f, s] = b.dataset.w.split(',').map(Number); stage.walk(f*.4, s*.4); } };
$('undo').onclick = () => { hush(); held = from = was = null; back(hist, futr); }; $('redo').onclick = () => { hush(); drop(); back(futr, hist); };
$('sheetBtn').onclick = () => { const o = $('side').classList.toggle('open'); $('sheetBtn').setAttribute('aria-expanded', o); };
$('side').onclick = e => { if (e.target.closest('#cutB')) return openCut(); const b = e.target.closest('[data-see]'); if (!b) return; const k = b.dataset.see; inspecting = true; $('side').classList.remove('open'); stage.ghost(null); stage.hand(true); stage.inspect(k, INFO[k][2]); $('iT').textContent = INFO[k][0]; $('iP').textContent = INFO[k][1]; $('insp').hidden = false; $('cams').hidden = $('pad').hidden = $('tip').hidden = true; };
$('iX').onclick = () => { inspecting = false; stage.inspect(null); stage.hand(hand); $('insp').hidden = true; $('cams').hidden = $('tip').hidden = false; tools(); };
cv.addEventListener('pointerdown', () => $('side').classList.remove('open'));
const KW = { w:[1,0], s:[-1,0], a:[0,-1], d:[0,1], ArrowUp:[1,0], ArrowDown:[-1,0], ArrowLeft:[0,-1], ArrowRight:[0,1] };
addEventListener('keydown', e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || $('dlg').open || document.querySelector('dialog[open]') || $('app').inert) return; const k = e.key.toLowerCase(); if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); (e.shiftKey ? $('redo') : $('undo')).click(); } else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); $('redo').click(); } else if (k === 'r' && !e.ctrlKey && !e.metaKey) picked() ? turnSel() : turnPiece(); else if ((k === 'delete' || k === 'backspace') && picked()) { e.preventDefault(); dropSel(); } else if (k === 'escape' && tool === 'sel') { if (held) { drop(); stage.ghost(null); refresh(); } else choose(null); } else if (cam === 'site' && (KW[e.key] || KW[k]) && e.target.tagName !== 'BUTTON') { e.preventDefault(); walkV = KW[e.key] || KW[k]; } });
addEventListener('keyup', () => { walkV = [0, 0]; });

// ── 처음 화면 ──
const still = matchMedia('(prefers-reduced-motion: reduce)'); // 햇빛 드는 거실 영상. 처음 화면이 보일 때만 돌린다
function flowOn(){ const v = $('sky'); v.muted = true; if ($('home').hidden || still.matches) v.pause(); else v.play().catch(() => {}); }
new MutationObserver(flowOn).observe($('home'), { attributes:true, attributeFilter:['hidden'] }); still.addEventListener('change', flowOn);
const pick = () => { rooms(); $('dlg').showModal(); }; $('roomBtn').onclick = pick; $('dX').onclick = () => $('dlg').close(); $('trX').onclick = () => $('trD').close();
$('rooms').onclick = e => { const b = e.target.closest('[data-r]'); if (b) { $('dlg').close(); enter(b.dataset.r); save(); } };
const wait = ms => new Promise(r => setTimeout(r, ms)), msg = t => { $('homeM').textContent = t; };
let resume = false; // 이어서 할 방이 있나
function home(){ if (inspecting) $('iX').click(); drop(); $('dlg').close(); msg(''); $('file').value = ''; $('goOn').hidden = !resume; $('goOn').textContent = room ? `깔던 ${room.name} 이어서 하기` : ''; $('load').hidden = true; $('home').hidden = false; $('app').inert = true; drillMenu(); flowOn(); }
function leave(){ $('home').hidden = $('load').hidden = true; $('app').inert = false; resume = true; }
$('cX').onclick = () => $('cutD').close(); $('cutB2').onclick = e => { const b = e.target.closest('[data-all]'); if (b) { cutAll = !!b.dataset.all; cutView(); } const jn = e.target.closest('[data-join]'); if (jn) { S.roll = { ...roll(), j:jn.dataset.join ? 1 : 0 }; refresh(); cutView(); } if (e.target.closest('[data-turn]')) { turnIns(); cutView(); } };
$('rollF').oninput = $('rollF').onsubmit = e => { e.preventDefault(); const w = Math.round(parseFloat($('rw').value)*10), r = Math.round(parseFloat($('rl').value)*1000), ok = w >= 300 && w <= 3000 && r >= 2000 && r <= 200000; $('rM').textContent = ok ? '' : '폭은 30cm에서 300cm, 길이는 2m에서 200m까지 돼요.'; if (ok) { setRoll(w, r); cutView(); } };
$('dNew').onclick = home; $('goOn').onclick = leave; $('goEx').onclick = () => { if (!ready) return; const h = S.rooms.find(r => r.id === 'h4'); if (room?.src !== 'house') enter(h.id); leave(); save(); };
async function stepTo(t, p){ $('loadP').textContent = t; const c = $('loadG').querySelector('.p'); c ? c.setAttribute('stroke-dasharray', p+' 100') : $('loadG').innerHTML = ring(p/100, 2.4); await wait(60); }
function preview(cad, res, polys){ // 읽은 도면을 그대로 보여 주고 찾은 방을 칠한다
  const c = $('loadC'), g = c.getContext('2d'), css = getComputedStyle(document.body); g.clearRect(0, 0, c.width, c.height); const co = Math.cos(res?.th || 0), si = Math.sin(res?.th || 0), ox = res?.off?.[0] || 0, oy = res?.off?.[1] || 0, seg = (cad ? wallSegs(cad) : []).map(s => [s[0]*co-s[1]*si-ox, s[0]*si+s[1]*co-oy, s[2]*co-s[3]*si-ox, s[2]*si+s[3]*co-oy]);
  let xs = polys ? polys.flat().map(p => p[0]) : seg.flatMap(s => [s[0], s[2]]), ys = polys ? polys.flat().map(p => p[1]) : seg.flatMap(s => [s[1], s[3]]); if (!xs.length) return; xs.sort((a, b) => a-b); ys.sort((a, b) => a-b); const q = (a, f) => a[Math.floor((a.length-1)*f)], x0 = q(xs, polys ? 0 : .01), x1 = q(xs, polys ? 1 : .99), y0 = q(ys, polys ? 0 : .01), y1 = q(ys, polys ? 1 : .99), k = Math.min(1010/(x1-x0 || 1), 1010/(y1-y0 || 1)), X = v => 520+(v-(x0+x1)/2)*k, Y = v => 520+(v-(y0+y1)/2)*k;
  if (polys) { g.fillStyle = '#ff9db3'; for (const p of polys) { g.beginPath(); p.forEach(q => g.lineTo(X(q[0]), Y(q[1]))); g.closePath(); g.fill(); } } g.strokeStyle = css.color; g.lineWidth = 2.2; g.beginPath(); for (const s of seg) { g.moveTo(X(s[0]), Y(s[1])); g.lineTo(X(s[2]), Y(s[3])); } if (!seg.length && polys) for (const p of polys) { g.lineWidth = 10; p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); g.closePath(); } g.stroke(); }
let busy = false, ready = false;
async function form(job){ // 형성 중 화면을 띄우고 일을 한 뒤 현장을 연다
  if (busy) return; busy = true; msg(''); $('home').hidden = true; $('load').hidden = false; $('app').inert = true; $('loadC').getContext('2d').clearRect(0, 0, 1040, 1040); $('loadG').innerHTML = ''; const t0 = performance.now();
  try { await stepTo('현장을 준비하고 있어요', 6); while (!ready) await wait(80); const r = await job(); await stepTo('벽과 바닥을 세우고 있어요', 88); setCam('orbit'); step = 'room'; enter(r.id); setStep('room'); await stepTo('다 됐어요', 100); await wait(Math.max(350, 1700-(performance.now()-t0))); leave(); save(); return r; }
  catch (e) { home(); if (e.trace) trace(e.trace); else msg(e.say || '이 파일은 못 읽었어요. 캐드에서 DXF로 다시 저장해서 넣어 보세요.'); }
  finally { busy = false; } }
const setCam = v => { cam = v; }, stop = o => { throw o; };
const setWalls = (w, h) => h < 1100 || w < 1400 ? [] : [{ e:2, t:.8, w:900, k:'door' }, { e:0, t:.5, w:Math.min(1500, w*.5), k:'win' }];
const mLen = v => `${Math.round(v/10).toLocaleString('ko-KR')}cm`;
$('sizeF').onsubmit = async e => { e.preventDefault(); const v = $('sizeI').value, z = readSizes(v); if (!z.length || z.some(q => !q.ok)) return msg(z.length ? '한 변은 90cm부터 30m까지 돼요.' : '"가로 300 세로 330"처럼 적어 주세요. 센치로 읽어요.');
  const r = await form(async () => { preview(null, null, z.map((q, i) => { const x = z.slice(0, i).reduce((s, a) => s+a.w+400, 0); return [[x, 0],[x+q.w, 0],[x+q.w, q.h],[x, q.h]]; })); await stepTo(z.map(q => `${q.name || '방'} ${mLen(q.w)} × ${mLen(q.h)}`).join(', '), 50); const made = z.map(q => add(q.name || '새 방', [[0,0],[q.w,0],[q.w,q.h],[0,q.h]], 'own', { open:setWalls(q.w, q.h) })); return made[0]; });
  if (r) { $('sizeI').value = ''; say(z.length > 1 ? `방 ${z.length}개를 만들었어요. 왼쪽 위 방 이름을 누르면 바꿀 수 있어요.` : `가로 ${mLen(z[0].w)}, 세로 ${mLen(z[0].h)} 현장이에요.`); } };
async function take(f){ if (!f) return; const n = f.name.normalize('NFC'), cadFile = /\.(dwg|dxf)$/i.test(n);
  if (/\.pdf$/i.test(n)) return msg('PDF는 아직 못 읽어요. 캐드 파일(DWG)이나 그림으로 넣어 주세요.'); if (!cadFile && !f.type.startsWith('image/')) return msg('캐드 파일(DWG, DXF)이나 도면 그림을 넣어 주세요.');
  if (!cadFile) return picture(f); let found = 0;
  const r = await form(async () => { await stepTo('도면을 읽고 있어요', 20); const cad = await openCad(await f.arrayBuffer(), n); if (!cad.segs.length) stop({ say:'도면에서 선을 못 찾았어요. 다른 파일을 넣어 주세요.' }); preview(cad); await stepTo('방을 찾고 있어요', 50); await wait(350); const res = findRooms(cad);
    if (!res.rooms.length) { const k = sketch(cad); stop(k ? { trace:{ c:k.c, mm:1/k.k } } : { say:res.why }); } found = res.rooms.length; preview(cad, res, res.rooms.map(q => q.poly)); await stepTo(`방 ${found}개를 찾았어요`, 75); await wait(700);
    const plan = n.replace(/\.[^.]+$/, ''), used = q => q.L.low.length || q.L.loops.length || q.L.ins.length, same = (a, b) => a.name === b.name && JSON.stringify(a.poly) === JSON.stringify(b.poly); S.rooms = S.rooms.filter(q => q.plan !== plan || used(q)); // 같은 도면을 다시 넣으면 깔던 방은 남긴다
    return res.rooms.map(q => S.rooms.find(o => o.plan === plan && same(o, q)) || add(q.name, q.poly, 'own', { open:q.open, plan }))[0]; });
  if (r) say(found > 1 ? `방 ${found}개를 찾아서 ${r.name}부터 열었어요. 방은 왼쪽 위에서 바꿔요.` : `${r.name} 현장이에요.`); }
$('file').onchange = e => { const f = e.target.files[0]; take(f); e.target.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); $('home').classList.add('over'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) $('home').classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); $('home').classList.remove('over'); if (!$('home').hidden) take(e.dataTransfer.files[0]); });
// 그림 도면과, 방을 못 가려낸 캐드는 모서리를 눌러 만든다
let tr = null;
async function picture(f){ let b; try { b = await createImageBitmap(f); } catch (e) { return msg('이 그림은 열 수 없어요. JPG나 PNG로 넣어 주세요.'); } const s = Math.min(1, 1800/Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width*s; c.height = b.height*s; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); trace({ c }); }
function trace({ c, mm }){ tr = { w:c.width, h:c.height, u:c.toDataURL('image/jpeg', .88), p:[], mm }; $('trL').hidden = !!mm; $('trN').value = $('trL').value = ''; drawTr(); $('trD').showModal(); }
function drawTr(){ const { w, h, p, mm } = tr, r = w/110; $('trace').innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="도면"><image href="${tr.u}" width="${w}" height="${h}"/>${p.length ? `<polygon points="${p.map(q => q.join()).join(' ')}" fill="#ff9db366" stroke="#e23a66" stroke-width="${r*.4}"/>` : ''}${p.length > 1 && !mm ? `<line x1="${p[0][0]}" y1="${p[0][1]}" x2="${p[1][0]}" y2="${p[1][1]}" stroke="#1f6dff" stroke-width="${r*.7}"/>` : ''}${p.map((q, i) => `<circle cx="${q[0]}" cy="${q[1]}" r="${r}" fill="${i < 2 && !mm ? '#1f6dff' : '#e23a66'}"/>`).join('')}</svg>`; $('trM').textContent = mm ? (p.length < 3 ? '방을 저절로 못 가려냈어요. 깔 방의 모서리를 차례로 눌러 주세요. 크기는 캐드에서 읽었어요.' : '다 눌렀으면 만들기를 누르세요.') : p.length < 2 ? '깔 방의 모서리를 차례로 누르세요. 처음 두 점이 첫 번째 벽이에요.' : p.length < 3 ? '파란 줄이 첫 번째 벽이에요. 계속 눌러 주세요.' : '다 눌렀으면 파란 벽의 실제 길이를 적고 만드세요.'; }
$('trace').onclick = e => { if (!tr) return; const s = $('trace').querySelector('svg').getBoundingClientRect(); let x = (e.clientX-s.left)/s.width*tr.w, y = (e.clientY-s.top)/s.height*tr.h; const near = tr.w/(tr.mm ? 120 : 45); for (const q of [tr.p.at(-1), tr.p[0]]) if (q) { if (Math.abs(q[0]-x) < near) x = q[0]; if (Math.abs(q[1]-y) < near) y = q[1]; } if (tr.p.some(q => Math.hypot(q[0]-x, q[1]-y) < 3)) return; tr.p.push([x, y]); drawTr(); };
$('trU').onclick = () => { if (tr) { tr.p.pop(); drawTr(); } };
$('trF').onsubmit = async e => { e.preventDefault(); if (!tr || tr.p.length < 3) return void ($('trM').textContent = '모서리를 세 곳 넘게 눌러 주세요.'); let k = tr.mm; if (!k) { const v = $('trL').value, n = parseFloat(v), l = n*(/mm|밀리/i.test(v) ? 1 : /cm|센/i.test(v) ? 10 : /m|미/i.test(v) ? 1000 : n >= 1000 ? 1 : n >= 30 ? 10 : 1000); if (!(l >= 500 && l <= 40000)) return void ($('trM').textContent = '파란 벽의 실제 길이를 센치로 적어 주세요.'); k = l/Math.hypot(tr.p[1][0]-tr.p[0][0], tr.p[1][1]-tr.p[0][1]); }
  const x0 = Math.min(...tr.p.map(q => q[0])), y0 = Math.min(...tr.p.map(q => q[1])), poly = tr.p.map(q => [Math.round((q[0]-x0)*k), Math.round((q[1]-y0)*k)]), a = polyArea(poly)/1e6; if (a < .8 || a > 600) return void ($('trM').textContent = `넓이가 ${f1(a)}㎡로 나와요. ${tr.mm ? '모서리를 다시 눌러 주세요.' : '벽 길이를 다시 봐 주세요.'}`);
  const name = $('trN').value.trim() || '도면 방'; tr = null; $('trD').close(); const r = await form(async () => { preview(null, null, [poly]); await stepTo('방 모양을 만들고 있어요', 50); return add(name, poly, 'own'); }); if (r) say(`${r.name} 현장이에요. 넓이는 ${f1(a)}㎡예요.`); };

// ── 시작 ──
const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }, bg = () => stage.bg(dark() ? '#151517' : '#dedbd5'); bg();
const mo = new MutationObserver(bg); mo.observe(document.documentElement, { attributes:true, attributeFilter:['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', bg);
async function start(d){
  house = await (await fetch('house.json')).json();
  let o = d && d.S; if (!o) try { o = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (o && o.rooms?.length) S = o;
  house.rooms.forEach((h, i) => { const id = 'h'+i, r = S.rooms.find(q => q.id === id); if (r) r.poly = h.poly; else S.rooms.splice(i, 0, { id, name:h.name, poly:h.poly, src:'house', open:[], L:blank(), free:h.free }); });
  LOWS.forEach((p, i) => { thumbs['low'+i] = stage.shoot(stage.product(p[3] ? 'term' : 'low', p[0], p[1]), 124, 92); }); UPS.forEach((p, i) => { thumbs['up'+i] = stage.shoot(stage.product(p[3] ? 'termup' : 'up', p[0], p[1]), 124, 92); }); thumbs.devwater = stage.shoot(stage.product('devwater'), 124, 92); thumbs.develec = stage.shoot(stage.product('devface'), 124, 92); thumbs.devboiler = stage.shoot(stage.product('devboilface'), 124, 92);
  Object.keys(INFO).forEach(k => { try { pics[k] = stage.shoot(stage.product(k === 'develec' ? 'devface' : k === 'devboiler' ? 'devboilface' : k, 4, 2), 124, 92); } catch (e) {} });
  const first = !S.cur; if (first) { S.cur = 'h4'; const r = S.rooms.find(q => q.id === S.cur), g = makeGrid(r.poly); r.L.low = []; room = r; L = r.L; grid = g; ensureDev(); const d = L.dev.water, s = d && termSpot(g, d); if (s) { const near = p => Math.hypot(p[0]+p[2]/2-s[0]-s[2]/2, p[1]+p[3]/2-s[1]-s[3]/2); r.L.low = [s, ...autoLower(g, [s]).filter(p => near(p) < 9)]; } }
  resume = !first && S.rooms.some(r => r.L.low.length || r.L.loops.length || r.L.ins.length); enter(S.cur); stage.hand(false); ready = true; if (d?.S && !d.home) leave(); else if (!busy) { const t = $('file').files[0]; home(); if (t) take(t); } stage.loadHouse(house.glb).catch(() => say('집 모양을 못 불러왔어요. 바닥에는 깔 수 있어요.', true));
  self.claude?.hot?.snapshot?.(() => ({ S:pack(), home:!$('home').hidden }));
}
window.__sim = { stage, frame, faults, bestPlan, tally, score, using, finishDrill, pull, turnAt, turnPlan, get tool(){ return tool; }, get held(){ return held; }, get sel(){ return sel; }, get room(){ return room; }, get L(){ return L; }, get grid(){ return grid; }, enter, setStep, take, get S(){ return S; } }; // 확인용
const run = d => start(d || {}).catch(e => { home(); msg('현장을 못 열었어요. 새로 고침해 주세요. '+e.message); });
self.claude?.hot?.ready ? self.claude.hot.ready(run) : run(self.claude?.hot?.data);
