// Cloudflare Worker: Riot anahtarı yalnızca burada (env.RIOT_API_KEY)
// Rotalar: /player (hesap + rank + ustalık + son maç kimlikleri), /match, /timeline
const REGION = {tr1:['europe','europe'],euw1:['europe','europe'],eun1:['europe','europe'],na1:['americas','americas'],br1:['americas','americas'],kr:['asia','asia'],jp1:['asia','asia'],oc1:['sea','sea']};
const LIMIT = 120; // istek / dakika / IP
const TTL = {account:36e5, summoner:36e5, ranked:9e5, mastery:36e5, ids:3e5, match:864e5, timeline:864e5};
const hits = new Map();
const aiDay = new Map();
const enc = encodeURIComponent;
// Sağlayıcı değiştirilebilir: AI_PROVIDER=openai (OpenAI uyumlu) veya gemini.
const AI_PROVIDERS = {
  async openai(env, system, prompt){
    const r = await fetch(env.AI_API_URL || 'https://api.openai.com/v1/chat/completions', {method:'POST', headers:{'Content-Type':'application/json', Authorization:`Bearer ${env.AI_API_KEY}`}, body:JSON.stringify({model:env.AI_MODEL || 'gpt-4o-mini', messages:[{role:'system', content:system},{role:'user', content:prompt}], max_tokens:Math.min(600, Math.max(60, +env.AI_MAX_TOKENS || 250)), temperature:0.3})});
    if(!r.ok) throw {ai:true, status:r.status};
    const j = await r.json();
    return j?.choices?.[0]?.message?.content?.trim() || '';
  },
  async gemini(env, system, prompt){
    const model = env.AI_MODEL || 'gemini-2.0-flash';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${enc(model)}:generateContent`, {method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':env.AI_API_KEY}, body:JSON.stringify({systemInstruction:{parts:[{text:system}]}, contents:[{parts:[{text:prompt}]}], generationConfig:{maxOutputTokens:Math.min(600, Math.max(60, +env.AI_MAX_TOKENS || 250)), temperature:0.3}})});
    if(!r.ok) throw {ai:true, status:r.status};
    const j = await r.json();
    return (j?.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
  }
};
async function handleAI(req, env, send, ip){
  const day = new Date().toISOString().slice(0,10), key = ip + ':' + day;
  const limit = Math.max(1, Math.min(100, +env.AI_DAILY_LIMIT || 10)), used = aiDay.get(key) || 0;
  if(used >= limit) return send(429,{error:'ai_limit'},{'Retry-After':'86400'});
  let body; try{ body = await req.json(); }catch(e){ return send(400,{error:'input'}); }
  const kind = body?.kind;
  if(kind !== 'summary' && kind !== 'chat') return send(400,{error:'input'});
  let system, prompt;
  if(kind === 'summary'){
    const m = body.match || {};
    if(!(Number(m.gameDuration) > 0)) return send(400,{error:'not_finished'}); // yalnızca bitmiş maç
    const clean = {champion:String(m.champion || '').slice(0,40), items:(Array.isArray(m.items) ? m.items : []).slice(0,7).map(x => String(x).slice(0,50)), win:!!m.win, k:+m.k || 0, d:+m.d || 0, a:+m.a || 0, cs:+m.cs || 0, min:+m.min || 0, role:String(m.role || '').slice(0,20), vision:+m.vision || 0, damage:+m.damage || 0, gold:+m.gold || 0, earlyDeaths:Number.isFinite(+m.earlyDeaths) ? +m.earlyDeaths : null, myObjectives:Number.isFinite(+m.myObjectives) ? +m.myObjectives : null, teamObjectives:Number.isFinite(+m.teamObjectives) ? +m.teamObjectives : null};
    system = 'Sen League of Legends maç sonu koçusun. Yalnızca verilen bitmiş maç verisini kullan. Kısa, Türkçe, 3-5 cümle yaz. Canlı oyun talimatı verme. Verilmeyen item, şampiyon veya rune adı uydurma.';
    prompt = JSON.stringify(clean);
  } else {
    const q = String(body.question || '').trim().slice(0,500);
    if(!q) return send(400,{error:'input'});
    const ctx = body.context && typeof body.context === 'object' ? Object.fromEntries(Object.entries(body.context).slice(0,8).map(([k,v]) => [String(k).slice(0,30), String(v).slice(0,40)])) : {};
    system = 'Sen League of Legends maç öncesi ve sonrası koçusun. Canlı oyun verisi kullanmazsın, anlık yönlendirme yapmazsın. Kısa ve Türkçe yanıt ver.';
    prompt = JSON.stringify({question:q, context:ctx});
  }
  const provider = String(env.AI_PROVIDER || 'openai').toLowerCase(), fn = AI_PROVIDERS[provider];
  if(!env.AI_API_KEY || !fn) return send(503,{error:'ai_unconfigured'});
  try{
    const text = await fn(env, system, prompt);
    if(!text) return send(502,{error:'ai'});
    aiDay.set(key, used + 1);
    if(aiDay.size > 2000) for(const k of aiDay.keys()) if(!k.endsWith(':' + day)) aiDay.delete(k);
    return send(200,{text, provider});
  }catch(e){ return send(502,{error:'ai'}); }
}
export default { async fetch(req, env){
  const headers = {'Access-Control-Allow-Origin':env.ALLOWED_ORIGIN || '', 'Access-Control-Expose-Headers':'Retry-After', 'Access-Control-Allow-Methods':'GET, POST, OPTIONS', 'Access-Control-Allow-Headers':'Content-Type', 'Content-Type':'application/json', 'Vary':'Origin'};
  const send = (s,b,extra={}) => new Response(JSON.stringify(b),{status:s,headers:{...headers,...extra}});
  if(req.method === 'OPTIONS') return new Response(null,{status:204,headers});
  if(req.headers.get('Origin') !== env.ALLOWED_ORIGIN) return send(403,{error:'origin'});
  const ip = req.headers.get('CF-Connecting-IP') || 'unknown', min = Math.floor(Date.now()/6e4), h = hits.get(ip);
  const n = h?.min === min ? h.n + 1 : 1;
  if(hits.size > 1000) for(const [k,v] of hits) if(v.min !== min) hits.delete(k);
  hits.set(ip,{min,n});
  if(n > LIMIT) return send(429,{error:'rate_limit'},{'Retry-After':'60'});
  const url = new URL(req.url), platform = url.searchParams.get('platform'), reg = REGION[platform];
  if(url.pathname === '/ai'){
    if(req.method !== 'POST') return send(405,{error:'method'});
    return handleAI(req, env, send, ip);
  }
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
