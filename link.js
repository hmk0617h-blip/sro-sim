// 클로드 안에서 연 비공개 앱에서만 켜진다. 도면 사진을 앱을 만든 대화로 보내고, 만들어 준 캐드를 돌려받는다.
// 깃허브 앱에는 claude 가 없어서 아무 일도 하지 않는다.
let db = null, as = null, co = null, jobs = [], up = Promise.resolve(false);
export const works = () => jobs, linked = () => !!db;
const wait = ms => new Promise(r => setTimeout(() => r(false), ms));
export const linkReady = () => Promise.race([up, wait(5000)]);
export function link(draw){
  if (typeof self.claude?.use !== 'function') return; const get = n => Promise.resolve(self.claude.use(n)).catch(() => null);
  up = Promise.all(['db', 'assets', 'comments'].map(get)).then(([d, a, c]) => { if (!d || !a || !c) return false; db = d; as = a; co = c;
    db.collection('jobs').onSnapshot(s => { jobs = s.docs.map(q => ({ ...q.data(), id:q.id })).filter(q => typeof q.name === 'string').sort((x, y) => (y.at || 0)-(x.at || 0)); draw(); }, e => { console.warn(e.code); draw(); }); draw(); return true; });
}
export async function send(blob, name, memo){ const p = await as.upload(blob, { type:'image/jpeg' }), id = 'j'+Date.now().toString(36)+Math.random().toString(36).slice(2, 5); await db.doc('jobs/'+id).set({ name, memo, photo:p.id, state:'wait', at:Date.now(), told:false }); return id; }
export async function tell(id, el){ // 대화를 깨운다. 됐으면 '', 아니면 까닭
  try { const can = await co.canSendToClaude(); if (can !== 'available') return can === 'no_session' ? '지금 받을 대화가 없어요. 클로드에서 에스로 대화를 열고 "도면 봐 줘"라고 하면 돼요.' : '여기서는 대화에 알릴 수 없어요. 에스로 대화에서 "도면 봐 줘"라고 해 주세요.';
    await co.sendToClaude({ anchor:await co.anchorFor(el), text:`새 도면이 왔어요 (번호 ${id}). 치수를 읽고 캐드로 만들어서 이 앱에 돌려 주세요.` }); }
  catch (e) { return e.code === 'consent_required' ? '허락을 눌러야 대화에 알릴 수 있어요. 목록에서 다시 알리기를 눌러 주세요.' : '대화에 못 알렸어요. 목록에서 다시 알리기를 눌러 주세요.'; }
  try { await db.doc('jobs/'+id).update({ told:true }); } catch (e) {} return ''; }
