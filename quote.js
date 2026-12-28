// 받은 견적 글 읽기: 방 크기, 자재 수량, 가격을 나눈다. 모르는 줄은 버리지 않고 miss에 남긴다
import { readSizes } from './plan.js';
import { ROLLS } from './core.js';

export const QN = { low:'차콜 하판', up:'차콜 상판', ins:'단열 시트', water:'온수 배관', elec:'전열선', tlow:'터미널 하판', tup:'터미널 상판', dwater:'분배기', delec:'온도조절기', boiler:'에스로 보일러', etc:'시공비와 그 밖의 비용' };
export const QU = { low:['박스', '장'], up:['박스', '장'], ins:['헤베', 'm', '롤'], water:['m', ...ROLLS.water.map(String)], elec:['m', ...ROLLS.elec.map(String)], tlow:['장'], tup:['장'], dwater:['개'], delec:['개'], boiler:['대'], etc:[''] };
const BOX = { low:9, up:36 }, M2 = { low:.606*.303, up:.303*.303 }, WIRE = k => k === 'water' || k === 'elec';
const WORDS = [['tlow', '(?:터미널|분배기)\\s*(?:용\\s*)?하판'], ['tup', '(?:터미널|분배기)\\s*(?:용\\s*)?상판'], ['etc', '시공|인건비|노무비?|설치|운반|배송|운임|택배|철거|출장|잡비|부자재|기타|폐기물|본드|테이프'], ['low', '하판|하부\\s*판'], ['up', '상판|상부\\s*판'], ['ins', '단열\\s*(?:시트|재|지|필름)|은박\\s*(?:시트|지)?|열반사\\S*|시트'], ['elec', '전열\\s*선|발열\\s*선|열선|히팅\\s*케이블|전기\\s*선'], ['delec', '(?:온도\\s*)?조절기|컨트롤러'], ['boiler', '보일러'], ['dwater', '분배기'], ['water', '온수\\s*(?:배관|선|관|파이프|호스)|배관|파이프|엑셀|호스']];
const KEY = new RegExp(WORDS.map(([, r]) => `(${r})`).join('|'), 'g');
const TOT = /합계|총\s*액|총\s*금액|총\s*계|견적\s*금액|견적가|공급\s*가액?|부가\s*세|부가가치세|VAT|소계|총(?=\s*[\d₩])/gi;
const UN = '박스|box|bx|장|매|롤|roll|미터|m2|m²|㎡|헤베|평|m(?![a-z²2])|개|ea|대|세트|set|식|명|인|일|품|조', num = s => +s.replace(/,/g, '');
const unit = s => { s = (s || '').toLowerCase(); return /^(박스|box|bx)$/.test(s) ? '박스' : /^(장|매)$/.test(s) ? '장' : /^(롤|roll)$/.test(s) ? '롤' : /^(m|미터)$/.test(s) ? 'm' : /^(m2|m²|㎡|헤베)$/.test(s) ? '㎡' : /^(개|ea|세트|set|식|조)$/.test(s) ? '개' : s; };
const won = s => { let v = 0, m; const re = /(\d[\d,]*(?:\.\d+)?)\s*([억만천])?/g; while ((m = re.exec(s))) v += num(m[1])*({ 억:1e8, 만:1e4, 천:1e3 }[m[2]] || 1); return Math.round(v); };
const TOK = new RegExp(`((?:\\d[\\d,]*(?:\\.\\d+)?\\s*[억만천]\\s*)+(?:\\d[\\d,]*(?=\\s*원))?)\\s*원?|[₩￦]\\s*(\\d[\\d,]*)|(\\d[\\d,]*)\\s*원|(\\d[\\d,]*(?:\\.\\d+)?)\\s*(${UN})|(\\d[\\d,]*(?:\\.\\d+)?)`, 'gi');
const NOISE = [/\d{2,4}\s*[-./년]\s*\d{1,2}\s*[-./월]\s*\d{1,2}(?!\d)\s*일?/g, /\d{2,3}[-)]\s*\d{3,4}\s*-\s*\d{4}/g, /\d{3}-\d{2}-\d{5}/g, /\d+(?:\.\d+)?\s*%/g];
const clean = s => NOISE.reduce((t, r) => t.replace(r, ' '), s);

