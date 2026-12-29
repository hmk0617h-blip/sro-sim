// 방 사진 앱: 사진 → 바닥 찾기 → 적용 → 스르륵
import { createLay } from './lay.js';
const $ = i => document.getElementById(i), cv = $('cv'), lay = createLay(cv), NAMES = { ins:'단열시트를 펴고 있어요', low:'차콜 하판을 깔고 있어요', pipe:'배관을 끼우고 있어요', up:'차콜 상판을 덮고 있어요', fin:'마루를 깔고 있어요' };
const LOOK = '분홍색이 바닥이에요. 가장자리를 다듬고 있어요.', OKAY = '분홍색이 바닥이에요. 맞으면 적용을 누르세요.';
let mode = 'home', view = 'stair', kind = 'water', canTap = false, fix = false, undo = 0, orig = false, wk = null, wait = null, part = 0;
const say = t => { $('say').textContent = t || ''; }, bar = v => { $('bar').hidden = v == null; if (v != null) $('bar').firstChild.style.width = Math.round(v*100)+'%'; };
if (matchMedia('(pointer:coarse)').matches) $('shoot').hidden = false; if (/\/room\/(index\.html)?$/.test(location.pathname)) $('back').hidden = false; // 현장 앱 안에 있을 때만
function worker(){ if (wk) return wk; wk = new Worker(new URL('./work.js', import.meta.url), { type:'module' }); wk.onerror = e => { console.error('일꾼', e.message); fail('이 브라우저에서는 바닥을 찾지 못해요. 크롬이나 사파리 새 버전으로 열어 주세요.'); wk = null; };
  wk.onmessage = ({ data:e }) => { if (e.t === 'load') { if (mode === 'find') { bar(e.v); if (e.v < 1) say('바닥 찾는 도구를 받고 있어요. 처음 한 번만 받아요.'); } }
    else if (e.t === 'say') { if (mode === 'find') { say(e.v); bar(null); } } else if (e.t === 'cam') lay.camera(e);
    else if (e.t === 'floor') { part = e.part; lay.mask(e); if (mode === 'find') { if (part < .015) return fail('바닥이 거의 안 보여요. 바닥이 넓게 나온 사진으로 해 주세요.'); mode = 'ready'; lay.hint(1); say(LOOK); draw(); setTimeout(() => mode === 'ready' && lay.warm(), 500); } }
    else if (e.t === 'tap') { canTap = true; if (mode === 'ready' && !fix) say(OKAY); draw(); } else if (e.t === 'tapped') { fix && say(e.ok ? e.back ? '되돌렸어요.' : e.out ? '바닥에서 뺐어요.' : '바닥에 넣었어요.' : '아직 준비하고 있어요. 조금 뒤에 눌러 주세요.'); if (e.undo != null) undo = e.undo; draw(); }
    else if (e.t === 'none') fail('바닥을 못 찾았어요. 바닥이 넓게 나온 사진으로 해 주세요.'); else if (e.t === 'fail') e.on === 'photo' ? fail('바닥을 찾다가 멈췄어요. 인터넷을 확인하고 다시 넣어 주세요.') : say('이 자리는 못 골랐어요. 다른 데를 눌러 보세요.'); }; return wk; }
function fail(t){ mode = 'bad'; bar(null); say(t); lay.hint(0); draw(); }
async function take(file){ if (!file) return; let b; try { b = await createImageBitmap(file, { imageOrientation:'from-image' }); } catch (e) { say(''); return alertDrop('이 파일은 사진으로 열 수 없어요. JPG나 PNG로 넣어 주세요.'); }
  const big = Math.max(b.width, b.height), k = matchMedia('(pointer:coarse)').matches ? Math.min(1, 1500/big) : Math.max(1600, Math.min(1800, big))/big, w = Math.round(b.width*k), h = Math.round(b.height*k), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, w, h); b.close();
  mode = 'find'; view = 'stair'; canTap = fix = orig = false; undo = 0; lay.cmp(-1); $('tune').hidden = true; for (const [i, v] of [['high', 150],['turn', 0],['tilt', 0]]) $(i).value = v; Object.assign(lay.set, { high:1.5, turn:0, tilt:0 }); outs(); $('drop').hidden = true; cv.hidden = false; $('again').hidden = false; lay.photo(c, w, h); fit(w, h); say('사진을 보고 있어요'); draw(); const m = await createImageBitmap(c); worker().postMessage({ t:'photo', bmp:m }, [m]); }
