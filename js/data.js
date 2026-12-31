// Veri katmanı. Ekranlar veriye yalnızca NX.data üzerinden ulaşır.
window.NX = window.NX || {};
(() => {
const DEMO_ITEMS = {Ahri:[6655,3020,4645,3089,3157],Orianna:[6655,3020,4645,3089],Syndra:[6655,3020,3089,3157],Jhin:[6672,3006,3031,3036],Lulu:[3860,3002,3107,2055]};
const M = (id, champion, win, k, d, a, cs, min, role, vision, damage, gold, date) =>
  ({id, champion, win, k, d, a, cs, min, role, vision, damage, gold, date, items:DEMO_ITEMS[champion] || [6655,3020,4645], playedAt:new Date(date + 'T20:00:00Z').getTime()});
const matches = [
  M(1,'Ahri',true,8,3,9,214,31,'Mid',24,24100,13200,'2026-12-30'),
  M(2,'Orianna',false,3,6,7,198,29,'Mid',19,18800,10900,'2026-12-29'),
  M(3,'Ahri',true,11,2,6,187,26,'Mid',21,22500,12400,'2026-12-28'),
  M(4,'Syndra',false,4,7,3,231,34,'Mid',17,21300,12100,'2026-12-27'),
  M(5,'Ahri',true,6,4,12,205,30,'Mid',28,19900,11800,'2026-12-26'),
  M(6,'Ahri',false,2,8,5,176,27,'Mid',14,16500,9800,'2026-12-25'),
  M(7,'Orianna',true,5,3,11,221,32,'Mid',23,23200,13500,'2026-12-24'),
  M(8,'Ahri',false,3,7,4,184,28,'Mid',16,17100,10200,'2026-12-23'),
  M(9,'Jhin',true,9,2,8,236,33,'ADC',15,26800,14600,'2026-12-22'),
  M(10,'Ahri',true,7,5,8,201,29,'Mid',20,20500,11700,'2026-12-21'),
  M(11,'Syndra',false,2,6,5,205,30,'Mid',18,18300,11200,'2026-12-20'),
  M(12,'Ahri',true,10,3,7,192,27,'Mid',22,21900,12600,'2026-12-19'),
  M(13,'Lulu',false,1,7,14,42,28,'Support',52,7200,8600,'2026-12-18'),
  M(14,'Ahri',false,4,6,6,190,30,'Mid',17,19200,11100,'2026-12-17'),
  M(15,'Orianna',true,6,4,10,215,31,'Mid',25,22600,13100,'2026-12-16'),
  M(16,'Ahri',true,5,5,9,180,26,'Mid',19,17800,10900,'2026-12-15'),
  M(17,'Jhin',false,4,5,3,224,34,'ADC',12,21400,12800,'2026-12-14'),
  M(18,'Ahri',true,9,4,10,203,28,'Mid',21,22800,12900,'2026-12-13'),
  M(19,'Syndra',false,3,7,4,190,29,'Mid',16,17600,10700,'2026-12-12'),
  M(20,'Ahri',true,7,3,8,209,30,'Mid',24,21600,12300,'2026-12-11')];
const demo = v => Promise.resolve(NX.envelope({status:'demo', data:v, at:Date.now()},'Örnek veri',null));
const DD = 'https://ddragon.leagueoflegends.com';
let version;
const HOUR = 36e5;
async function staticData(path){
  const v = await NX.fetchCached(DD+'/api/versions.json', HOUR);
  if(!v.data) return NX.envelope(v,'Data Dragon',null);
  version = v.data[0];
  try{
    const old = localStorage.getItem('nx-dd-version');
    if(old && version && old !== version) NX.notice?.('new_patch', `Yeni yama: ${old} → ${version}`);
    if(version) localStorage.setItem('nx-dd-version', version);
  }catch(e){}
  const r = await NX.fetchCached(`${DD}/cdn/${version}/data/tr_TR/${path}.json`, 24*HOUR);
  if(r.data?.version) version = r.data.version;
  return NX.envelope(r,'Data Dragon',version);
}
// Örnek maç detayı için 10 oyuncu. Alan adları Riot maç yanıtıyla aynıdır.
const mkPlayer = (puuid, teamId, championName, k, d, a, gold, dmg, vision, items, rune, s1, s2) => {
  const p = {puuid, teamId, championName, kills:k, deaths:d, assists:a, goldEarned:gold,
    totalDamageDealtToChampions:dmg, visionScore:vision, summoner1Id:s1, summoner2Id:s2,
    perks:{styles:[{selections:[{perk:rune}]}]}};
  [0,1,2,3,4,5,6].forEach(i => { p['item'+i] = items[i] || 0; });
  return p;
};
const demoPlayers = m => {
  const mate = (i, teamId, championName, k, d, a, gold, dmg, vision, items, rune, s1, s2) =>
    mkPlayer('demo-'+teamId+'-'+i, teamId, championName, k, d, a, gold, dmg, vision, items, rune, s1, s2);
  const me = mkPlayer('demo-me', 100, m.champion, m.k, m.d, m.a, m.gold, m.damage, m.vision,
    [6655,3020,4645,3089,3157,0,0], 8229, 4, 14);
  return [
    me,
    mate(2,100,'Jax',5,4,7,12100,19400,18,[3078,3047,6333,3053,0,0,0],8437,4,12),
    mate(3,100,'Lee Sin',4,5,11,10400,12800,29,[6610,3047,3071,0,0,0,0],8010,4,11),
    mate(4,100,'Jinx',9,3,8,14800,27600,16,[6672,3006,3031,3036,0,0,0],8005,4,7),
    mate(5,100,'Thresh',1,6,17,8600,6400,58,[3860,3002,3107,2055,0,0,0],8437,4,3),
    mate(6,200,'Sylas',6,5,4,11900,21200,14,[6653,3020,3157,0,0,0,0],8021,4,14),
    mate(7,200,'Darius',4,6,3,11100,17600,17,[3078,3047,6333,0,0,0,0],8010,4,12),
    mate(8,200,'Viego',5,4,8,12600,20500,21,[6675,3006,3153,3036,0,0,0],8005,4,11),
    mate(9,200,'Caitlyn',3,4,5,13200,23800,15,[6672,3006,3031,0,0,0,0],8005,4,7),
    mate(10,200,'Lulu',1,5,13,8800,7100,49,[3860,3002,3107,2055,0,0,0],8214,4,3)
  ];
};
const PLATFORMS = {TR:'tr1',EUW:'euw1',EUNE:'eun1',NA:'na1',KR:'kr',JP:'jp1',BR:'br1',OCE:'oc1'};
// Örnek zaman çizelgesi (Riot timeline yanıtıyla aynı alan adları).
// participantFrames her dakika toplam altını taşır; altın farkı grafiği bu alandan çizilir.
const demoRawTimeline = m => {
  const events = [
    {type:'CHAMPION_KILL', timestamp:5*60000, killerId:6, victimId:1, assistingParticipantIds:[]},
    ...(m.d >= 2 ? [{type:'CHAMPION_KILL', timestamp:12*60000, killerId:8, victimId:1, assistingParticipantIds:[6]}] : []),
    {type:'ELITE_MONSTER_KILL', timestamp:8*60000, killerId:3, assistingParticipantIds:[1,4], monsterType:'DRAGON', teamId:100},
    {type:'BUILDING_KILL', timestamp:15*60000, teamId:100, buildingType:'TOWER_BUILDING', laneType:'MID_LANE'},
    {type:'ELITE_MONSTER_KILL', timestamp:22*60000, killerId:7, assistingParticipantIds:[], monsterType:'RIFT_HERALD', teamId:200}
  ];
  const frames = [];
  const maxMin = Math.max(1, m.min || 30);
  const swing = (m.win ? 1 : -1) * (m.gold - 11500) / 900;
  for(let min = 0; min <= maxMin; min++){
    const pf = {};
    for(let id = 1; id <= 10; id++){
      const team = id <= 5 ? 100 : 200;
      const base = 500 + min * 420 + (team === 100 ? min * swing * 4 : 0);
      pf[String(id)] = {participantId:id, totalGold:Math.max(500, Math.round(base + (id % 5) * 45))};
    }
    frames.push({timestamp:min*60000, participantFrames:pf, events:events.filter(e => Math.floor(e.timestamp/60000) === min)});
  }
  for(const e of events){ if(!frames.some(f => f.events.includes(e))) frames[frames.length - 1].events.push(e); }
  return {info:{frames}};
};
NX.data = {
  getChampionDetail: id => staticData('champion/'+encodeURIComponent(id)),
  // Sahte sağlayıcı. Gerçek sürümde NX.API doluysa riot.js aynı imzayla sunucuya istek atar.
  findAccount: async id => { await NX.wait(400); if(!/^[^#]{3,16}#[^#]{3,5}$/.test(id)) return {data:null, message:'Riot ID biçimi GameName#TagLine olmalı.'}; return id.toLowerCase()==='demooyuncu#tr1'?{data:{id}}:{data:null, message:'Örnek sağlayıcıda bulunamadı. Gerçek Riot araması yapılmadı.'}; },
  getPlayerProfile: () => demo({name:'DemoOyuncu', tag:'TR1', server:'TR', rank:'Gold II', lp:47, role:'Mid', champion:'Ahri'}),
  getMatchHistory: () => demo(matches),
  getMatchDetails: id => { const m = matches.find(x => x.id === +id); if(!m) return demo(null); const players = demoPlayers(m), detail = {...m, players}; return demo({...detail, timeline: NX.engine ? NX.engine.timeline(detail, demoRawTimeline(m), 'demo-me') : null}); },
  platformFor: srv => PLATFORMS[srv] || '',
  getSyncInfo: () => null,
  syncNow: async () => null,
  unlinkAccount: () => {},
  removeAccount: () => {},
  getLpHistory: () => [],
  getMatchSummary: async m => ({status:'demo', local:true, text:NX.engine?.matchSummary ? NX.engine.matchSummary(m, m.timeline) : ''}),
  coachReply: async (q, context) => ({status:'local', data:{text:NX.engine?.coachReply ? NX.engine.coachReply(q, context) : ''}}),
  getChampionData: () => staticData('champion'),
  getItemData: () => staticData('item'),
  getRuneData: () => staticData('runesReforged'),
  getSummonerData: () => staticData('summoner'),
  getMatchupData: () => Promise.resolve({status:'unavailable', data:null}),
  getBuildRecommendations: () => Promise.resolve({status:'unavailable', data:null}),
  getPlayerInsights: () => {
    const losses = matches.filter(m => !m.win), wins = matches.filter(m => m.win);
    const avg = a => a.length ? a.reduce((s,m) => s+m.d,0)/a.length : null;
    const out = [];
    if(losses.length && wins.length) out.push(`Kaybettiğin maçlarda ortalama ${avg(losses).toFixed(1)} kez ölüyorsun, kazandıklarında ${avg(wins).toFixed(1)}.`);
    out.push(`Son ${matches.length} maçın ${matches.filter(m=>m.champion==='Ahri').length} tanesinde Ahri oynadın.`);
    return demo(out);
  },
  img: (kind, file) => `${DD}/cdn/${version}/img/${kind}/${file}`,
  runeImg: path => `${DD}/cdn/img/${path}`
};
})();
