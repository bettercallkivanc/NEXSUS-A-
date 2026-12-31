(() => {
if(!NX.API) return;
const {data, ui} = NX, demo = {...data};
const get = k => { try{ return JSON.parse(localStorage.getItem('nx-'+k)); }catch(e){ return null; } };
const set = (k,v) => { try{ localStorage.setItem('nx-'+k,JSON.stringify(v)); }catch(e){} };
const url = p => `${NX.API}/player?riotId=${encodeURIComponent(p.id)}&platform=${p.platform}`;
NX.normalize = (m, puuid) => { const i=m.info, p=i.participants.find(x=>x.puuid===puuid);
  return {id:m.metadata.matchId, champion:p.championName, win:p.win, k:p.kills, d:p.deaths, a:p.assists, cs:p.totalMinionsKilled+p.neutralMinionsKilled, min:Math.max(1,Math.round(i.gameDuration/60)), role:p.teamPosition||'Yok', vision:p.visionScore, damage:p.totalDamageDealtToChampions, gold:p.goldEarned, date:new Date(i.gameCreation).toISOString().slice(0,10), players:i.participants}; };
async function load(){
  const player=get('pending'), linked=get('linked');
  if(!player || player.id!==linked) return null;
  const r=await NX.fetchCached(url(player), 5*6e4);
  if(!r.data) throw new Error('Riot verisi alınamadı');
  return NX.envelope(r,'Riot API',null);
}
data.findAccount = async (id, srv) => {
  const player={id, platform:{TR:'tr1',EUW:'euw1',EUNE:'eun1',NA:'na1',KR:'kr'}[srv]};
  const r=await NX.fetchCached(url(player), 5*6e4);
  if(!r.data) return {data:null, message:'Hesap alınamadı. Riot ID, sunucu ve bağlantıyı kontrol et; sık denediysen bir dakika bekle.'};
  set('pending',player); return {data:{id}};
};
data.getPlayerProfile = async () => { const r=await load(); if(!r) return demo.getPlayerProfile();
  const d=r.data, q=d.ranked.find(x=>x.queueType==='RANKED_SOLO_5x5');
  return {...r, data:{name:ui.esc(d.account.gameName), tag:ui.esc(d.account.tagLine), server:get('pending').platform.toUpperCase(), rank:q?`${q.tier} ${q.rank} (${q.wins}G ${q.losses}M)`:'Derecesiz', lp:q?q.leaguePoints:0, role:d.matches[0]?NX.normalize(d.matches[0],d.account.puuid).role:'Yok', champion:d.matches[0]?NX.normalize(d.matches[0],d.account.puuid).champion:'Yok'}}; };
data.getMatchHistory = async () => { const r=await load(); return r?{...r, data:r.data.matches.map(m=>NX.normalize(m,r.data.account.puuid))}:demo.getMatchHistory(); };
data.getMatchDetails = async id => { const h=await data.getMatchHistory(); return {...h, data:h.data.find(m=>String(m.id)===String(id))||null}; };
data.getPlayerInsights = async () => { const h=await data.getMatchHistory(); if(h.status==='demo') return demo.getPlayerInsights();
  return {...h, data:[h.data.length?`Son ${h.data.length} maçta ${h.data.filter(m=>m.win).length} galibiyet, maç başına ${(h.data.reduce((s,m)=>s+m.d,0)/h.data.length).toFixed(1)} ölüm.`:'Henüz maç yok.']}; };
NX.matchBind = async () => { const r=await data.getMatchDetails(location.hash.split('-')[1]); if(!r.data?.players) return;
  document.getElementById('view').insertAdjacentHTML('beforeend', ui.card('10 oyuncu',`<div class="scroll"><table><tr><th>Takım</th><th>Şampiyon</th><th>K/D/A</th><th>Altın</th><th>Hasar</th><th>Görüş</th><th>Item ID</th></tr>${r.data.players.map(p=>`<tr><td>${p.teamId===100?'Mavi':'Kırmızı'}</td><td>${ui.esc(p.championName)}</td><td>${p.kills}/${p.deaths}/${p.assists}</td><td>${p.goldEarned}</td><td>${p.totalDamageDealtToChampions}</td><td>${p.visionScore}</td><td>${[0,1,2,3,4,5,6].map(i=>p['item'+i]).filter(Boolean).join(', ')}</td></tr>`).join('')}</table></div>`)); };
})();