function tokens(s){ const T = []; for (const m of s.matchAll(TOK)) { const from = T.length ? T.at(-1).to : 0, t = { pre:s.slice(from, m.index), to:m.index+m[0].length, post:s.slice(m.index+m[0].length) };
    if (m[1] || m[2] || m[3]) T.push({ ...t, t:'M', v:won(m[1] || m[2] || m[3]) }); else if (m[4]) T.push({ ...t, t:'Q', v:num(m[4]), u:unit(m[5]) }); else T.push({ ...t, t:'N', v:num(m[6]), c:/,/.test(m[6]) }); } return T; }

function item(k, seg){ // 자재 한 가지의 수량과 가격
  let s = clean(seg).replace(/\d+\s*(?:장|매)\s*(?:입\s*)?\/\s*(?:1\s*)?박스/g, ' ').replace(/\(?\s*1\s*박스\s*(?:당|에|=|:)?\s*\d+\s*(?:장|매)(?:\s*입)?\s*\)?/g, ' ');
  s = s.replace(/\d+(?:\.\d+)?\s*(?:mm|cm|m)\s*[x×*]\s*\d+(?:\.\d+)?\s*(?:mm|cm|m)(?![a-z])/gi, ' ').replace(/\d+(?:\.\d+)?\s*(?:[x×*]\s*\d+(?:\.\d+)?\s*){2,}(?:mm|cm|t)?/gi, ' ').replace(/(\d+(?:\.\d+)?)\s*(mm|cm)?\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(mm|cm)?(?!\s*[\d,.=]|\s*원|\s*만)/gi, (a, p, u, q, w) => u || w || +p >= 100 && +q >= 100 && +p <= 3000 && +q <= 3000 ? ' ' : a).replace(/\d+(?:\.\d+)?\s*(?:mm|cm|kw|kg|w|t|파이)(?![a-z가-힣])/gi, ' ');
  s = s.replace(/^\s*(?:\(?\d{1,2}[.)]|[①-⑳])\s*(?=\D)/, ' ').replace(new RegExp(`^\\s*\\d{1,2}(?:\\t+|\\s+)(?!\\s|${UN}|[\\d₩])`, 'i'), ' ');
  let T = tokens(s), q = null, u = null, p = null, t = null, pu = null, spec = null, guess = false; const note = [], money = x => x.t === 'M' || x.t === 'N' && (x.c || x.v >= 1000);
  T.forEach((x, i) => { if (!money(x)) return; const a = x.pre.match(new RegExp(`(${UN})\\s*(?:당|에|마다)\\s*(?:단가|가격)?\\s*[:=]?\\s*$`, 'i')), b = x.post.match(new RegExp(`^\\s*(?:원\\s*)?/\\s*(${UN})`, 'i')), l = T[i-1];
    if (a) { x.per = unit(a[1]); } else if (b) x.per = unit(b[1]); else if (l?.t === 'Q' && l.v === 1 && /^\s*(?:당|에|마다|=|:|가격|단가|값|은|는|이|가|\s)*$/.test(x.pre)) { x.per = l.u; l.one = true; } else if (/단가|@|개당/.test(x.pre)) x.per = '*';
    if (/[x×*]\s*[₩￦]?\s*$/.test(x.pre) && l && !money(l)) x.mul = true; if (!x.per && (/합계|금액|총|=|합쳐|모두|전부|계\s*:?\s*$/.test(x.pre) || l?.t === 'Q' && l.v > 1 && /^\s*에\s*$/.test(x.pre))) x.sum = true; });
  if (WIRE(k) || k === 'ins') { const r = T.find(x => x.t === 'Q' && x.u === '롤' && !x.one) || T.find(x => x.t === 'Q' && x.u === '개' && !x.one) || T.find(x => x.t === 'Q' && x.u === '롤'), m = T.find(x => x.t === 'Q' && x.u === 'm' && x !== r && !x.one && (r || /^\s*(?:롤|roll|짜리)/i.test(x.post))); if (m) { spec = m.v; T = T.filter(x => x !== m); if (r) r.u = '롤'; else T.forEach(x => { if (x.per === '*' ) x.per = '롤'; }); if (!r) u = '롤'; } else if (r?.u === '개') r.u = '롤'; }
  let Q = T.filter(x => x.t === 'Q' && !x.one), A = T.filter(money); const pickQ = Q.find(x => (QU[k] || []).includes(x.u) || x.u === '롤') || Q[0] || (M2[k] ? null : T.find(x => x.one && x.u !== 'm')) || null;
  let tri = null; for (const c of A) for (const b of A) for (const a of T) if (!tri && a !== b && b !== c && a !== c && T.indexOf(a) < T.indexOf(c) && T.indexOf(b) < T.indexOf(c) && a.v > 0 && a.v <= 5000 && a.t !== 'M' && b.v >= 100 && Math.abs(a.v*b.v-c.v) <= Math.max(1, c.v*.002) && (a.v !== 1 || !pickQ || pickQ === a)) tri = [a, b, c];
  const word = s.match(new RegExp(`(?:^|[\\s(\\t])(${UN})(?=[\\s)\\t]|$)`, 'i'));
  if (tri) { q = tri[0].v; u = tri[0].u || pickQ?.u || u || (word && unit(word[1])); p = tri[1].v; t = tri[2].v; pu = null; }
  else { const n = pickQ || T.find(x => x.t === 'N' && !money(x)); if (n) { q = n.v; u = n.u || u || (word && unit(word[1])); }
    const per = A.find(x => x.per), mul = A.find(x => x.mul), sum = A.find(x => x.sum), rest = A.filter(x => x !== per && x !== mul && x !== sum);
    if (per) { p = per.v; pu = per.per === '*' ? null : per.per; } else if (mul) p = mul.v; if (sum) t = sum.v; if (p == null && t != null && rest.length) p = rest.shift().v; else if (p != null && t == null && rest.length) t = rest.at(-1).v; else if (p == null && t == null && rest.length) { p = rest[0].v; if (rest.length > 1) t = rest.at(-1).v; else guess = q > 1; } }
  if (k === 'etc') { const v = t ?? (p != null && q && (A.some(x => x.mul) || pu && pu !== '평' && pu !== '㎡' && pu !== 'm') ? p*q : pu && /평|㎡|m/.test(pu) ? null : p); return v ? { k, q:1, u:'', p:v } : null; }
  if (q == null && p == null && t == null) return null;
  if (!u && pu) u = pu;
  if (M2[k]) { if (u === '㎡' || u === '평') { const f = (u === '평' ? 3.3058 : 1)/M2[k]; note.push(`${q}${u}를 장수로 바꿨어요`); if (q != null) q = Math.ceil(q*f); if (p != null && (!pu || pu === u)) { p /= f; pu = null; } u = '장'; } if (pu === '장' && u === '박스') { p *= BOX[k]; note.push('1장 값을 1박스 값으로 바꿨어요'); } else if (pu === '박스' && u === '장') { p /= BOX[k]; note.push('1박스 값을 1장 값으로 바꿨어요'); } if (u === '개') u = '장'; if (u !== '박스' && u !== '장') { if (q != null) note.push('단위가 없어서 박스로 봤어요'); u = '박스'; } }
  else if (k === 'ins') { if (u === '평') { note.push(`${q ?? 1}평을 헤베로 바꿨어요`); if (q != null) q = Math.round(q*33.058)/10; if (p != null && (!pu || pu === '평')) p /= 3.3058; u = '㎡'; } u = u === '㎡' ? '헤베' : u === '롤' ? u : 'm'; }
  else if (WIRE(k)) { if (u === '롤' || spec) { if (pu === 'm' && spec && p != null) p *= spec; if (!spec) { u = '?'; } else if (ROLLS[k].includes(spec)) u = String(spec); else { note.push(`${spec}m 롤은 앱에 없어서 m로 바꿨어요`); if (q != null) q *= spec; if (p != null) p /= spec; u = 'm'; } } else u = 'm'; }
  else u = QU[k][0];
  if (p == null && t != null && q) p = t/q; if (t != null && q && p != null && Math.abs(t-p*q) > Math.max(q, t*.005)) note.push(`적힌 금액은 ${t.toLocaleString('ko-KR')}원이에요. 곱한 값과 달라요`);
  return { k, q, u, p:p == null ? null : Math.round(p), ...(guess ? { guess:true } : {}), ...(note.length ? { note:note.join('. ') } : {}) }; }

