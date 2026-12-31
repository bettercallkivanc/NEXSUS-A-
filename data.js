// Veri katmanı. Ekranlar veriye yalnızca NX.data üzerinden ulaşır.
window.NX = window.NX || {};
(() => {
const M = (id, champion, win, k, d, a, cs, min, role, vision, damage, gold, date) =>
  ({id, champion, win, k, d, a, cs, min, role, vision, damage, gold, date});
const matches = [
  M(1,'Ahri',true,8,3,9,214,31,'Mid',24,24100,13200,'2026-12-30'),
  M(2,'Orianna',false,3,6,7,198,29,'Mid',19,18800,10900,'2026-12-29'),
  M(3,'Ahri',true,11,2,6,187,26,'Mid',21,22500,12400,'2026-12-28'),
  M(4,'Syndra',false,4,7,3,231,34,'Mid',17,21300,12100,'2026-12-27'),
  M(5,'Ahri',true,6,4,12,205,30,'Mid',28,19900,11800,'2026-12-26')];
const demo = v => Promise.resolve(NX.envelope({status:'demo', data:v, at:Date.now()},'Örnek veri',null));
const DD = 'https://ddragon.leagueoflegends.com';
let version;
const HOUR = 36e5;
async function staticData(path){
  const v = await NX.fetchCached(DD+'/api/versions.json', HOUR);
  if(!v.data) return NX.envelope(v,'Data Dragon',null);
  version = v.data[0];
  const r = await NX.fetchCached(`${DD}/cdn/${version}/data/tr_TR/${path}.json`, 24*HOUR);
  if(r.data?.version) version = r.data.version;
  return NX.envelope(r,'Data Dragon',version);
}
NX.data = {
  getChampionDetail: id => staticData('champion/'+encodeURIComponent(id)),
  // Sahte sağlayıcı. Gerçek sürümde kendi sunucuna istek atacak.
  findAccount: async id => { await NX.wait(400); if(!/^[^#]{3,16}#[^#]{3,5}$/.test(id)) return {data:null, message:'Riot ID biçimi GameName#TagLine olmalı.'}; return id.toLowerCase()==='demooyuncu#tr1'?{data:{id}}:{data:null, message:'Örnek sağlayıcıda bulunamadı. Gerçek Riot araması yapılmadı.'}; },
  getPlayerProfile: () => demo({name:'DemoOyuncu', tag:'TR1', server:'TR', rank:'Gold II', lp:47, role:'Mid', champion:'Ahri'}),
  getMatchHistory: () => demo(matches),
  getMatchDetails: id => demo(matches.find(m => m.id === +id) || null),
  getChampionData: () => staticData('champion'),
  getItemData: () => staticData('item'),
  getRuneData: () => staticData('runesReforged'),
  getMatchupData: () => Promise.resolve({status:'unavailable', data:null}),
  getBuildRecommendations: () => Promise.resolve({status:'unavailable', data:null}),
  getPlayerInsights: () => {
    const losses = matches.filter(m => !m.win), avg = a => a.reduce((s,m) => s+m.d,0)/a.length;
    return demo([`Kaybettiğin maçlarda ortalama ${avg(losses).toFixed(1)} kez ölüyorsun, kazandıklarında ${avg(matches.filter(m=>m.win)).toFixed(1)}.`,
      `Son ${matches.length} maçın ${matches.filter(m=>m.champion==='Ahri').length} tanesinde Ahri oynadın.`]);
  },
  img: (kind, file) => `${DD}/cdn/${version}/img/${kind}/${file}`,
  runeImg: path => `${DD}/cdn/img/${path}`
};
})();
