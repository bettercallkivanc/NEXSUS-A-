// Cloudflare Worker: Riot anahtarı yalnızca burada (env.RIOT_API_KEY)
// Rotalar: /player (hesap + rank + ustalık + son maç kimlikleri), /match, /timeline
const REGION = {tr1:['europe','europe'],euw1:['europe','europe'],eun1:['europe','europe'],na1:['americas','americas'],br1:['americas','americas'],kr:['asia','asia'],jp1:['asia','asia'],oc1:['sea','sea']};
const LIMIT = 120; // istek / dakika / IP
const TTL = {account:36e5, summoner:36e5, ranked:9e5, mastery:36e5, ids:3e5, match:864e5, timeline:864e5};
const hits = new Map();
const enc = encodeURIComponent;
export default { async fetch(req, env){
  const headers = {'Access-Control-Allow-Origin':env.ALLOWED_ORIGIN || '', 'Access-Control-Expose-Headers':'Retry-After', 'Content-Type':'application/json', 'Vary':'Origin'};
  const send = (s,b,extra={}) => new Response(JSON.stringify(b),{status:s,headers:{...headers,...extra}});
  if(req.method === 'OPTIONS') return new Response(null,{status:204,headers});
  if(req.headers.get('Origin') !== env.ALLOWED_ORIGIN) return send(403,{error:'origin'});
  const ip = req.headers.get('CF-Connecting-IP') || 'unknown', min = Math.floor(Date.now()/6e4), h = hits.get(ip);
  const n = h?.min === min ? h.n + 1 : 1;
  if(hits.size > 1000) for(const [k,v] of hits) if(v.min !== min) hits.delete(k);
  hits.set(ip,{min,n});
  if(n > LIMIT) return send(429,{error:'rate_limit'},{'Retry-After':'60'});
  const url = new URL(req.url), platform = url.searchParams.get('platform'), reg = REGION[platform];
  if(!reg) return send(400,{error:'input'});
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  async function cached(name, ttl, fn){
    if(!cache) return fn();
    const key = new Request(`https://cache.nexus/${name}`);
    const hit = await cache.match(key);
    if(hit) return hit.json();
    const data = await fn();
    await cache.put(key, new Response(JSON.stringify(data),{headers:{'Cache-Control':`max-age=${ttl}`}}));
    return data;
  }
  async function riot(host, path){
    const r = await fetch(`https://${host}.api.riotgames.com${path}`,{headers:{'X-Riot-Token':env.RIOT_API_KEY}});
    if(!r.ok){
      const map = {404:'not_found',401:'auth',403:'auth',429:'rate_limit'};
      throw {status:r.status, code:map[r.status] || 'riot', retry:r.headers.get('Retry-After') || (r.status === 429 ? '1' : null)};
    }
    return r.json();
  }
  try{
    if(url.pathname === '/player'){
      const raw = url.searchParams.get('riotId') || '', parts = raw.split('#'), [name, tag] = parts;
      if(parts.length !== 2 || !name || !tag || name.length > 32 || tag.length > 16) return send(400,{error:'input'});
      const acc = await cached(`account/${platform}/${enc(raw.toLowerCase())}`, TTL.account, () => riot(reg[0], `/riot/account/v1/accounts/by-riot-id/${enc(name)}/${enc(tag)}`));
      const p = acc.puuid;
      const [summoner, ranked, mastery, ids] = await Promise.all([
        cached(`summoner/${platform}/${p}`, TTL.summoner, () => riot(platform, `/lol/summoner/v4/summoners/by-puuid/${p}`)),
        cached(`ranked/${platform}/${p}`, TTL.ranked, () => riot(platform, `/lol/league/v4/entries/by-puuid/${p}`)),
        cached(`mastery/${platform}/${p}`, TTL.mastery, () => riot(platform, `/lol/champion-mastery/v4/champion-masteries/by-puuid/${p}/top?count=5`)),
        cached(`ids/${platform}/${p}`, TTL.ids, () => riot(reg[1], `/lol/match/v5/matches/by-puuid/${p}/ids?start=0&count=10`))
      ]);
      return send(200,{account:acc, summoner, ranked, mastery, matchIds:Array.isArray(ids) ? ids : []});
    }
    if(url.pathname === '/match' || url.pathname === '/timeline'){
      const id = url.searchParams.get('id') || '';
      if(!/^[A-Za-z0-9_]+$/.test(id) || id.length > 64) return send(400,{error:'input'});
      const tl = url.pathname === '/timeline';
      const data = await cached(`${tl ? 'timeline' : 'match'}/${reg[1]}/${id}`, tl ? TTL.timeline : TTL.match, () => riot(reg[1], `/lol/match/v5/matches/${id}${tl ? '/timeline' : ''}`));
      return send(200,data);
    }
    return send(404,{error:'route'});
  }catch(e){
    if(e?.status) console.log('riot hata', e.status, e.code);
    const status = e?.status === 400 ? 400 : [401,403,404,429].includes(e?.status) ? e.status : 502;
    return send(status,{error:e?.code || 'riot'}, e?.retry ? {'Retry-After':e.retry} : {});
  }
}};
