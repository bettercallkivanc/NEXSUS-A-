// NX.API doluysa veri sağlayıcıları aynı imzayla Worker'a istek atar.
(() => {
if(!NX.API) return;
const {data, ui} = NX, demo = {...data};
const get = k => { try{ return JSON.parse(localStorage.getItem('nx-'+k)); }catch(e){ return null; } };
const set = (k,v) => { try{ localStorage.setItem('nx-'+k, JSON.stringify(v)); }catch(e){} };
const url = p => `${NX.API}/player?riotId=${encodeURIComponent(p.id)}&platform=${p.platform}`;
NX.normalize = (m, puuid) => {
  const i = m?.info || {}, list = Array.isArray(i.participants) ? i.participants : [];
  const p = list.find(x => x.puuid === puuid) || {};
  return {id:m?.metadata?.matchId, champion:p.championName || 'Bilinmeyen', win:!!p.win, k:p.kills || 0, d:p.deaths || 0, a:p.assists || 0, cs:(p.totalMinionsKilled || 0) + (p.neutralMinionsKilled || 0), min:Math.max(1, Math.round((i.gameDuration || 0) / 60)), role:p.teamPosition || 'Yok', vision:p.visionScore || 0, damage:p.totalDamageDealtToChampions || 0, gold:p.goldEarned || 0, date:i.gameCreation ? new Date(i.gameCreation).toISOString().slice(0,10) : '', players:list};
};
async function load(){
  const player = get('pending'), linked = get('linked');
  if(!player || player.id !== linked || !player.platform) return null;
  const r = await NX.fetchCached(url(player), 5*6e4);
  return NX.envelope(r, 'Riot API', null);
}
data.findAccount = async (id, srv) => {
  const platform = {TR:'tr1',EUW:'euw1',EUNE:'eun1',NA:'na1',KR:'kr'}[srv];
  if(!platform) return {data:null, message:'Sunucu seçimi geçersiz.'};
  const player = {id, platform};
  const r = await NX.fetchCached(url(player), 5*6e4);
  if(!r.data) return {data:null, message:'Hesap alınamadı. Riot ID, sunucu ve bağlantıyı kontrol et; sık denediysen bir dakika bekle.'};
  set('pending', player);
  return {data:{id}};
};
data.getPlayerProfile = async () => {
  const r = await load();
  if(!r) return demo.getPlayerProfile();
  if(!r.data) return {...r, data:null};
  const d = r.data, acc = d.account || {}, ranked = Array.isArray(d.ranked) ? d.ranked : [], ms = Array.isArray(d.matches) ? d.matches : [];
  const q = ranked.find(x => x.queueType === 'RANKED_SOLO_5x5');
  const first = ms[0] ? NX.normalize(ms[0], acc.puuid) : null;
  const platform = get('pending')?.platform || '';
  return {...r, data:{name:acc.gameName || 'Bilinmeyen', tag:acc.tagLine || '', server:platform.toUpperCase(), rank:q ? `${q.tier || ''} ${q.rank || ''} (${q.wins ?? 0}G ${q.losses ?? 0}M)`.trim() : 'Derecesiz', lp:q ? (q.leaguePoints ?? 0) : 0, role:first ? first.role : 'Yok', champion:first ? first.champion : 'Yok'}};
};
data.getMatchHistory = async () => {
  const r = await load();
  if(!r) return demo.getMatchHistory();
  if(!r.data) return {...r, data:[]};
  const list = (Array.isArray(r.data.matches) ? r.data.matches : []).map(m => NX.normalize(m, r.data.account?.puuid));
  return {...r, data:list};
};
data.getMatchDetails = async id => {
  const h = await data.getMatchHistory();
  const found = (h.data || []).find(m => String(m.id) === String(id)) || null;
  return {...h, data:found};
};
data.getPlayerInsights = async () => {
  const h = await data.getMatchHistory();
  if(h.status === 'demo') return demo.getPlayerInsights();
  if(!h.data || !h.data.length) return {...h, data:['Henüz maç yok. İlk maçını oynadıktan sonra burada özet göreceksin.']};
  const wins = h.data.filter(m => m.win).length;
  const deaths = h.data.reduce((s,m) => s + (+m.d || 0), 0) / h.data.length;
  return {...h, data:[`Son ${h.data.length} maçta ${wins} galibiyet, maç başına ${deaths.toFixed(1)} ölüm.`]};
};
})();