const DN = '\\d+(?:\\.\\d+)?\\s*(?:mm|cm|㎝|m|밀리(?:미터)?|센치|센티(?:미터)?|미터)?', DIM = new RegExp(`(?:가로|폭)?\\s*:?\\s*${DN}\\s*(?:(?:x|×|\\*|곱하기)\\s*(?:세로)?|(?:에|,|/|\\s)*(?:세로|길이)\\s*:?)\\s*${DN}(?!\\s*[x×*]\\s*\\d)`, 'gi'), AREA = /(\d+(?:\.\d+)?)\s*(평|㎡|m2|m²|제곱\s*미터|헤베)/i;
const nameOf = s => s.replace(/^\s*(?:\(?\d{1,2}[.)]|[①-⑳]|[-*•·,/])\s*/, '').replace(/(?:방\s*)?(?:크기|치수|사이즈|규격|면적|평수|넓이)|가로|폭|약/g, ' ').replace(/[:：=()[\],/\t-]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/(은|는)$/, '').slice(0, 14);
function roomsIn(s){ const R = [], t = s.replace(/(^|[^\d.])(\d{1,2}),(\d{3})(?!\d)/g, '$1$2$3').replace(/(\d+)\s*(?:미터|m)\s*(\d{2})(?![\d.])\s*(?:센치|센티|cm)?(?!\s*(?:m|미|밀|평))/gi, (a, m, c) => `${+m*100+ +c}cm`); let at = 0;
  for (const m of t.matchAll(DIM)) { const z = readSizes(m[0].replace(/폭/g, '가로').replace(/길이/g, '세로').replace(/[:/]/g, ' '))[0]; if (!z || /^(303|606)$/.test(m[0].match(/\d+/)[0]) && /303|606/.test(m[0].replace(/^\D*\d+/, ''))) continue; if (z.ok) R.push({ name:nameOf(t.slice(at, m.index).replace(/\d+(?:\.\d+)?\s*(?:평|㎡|m2|m²)\)?/g, '')), w:z.w, h:z.h }); at = m.index+m[0].length; }
  if (R.length) return R; const a = t.match(AREA); if (!a || /당/.test(t.slice(a.index+a[0].length, a.index+a[0].length+2))) return R; const m2 = +a[1]*(a[2] === '평' ? 3.3058 : 1), w = Math.round(Math.sqrt(m2)*100)*10; if (m2 >= 1 && w <= 30000) R.push({ name:nameOf(t.slice(0, a.index)), w, h:w, area:`${a[1]}${a[2] === '평' ? '평' : '㎡'}` }); return R; }

