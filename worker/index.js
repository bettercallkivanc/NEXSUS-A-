// Cloudflare Worker: Riot anahtarı yalnızca burada (env.RIOT_API_KEY)
const REGION = {tr1:['europe','europe'],euw1:['europe','europe'],eun1:['europe','europe'],na1:['americas','americas'],kr:['asia','asia'],oc1:['americas','sea']};
const hits = new Map();
export default { async fetch(req, env){
  const headers = {'Access-Control-Allow-Origin':env.ALLOWED_ORIGIN,'Content-Type':'application/json','Vary':'Origin'};
  const send = (s,b,extra={}) => new Response(JSON.stringify(b),{status:s,headers:{...headers,...extra}});
  if(req.headers.get('Origin')!==env.ALLOWED_ORIGIN) return send(403,{error:'origin'});
  const ip=req.headers.get('CF-Connecting-IP'), min=Math.floor(Date.now()/6e4), h=hits.get(ip);
  const n = h?.min===min ? h.n+1 : 1; hits.set(ip,{min,n});
  if(n>20) return send(429,{error:'limit'},{'Retry-After':'60'});
  const url=new URL(req.url), platform=url.searchParams.get('platform'), reg=REGION[platform];
  const [name,tag,...rest]=(url.searchParams.get('riotId')||'').split('#');
  if(url.pathname!=='/player'||!reg||!name||!tag||rest.length) return send(400,{error:'input'});
  const riot = async (host,path) => {
    const r = await fetch(`https://${host}.api.riotgames.com${path}`,{headers:{'X-Riot-Token':env.RIOT_API_KEY}});
    if(!r.ok) throw {status:r.status, retry:r.headers.get('Retry-After')};
    return r.json();
  };
  try{
    const acc = await riot(reg[0], `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`);
    const p = acc.puuid;
    const [summoner,ranked,mastery,ids] = await Promise.all([
      riot(platform,`/lol/summoner/v4/summoners/by-puuid/${p}`),
      riot(platform,`/lol/league/v4/entries/by-puuid/${p}`),
      riot(platform,`/lol/champion-mastery/v4/champion-masteries/by-puuid/${p}/top?count=5`),
      riot(reg[1],`/lol/match/v5/matches/by-puuid/${p}/ids?count=10`)]);
    const matches = await Promise.all(ids.map(async id => {
      const key = new Request(`https://cache.nexus/${id}`), hit = await caches.default.match(key);
      if(hit) return hit.json();
      const m = await riot(reg[1],`/lol/match/v5/matches/${id}`);
      await caches.default.put(key,new Response(JSON.stringify(m),{headers:{'Cache-Control':'max-age=86400'}}));
      return m;
    }));
    return send(200,{account:acc,summoner,ranked,mastery,matches});
  }catch(e){ console.log('riot hata', e.status); return send(e.status||502,{error:'riot'},e.retry?{'Retry-After':e.retry}:{}); }
}};