function alertDrop(t){ if (mode === 'home') $('drop').querySelector('p').textContent = t; else say(t); }
let dim = [1, 1]; function fit(w, h){ dim = [w, h]; const r = $('main').getBoundingClientRect(), k = Math.min(r.width/w, r.height/h); cv.style.width = Math.round(w*k)+'px'; cv.style.height = Math.round(h*k)+'px'; } new ResizeObserver(() => mode !== 'home' && fit(...dim)).observe($('main'));
const V = [['stair','층층이'],['ins','단열시트'],['low','하판'],['pipe','배관'],['up','상판'],['fin','마루까지']], to = v => v === 'stair' ? lay.stair() : lay.upto(v);
function draw(){ const on = mode === 'laid'; $('apply').hidden = mode !== 'ready'; $('save').hidden = !on; $('foot').hidden = !(on || mode === 'ready'); cv.classList.toggle('tap', fix); const b = (id, t, o = {}) => `<button class="b${o.go ? ' go' : ''}" data-a="${id}"${o.p == null ? '' : ` aria-pressed="${o.p}"`}${o.off ? ' disabled' : ''}>${t}</button>`;
  const fx = b('fix', fix ? '다 고쳤어요' : '바닥 고치기', { p:fix, off:!canTap })+(fix ? b('undo', '되돌리기', { off:!undo }) : ''); const s = $('foot').scrollLeft;
  $('foot').innerHTML = fix ? fx : on ? V.map(([k, t]) => b('v-'+k, t, { p:view === k })).join('')+'<span class="sp"></span>'+b('orig', '처음 사진', { p:orig })+b('kind', kind === 'water' ? '전열선으로' : '온수 배관으로')+b('tune', '맞추기')+fx+b('replay', '다시 깔기') : b('k-water', '온수 배관', { p:kind === 'water' })+b('k-elec', '전열선', { p:kind === 'elec' })+'<span class="sp"></span>'+fx; $('foot').scrollLeft = s; }
function apply(){ lay.set.kind = kind; lay.hint(0); fix = false; if (!lay.build()) return fail('바닥이 너무 멀거나 좁아요. 다른 사진으로 해 주세요.'); mode = 'laid'; view = 'stair'; lay.run({}, true); lay.run(to(view)); draw(); }
lay.on(n => { if (mode !== 'laid' || fix) return; say(n ? NAMES[n] : ''); });
$('apply').onclick = apply;
$('foot').onclick = e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; if (a.startsWith('v-')) { view = a.slice(2); orig = false; lay.cmp(-1); lay.run(to(view)); } else if (a.startsWith('k-')) kind = a.slice(2);
  else if (a === 'orig') { orig = !orig; lay.cmp(orig ? 2 : -1); } else if (a === 'kind') { kind = kind === 'water' ? 'elec' : 'water'; lay.set.kind = kind; const v = to(view); lay.run({}, true); lay.build(); lay.run(v); } else if (a === 'tune') $('tune').hidden = !$('tune').hidden;
  else if (a === 'fix') { fix = !fix; $('tune').hidden = true; lay.hint(fix ? 1 : mode === 'ready' ? 1 : 0); if (fix && lay.playing) lay.skip(); say(fix ? '빼거나 넣을 물건을 누르세요.' : mode === 'ready' ? OKAY : ''); } else if (a === 'undo') wk.postMessage({ t:'undo' }); else if (a === 'replay') { orig = false; lay.cmp(-1); lay.run({}, true); lay.run(to(view)); } draw(); };
cv.onclick = e => { if (!fix) return; const r = cv.getBoundingClientRect(); say('고르고 있어요'); wk.postMessage({ t:'tap', x:(e.clientX-r.left)/r.width, y:(e.clientY-r.top)/r.height }); };
function outs(){ for (const [i, f] of [['high', v => Math.round(150/v*100)+'%'],['turn', v => v+'°'],['tilt', v => v+'°']]) $(i).nextElementSibling.textContent = f(+$(i).value); } outs();
for (const i of ['high','turn','tilt']) $(i).oninput = () => { outs(); if (lay.playing) lay.skip(); lay.tune({ [i]:i === 'high' ? $(i).value/100 : +$(i).value }); }; $('tuneX').onclick = () => { $('tune').hidden = true; };
for (const i of ['f1','f2','f3']) $(i).onchange = e => { take(e.target.files[0]); e.target.value = ''; };
for (const n of ['dragover','dragleave','drop']) addEventListener(n, e => { e.preventDefault(); $('drop').classList.toggle('over', n === 'dragover'); if (n === 'drop') take(e.dataTransfer.files[0]); }); addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])][0]; if (f) take(f); });
$('save').onclick = async () => { const b = await lay.shot(), f = new File([b], '에스로 난방 깐 모습.jpg', { type:'image/jpeg' }); if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files:[f] })) { try { return await navigator.share({ files:[f] }); } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
window.__room = { lay, get mode(){ return mode; }, get tap(){ return canTap; } };

// 여러 코어를 쓰려면 한 번 새로 열어야 한다. 아직 아무것도 안 했을 때만
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { if (!crossOriginIsolated && mode === 'home' && !sessionStorage.getItem('room-re')) { sessionStorage.setItem('room-re', '1'); location.reload(); } }).catch(() => {});