function keysIn(s){ const A = []; for (const m of s.matchAll(KEY)) { const k = WORDS[m.slice(1).findIndex(Boolean)][0], o = { k, a:m.index, b:m.index+m[0].length }, l = A.at(-1); if (l && !/\d/.test(s.slice(l.b, o.a))) { l.k = l.k === 'etc' || k === 'etc' ? 'etc' : k; l.b = o.b; } else A.push(o); } return A; }
const cuts = s => [...s.matchAll(/,(?!\d{3}(?!\d))|[;+]|\s\/\s/g)].map(m => m.index);

export function readQuote(text){
  const out = { rooms:[], items:[], total:null, vat:null, miss:[] }, sums = []; let open = null, nm = '';
  const put = o => { const i = item(o.k, o.s); if (i) out.items.push(i); else if (/\d/.test(clean(o.s))) out.miss.push(o.s.trim()); }, flush = () => { if (open) put(open); open = null; };
  for (const raw of text.normalize('NFKC').replace(/m2(?![a-z\d])/gi, '㎡').split(/\n+/)) { const s = raw.replace(/[|│]/g, '\t').trim(); if (!s) continue; const K = keysIn(s), d = clean(s);
    if (!K.length && (d.match(TOT) || []).length) { flush(); const P = [...d.matchAll(TOT)]; let hit = false; P.forEach((m, i) => { const seg = d.slice(m.index+m[0].length, P[i+1]?.index ?? d.length), T = tokens(seg).filter(x => x.t === 'M' || x.t === 'N' && (x.c || x.v >= 1000)), vat = /부가|VAT/i.test(m[0]); if (vat && /별도/.test(seg)) out.vat = '별도'; if (vat && /포함/.test(seg)) out.vat = '포함'; if (T.length) { hit = true; sums.push([vat && !/포함/.test(seg) ? 'vat' : /공급|소계/.test(m[0]) ? 'net' : 'all', T.at(-1).v]); } }); if (!hit && /\d/.test(d) && !out.vat) out.miss.push(s); continue; }
    if (!K.length) { const R = roomsIn(d); if (R.length) { flush(); if (nm && !R[0].name) R[0].name = nm; nm = ''; out.rooms.push(...R); continue; }
      const left = d.replace(TOK, '').replace(/단가|금액|가격|수량|개당|당|마다|에|정|x|×|[*=:.,()/@₩\s-]/gi, ''); if (open && /\d/.test(d) && !left) { open.s += ' '+s; continue; } if (open && new RegExp(`^(${UN})$`, 'i').test(s)) { open.s += ' '+s+' '; continue; }
      if (/\d/.test(s)) { flush(); out.miss.push(s); } else if (!open) nm = s.length <= 12 ? nameOf(s) : ''; continue; }
    flush(); nm = ''; const B = [0], C = cuts(s); for (let i = 1; i < K.length; i++) { const c = C.filter(x => x >= K[i-1].b && x < K[i].a).at(-1), between = c != null && /\d/.test(s.slice(c, K[i].a)); B.push(c == null || between && !/\d/.test(s.slice(0, K[0].a)) ? K[i].a : c+1); } B.push(s.length);
    let head = s.slice(0, K[0].a); const R = roomsIn(clean(head)); if (R.length && !new RegExp(`^\\s*\\d+(?:\\.\\d+)?\\s*(?:평|㎡)\\s*$`).test(head)) { out.rooms.push(...R); B[0] = K[0].a; }
    K.forEach((k, i) => { const seg = s.slice(B[i], B[i+1]); if (k.k === 'etc') { const r = roomsIn(clean(seg)); if (r.length && !tokens(clean(seg)).some(x => x.t === 'M' || x.c)) { out.rooms.push(...r.map(q => ({ ...q, name:q.name.replace(/시공|설치/g, '').trim() }))); return; } } if (i < K.length-1) put({ k:k.k, s:seg }); else open = { k:k.k, s:seg }; }); }
  flush(); if (out.rooms.some(r => !r.area)) out.rooms = out.rooms.filter(r => !r.area || r.name);
  const all = sums.filter(x => x[0] === 'all').at(-1)?.[1], net = sums.filter(x => x[0] === 'net').at(-1)?.[1], vat = sums.filter(x => x[0] === 'vat').at(-1)?.[1]; out.total = all ?? (net != null ? net+(vat || 0) : null); if (vat && out.total && all !== net && out.items.length) out.vat ||= '포함';
  // 합계가 적혀 있으면 어림한 값이 1개 값인지 합친 값인지 합계로 가린다
  const G = out.items.filter(o => o.guess), base = out.items.filter(o => !o.guess).reduce((s, o) => s+(o.p || 0)*(o.q ?? 1), 0), fit = v => [out.total, net, net && net+(vat || 0)].some(t => t && (Math.abs(v-t) < 2 || Math.abs(v*1.1-t) < 2));
  if (G.length && G.length < 11 && out.total) { const ok = []; for (let b = 0; b < 1 << G.length; b++) if (fit(base+G.reduce((s, o, i) => s+(b >> i & 1 ? o.p : o.p*o.q), 0))) ok.push(b); if (ok.length === 1) G.forEach((o, i) => { if (ok[0] >> i & 1) o.p = Math.round(o.p/o.q*100)/100; delete o.guess; }); }
  return out; }
