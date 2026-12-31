// NX.API doluysa veri sağlayıcıları Worker üzerinden Riot verisini kullanır.
// Anahtar yalnızca Worker'da tutulur; burada asla görünmez.
(() => {
if(!NX.API) return;
const {data, ui} = NX, demo = {...data};
const DOMAIN = 'Riot API';
const get = k => { try{ return JSON.parse(localStorage.getItem('nx-'+k)); }catch(e){ return null; } };
const set = (k,v) => { try{ localStorage.setItem('nx-'+k, JSON.stringify(v)); }catch(e){} };
const del = k => { try{ localStorage.removeItem('nx-'+k); }catch(e){} };
const acctKey = p => `acct-${p.platform}-${String(p.id).toLowerCase()}`;
const playerUrl = p => `${NX.API}/player?riotId=${encodeURIComponent(p.id)}&platform=${encodeURIComponent(p.platform)}`;
const matchUrl = (p, id) => `${NX.API}/match?platform=${encodeURIComponent(p.platform)}&id=${encodeURIComponent(id)}`;
const timelineUrl = (p, id) => `${NX.API}/timeline?platform=${encodeURIComponent(p.platform)}&id=${encodeURIComponent(id)}`;
const SYNC_TTL = 5 * 6e4, MATCH_TTL = 24 * 36e5;
let current = null;
const inflight = {};

NX.normalize = (m, puuid) => {
  const i = m?.info || {}, list = Array.isArray(i.participants) ? i.participants : [];
  const p = list.find(x => x.puuid === puuid) || {};
  const min = Math.max(1, Math.round((i.gameDuration || 0) / 60));
  return {id:m?.metadata?.matchId, champion:p.championName || 'Bilinmeyen', win:!!p.win, k:p.kills || 0, d:p.deaths || 0, a:p.assists || 0, cs:(p.totalMinionsKilled || 0) + (p.neutralMinionsKilled || 0), min, role:p.teamPosition || 'Yok', vision:p.visionScore || 0, damage:p.totalDamageDealtToChampions || 0, gold:p.goldEarned || 0, date:i.gameCreation ? new Date(i.gameCreation).toISOString().slice(0,10) : '', playedAt:i.gameCreation || 0, gameDuration:i.gameDuration || 0, queueId:i.queueId || 0, items:[0,1,2,3,4,5,6].map(n => +p['item'+n]).filter(n => n > 0), players:list};
};

async function sync(player, force){
  const key = acctKey(player);
  const st = get(key) || {id:player.id, platform:player.platform, matches:{}, timelines:{}, ids:[], order:[], lpHistory:[]};
  st.matches = st.matches || {}; st.timelines = st.timelines || {};
  st.order = Array.isArray(st.order) ? st.order : Object.keys(st.matches);
  st.lpHistory = Array.isArray(st.lpHistory) ? st.lpHistory : [];
  if(!force && st.sync && st.sync.status === 'ok' && Date.now() - st.sync.at < SYNC_TTL) return {ok:true, r:{status:'cached', at:st.sync.at}, st, key};
  const r = await NX.fetchCached(playerUrl(player), SYNC_TTL, force);
  if(!r.data){
    st.sync = {at:Date.now(), status:'error', added:0, total:st.order.length, code:r.code || 'riot', retryAfter:r.retryAfter || null};
    set(key, st);
    NX.notice?.('sync_error', 'Senkron bozuk: ' + ui.errorText({code:r.code, retryAfter:r.retryAfter}));
    return {ok:false, r, st, key};
  }
  const d = r.data;
  st.id = player.id; st.platform = player.platform;
  st.account = d.account || null; st.summoner = d.summoner || null;
  st.ranked = Array.isArray(d.ranked) ? d.ranked : [];
  st.mastery = Array.isArray(d.mastery) ? d.mastery : [];
  // LP geçmişi: yalnızca gerçek senkron yanıtından kaydedilir; geçmiş uydurulmaz.
  if(st.account){
    const q = st.ranked.find(x => x.queueType === 'RANKED_SOLO_5x5');
    const rec = {at:Date.now(), rank:q ? `${q.tier || ''} ${q.rank || ''}`.trim() : 'Derecesiz', lp:q ? (q.leaguePoints ?? 0) : 0};
    st.lpHistory.push(rec);
    if(st.lpHistory.length > 200) st.lpHistory = st.lpHistory.slice(-200);
  }
  const ids = Array.isArray(d.matchIds) ? d.matchIds : [];
  let added = 0, failCode = null, retryAfter = null;
  for(const id of ids){
    if(st.matches[id]) continue; // aynı maç iki kez indirilmez
    const mr = await NX.fetchCached(matchUrl(player, id), MATCH_TTL);
    if(mr.data){ st.matches[id] = NX.normalize(mr.data, st.account?.puuid); added++; }
    else {
      failCode = mr.code || 'riot'; retryAfter = mr.retryAfter || null;
      if(['rate_limit','auth','origin','not_found'].includes(mr.code)) break;
    }
  }
  st.ids = ids;
  // Eski maçlar cihazda kalır; en yeni 100 maç tutulur.
  st.order = [...new Set([...ids.filter(id => st.matches[id]), ...st.order, ...Object.keys(st.matches)])].filter(id => st.matches[id]).slice(0, 100);
  const keep = new Set(st.order);
  for(const id of Object.keys(st.matches)) if(!keep.has(id)) delete st.matches[id];
  for(const id of Object.keys(st.timelines)) if(!keep.has(id)) delete st.timelines[id];
  st.sync = {at:Date.now(), status:failCode ? (added ? 'partial' : 'error') : 'ok', added, total:st.order.length, code:failCode, retryAfter};
  set(key, st);
  if(failCode) NX.notice?.('sync_error', 'Senkron bozuk: ' + ui.errorText({code:failCode, retryAfter}));
  else if(added > 0) NX.notice?.('sync_done', `Senkron tamamlandı: ${added} yeni maç`);
  return {ok:true, r, st, key};
}

async function load(force){
  const player = get('pending'), linked = get('linked');
  if(!player || player.id !== linked || !player.platform) return null;
  const key = acctKey(player);
  if(!force && inflight[key]) return inflight[key];
  const p = sync(player, force).then(res => {
    current = {player, key, st:res.st};
    const env = NX.envelope(res.r, DOMAIN, null);
    return res.ok ? {...env, data:res.st, sync:res.st.sync} : {...env, data:null, sync:res.st.sync};
  }).finally(() => { if(inflight[key] === p) delete inflight[key]; });
  inflight[key] = p;
  return p;
}

data.findAccount = async (id, srv) => {
  const platform = data.platformFor?.(srv);
  if(!platform) return {data:null, message:'Sunucu seçimi geçersiz.'};
  const rid = String(id || '').trim();
  if(!/^[^#\s]{3,16}#[^#\s]{3,5}$/.test(rid)) return {data:null, message:'Riot ID biçimi GameName#TagLine olmalı.'};
  const player = {id:rid, platform};
  const r = await NX.fetchCached(playerUrl(player), SYNC_TTL, true);
  if(!r.data) return {data:null, message:ui.errorText(r)};
  set('candidate', player);
  return {data:{id:rid, platform}};
};

data.getPlayerProfile = async () => {
  const r = await load();
  if(!r) return demo.getPlayerProfile();
  if(!r.data) return r;
  const st = r.data, acc = st.account || {}, ranked = Array.isArray(st.ranked) ? st.ranked : [], ids = Array.isArray(st.order) ? st.order : [];
  const q = ranked.find(x => x.queueType === 'RANKED_SOLO_5x5');
  const firstId = ids.find(id => st.matches?.[id]);
  const first = firstId ? st.matches[firstId] : null;
  return {...r, data:{name:acc.gameName || 'Bilinmeyen', tag:acc.tagLine || '', server:String(st.platform || '').toUpperCase(), rank:q ? `${q.tier || ''} ${q.rank || ''} (${q.wins ?? 0}G ${q.losses ?? 0}M)`.trim() : 'Derecesiz', lp:q ? (q.leaguePoints ?? 0) : 0, role:first ? first.role : 'Yok', champion:first ? first.champion : 'Yok'}};
};

data.getMatchHistory = async () => {
  const r = await load();
  if(!r) return demo.getMatchHistory();
  if(!r.data) return {...r, data:[]};
  const st = r.data, ids = Array.isArray(st.order) ? st.order : Object.keys(st.matches || {});
  const list = ids.map(id => st.matches?.[id]).filter(Boolean);
  return {...r, data:list, sync:st.sync};
};

data.getMatchDetails = async id => {
  const h = await data.getMatchHistory();
  const st = current?.st, player = current?.player;
  const found = (h.data || []).find(m => String(m.id) === String(id)) || st?.matches?.[id] || null;
  if(!found) return {...h, data:null};
  let timeline = null, tlErr = null;
  if(st && player){
    const saved = st.timelines?.[id];
    if(saved?.summary) timeline = saved.summary;
    else {
      const tr = await NX.fetchCached(timelineUrl(player, id), MATCH_TTL);
      if(tr.data){
        timeline = NX.engine.timeline(found, tr.data, st.account?.puuid);
        st.timelines = st.timelines || {};
        st.timelines[id] = {at:Date.now(), summary:timeline};
        set(current.key, st);
      } else tlErr = {code:tr.code || 'riot', retryAfter:tr.retryAfter || null};
    }
  }
  return {...h, data:{...found, timeline, timelineError:tlErr}};
};

data.getPlayerInsights = async () => {
  const h = await data.getMatchHistory();
  if(!h.data || !h.data.length) return {...h, data: h.status === 'error' ? [] : ['Henüz maç yok. İlk maçını oynadıktan sonra burada özet göreceksin.']};
  const wins = h.data.filter(m => m.win).length;
  const deaths = h.data.reduce((s,m) => s + (+m.d || 0), 0) / h.data.length;
  return {...h, data:[`Son ${h.data.length} maçta ${wins} galibiyet, maç başına ${deaths.toFixed(1)} ölüm.`]};
};

data.getSyncInfo = () => current?.st?.sync || null;
data.getLpHistory = () => current?.st?.lpHistory || [];
data.syncNow = async () => { const r = await load(true); return r; };
// Sunucu üzerinden AI özeti; yalnızca bitmiş maç. Adlar Data Dragon ile doğrulanır.
data.getMatchSummary = async m => {
  if(!m) return {status:'error', code:'input'};
  const gameDuration = +m.gameDuration || (+m.min || 0) * 60;
  if(!(gameDuration > 0)) return {status:'error', code:'not_finished'};
  const [cr, ir] = await Promise.all([data.getChampionData(), data.getItemData()]);
  const champs = Object.values(cr.data?.data || {});
  const champ = champs.find(c => c.id === m.champion || c.name === m.champion);
  if(!champ) return {status:'error', code:'dd'};
  const itemData = ir.data?.data || {};
  const items = (Array.isArray(m.items) ? m.items : []).map(id => itemData[String(id)]?.name).filter(Boolean).slice(0, 7);
  const payload = {kind:'summary', match:{champion:champ.name, items, win:!!m.win, k:+m.k || 0, d:+m.d || 0, a:+m.a || 0, cs:+m.cs || 0, min:+m.min || 0, role:m.role || '', vision:+m.vision || 0, damage:+m.damage || 0, gold:+m.gold || 0, gameDuration, earlyDeaths:m.timeline?.earlyDeaths ?? null, myObjectives:m.timeline?.myObjectives ?? null, teamObjectives:m.timeline?.teamObjectives ?? null}};
  const r = await NX.postJSON(NX.API + '/ai', payload);
  if(r.data?.text) return {status:'live', text:r.data.text, provider:r.data.provider || 'AI'};
  return {status:'unavailable', code:r.code, retryAfter:r.retryAfter, local:true, text:NX.engine.matchSummary(m, m.timeline), message:ui.errorText({code:r.code, retryAfter:r.retryAfter})};
};
data.coachReply = async (question, context) => {
  const q = String(question || '').trim().slice(0, 500);
  const r = await NX.postJSON(NX.API + '/ai', {kind:'chat', question:q, context:context || {}});
  if(r.data?.text) return {status:'live', data:{text:r.data.text}};
  return {status:'local', code:r.code, data:{text:NX.engine.coachReply(q, context)}};
};
data.removeAccount = (platform, id) => { if(platform && id){ NX.clearAccount?.(platform, id); if(current && acctKey({platform, id}) === current.key) current = null; } };
data.unlinkAccount = () => {
  const p = get('pending'), linked = get('linked'), srv = get('srv', 'TR'), platform = data.platformFor?.(srv);
  if(p?.platform) NX.clearAccount?.(p.platform, p.id);
  if(linked && platform) NX.clearAccount?.(platform, linked);
  del('linked'); del('pending'); del('candidate');
  current = null;
};
})();
