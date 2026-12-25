// 클로드 안에서 연 비공개 앱에서만 켜진다. 도면 사진을 앱을 만든 대화로 보내고, 만들어 준 캐드를 돌려받는다.
// 호스팅 앱(<meta name="sro-host">)에서는 같은 자리의 api.php 가 클로드에게 바로 읽힌다. 깃허브 앱에는 둘 다 없어서 아무 일도 하지 않는다.
export const host = !!document.querySelector('meta[name="sro-host"]');
let H = null, draw0 = () => {}, lost = [], poll = 0; // H: 서버 상태 { in, read }
const api = async (d, o) => { const r = await fetch('api.php?do='+d, { cache:'no-store', credentials:'same-origin', ...o, headers:{ 'X-SRO':'1', ...(o?.headers || {}) } }), j = await r.json().catch(() => null); if (!j) throw new Error('서버가 답하지 않아요.'); if (r.status === 401 && H) H.in = false; return j; };
async function pull(){ clearTimeout(poll); try { const j = await api('list'); if (j.ok) { jobs = [...lost.filter(q => !j.jobs.some(o => o.id === q.id)), ...j.jobs]; draw0(); } } catch (e) { console.warn(e); } if (jobs.some(q => q.state === 'wait')) poll = setTimeout(pull, 4000); }
export const locked = () => host && !!H && !H.in, photoOf = id => 'api.php?do=photo&id='+encodeURIComponent(id);
export async function login(pass){ try { const j = await api('login', { method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify({ pass }) }); if (!j.ok) return j.why; H.in = true; await pull(); return ''; } catch (e) { return '서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.'; } }
async function sendHost(blob, name, memo){ const id = 'j'+Date.now().toString(36)+Math.random().toString(36).slice(2, 6).padEnd(4, '0'), f = new FormData(), me = { id, name, memo, state:'wait', at:Date.now(), told:true }; f.append('id', id); f.append('name', name); f.append('memo', memo); f.append('photo', blob, 'plan.jpg'); lost = [me, ...lost]; jobs = [me, ...jobs]; draw0(); poll = setTimeout(pull, 4000);
  api('read', { method:'POST', body:f }).then(j => { if (!j.ok) { me.state = 'fail'; me.note = j.why; } }, async () => { const j = await api('list').catch(() => null); if (!j?.jobs?.some(q => q.id === id)) { me.state = 'fail'; me.note = '사진을 못 보냈어요. 다시 넣어 주세요'; } }).then(pull); return id; } // 읽는 데 1~2분 걸려도 기다리지 않고 목록에서 알려 준다
let db = null, as = null, co = null, jobs = [], up = Promise.resolve(false);
export const works = () => jobs, linked = () => !!db || !!(H?.in && H.read);
const wait = ms => new Promise(r => setTimeout(() => r(false), ms));
export const linkReady = async () => { const v = await Promise.race([up, wait(5000)]); return host ? linked() : v; };
export function link(draw){
  if (host) { draw0 = draw; up = api('hi').then(async j => { H = j; if (H.in) await pull(); draw(); return linked(); }).catch(() => false); return; }
  if (typeof self.claude?.use !== 'function') return; const get = n => Promise.resolve(self.claude.use(n)).catch(() => null);
  up = Promise.all(['db', 'assets', 'comments'].map(get)).then(([d, a, c]) => { if (!d || !a || !c) return false; db = d; as = a; co = c;
    db.collection('jobs').onSnapshot(s => { jobs = s.docs.map(q => ({ ...q.data(), id:q.id })).filter(q => typeof q.name === 'string').sort((x, y) => (y.at || 0)-(x.at || 0)); draw(); }, e => { console.warn(e.code); draw(); }); draw(); return true; });
}
export async function send(blob, name, memo){ if (host) return sendHost(blob, name, memo); const p = await as.upload(blob, { type:'image/jpeg' }), id = 'j'+Date.now().toString(36)+Math.random().toString(36).slice(2, 5); await db.doc('jobs/'+id).set({ name, memo, photo:p.id, state:'wait', at:Date.now(), told:false }); return id; }
export async function tell(id, el){ // 대화를 깨운다. 됐으면 '', 아니면 까닭
  if (host) return '';
  try { const can = await co.canSendToClaude(); if (can !== 'available') return can === 'no_session' ? '지금 받을 대화가 없어요. 클로드에서 에스로 대화를 열고 "도면 봐 줘"라고 하면 돼요.' : '여기서는 대화에 알릴 수 없어요. 에스로 대화에서 "도면 봐 줘"라고 해 주세요.';
    await co.sendToClaude({ anchor:await co.anchorFor(el), text:`새 도면이 왔어요 (번호 ${id}). 치수를 읽고 캐드로 만들어서 이 앱에 돌려 주세요.` }); }
  catch (e) { return e.code === 'consent_required' ? '허락을 눌러야 대화에 알릴 수 있어요. 목록에서 다시 알리기를 눌러 주세요.' : '대화에 못 알렸어요. 목록에서 다시 알리기를 눌러 주세요.'; }
  try { await db.doc('jobs/'+id).update({ told:true }); } catch (e) {} return ''; }
