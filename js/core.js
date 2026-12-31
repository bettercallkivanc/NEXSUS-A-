window.NX = window.NX || {};
(() => {
const mem = {};
const read = k => { if(mem[k]) return mem[k]; try{ return JSON.parse(localStorage.getItem('nx-c:'+k)); }catch(e){ return null; } };
const write = (k,v) => { mem[k]=v; try{ localStorage.setItem('nx-c:'+k, JSON.stringify(v)); }catch(e){} };
const log = [];
NX.log = log;
NX.wait = ms => new Promise(r => setTimeout(r, ms));
// TTL'li önbellek, 429/5xx için üstel bekleme, ağ yoksa eski veriyi işaretleyerek döndürür
NX.fetchCached = async (url, ttl, force) => {
  const hit = force ? null : read(url);
  if(hit && Date.now()-hit.at < ttl) return {status:'cached', data:hit.data, at:hit.at};
  let code = null, retryAfter = null;
  for(let i=0;i<3;i++){
    try{
      const r = await fetch(url);
      if(r.ok){ const rec={at:Date.now(), data:await r.json()}; write(url,rec); return {status:'live', ...rec}; }
      retryAfter = +r.headers?.get('Retry-After') || null;
      try{ const b = await r.json(); code = b?.error || null; }catch(e){}
      log.push(`${r.status} ${url}`);
      if(r.status === 429){ if(retryAfter !== null && retryAfter > 5) break; if(i<2) await NX.wait((retryAfter ?? 2**i)*1000); continue; }
      if(r.status < 500) break;
      if(i<2) await NX.wait(2**i*1000);
    }catch(e){ log.push(`Ağ hatası ${url}`); if(i<2) await NX.wait(2**i*500); }
  }
  return hit ? {status:'stale', data:hit.data, at:hit.at, code, retryAfter} : {status:'error', data:null, at:null, code, retryAfter};
};
// JSON gönderimi (AI özeti / koç sohbeti). Anahtar istemcide tutulmaz.
NX.postJSON = async (url, body) => {
  try{
    const r = await fetch(url, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body || {})});
    let data = null; try{ data = await r.json(); }catch(e){}
    if(r.ok) return {status:'live', at:Date.now(), data};
    const retryAfter = +r.headers?.get('Retry-After') || data?.retryAfter || null;
    log.push(`${r.status} ${url}`);
    return {status:'error', at:null, data:null, code:data?.error || 'http', retryAfter};
  }catch(e){ log.push(`Ağ hatası ${url}`); return {status:'error', at:null, data:null, code:'network', retryAfter:null}; }
};
NX.envelope = (r, source, patchVersion) => ({...r, source, patchVersion, fetchedAt:r.at, confidence:r.data?(r.status==='demo'?'örnek':'resmi'):null, isCached:['cached','stale'].includes(r.status), isDemo:r.status==='demo'});
// Tüm nx- kayıtlarını ve bellekteki önbelleği siler (Ayarlar > Kayıtlarımı sil).
NX.clearAll = () => {
  for(const k of Object.keys(mem)) delete mem[k];
  try{
    const keys = [];
    if(typeof localStorage.length === 'number' && typeof localStorage.key === 'function'){
      for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k) keys.push(k); }
    } else keys.push(...Object.keys(localStorage));
    keys.forEach(k => { if(k.startsWith('nx-')) localStorage.removeItem(k); });
  }catch(e){}
  log.length = 0;
};
// Bir hesaba ait yerel önbelleği (profil, maçlar, zaman çizelgesi) siler.
NX.clearAccount = (platform, id) => {
  const pref = `acct-${platform}-${String(id).toLowerCase()}`;
  const riotParam = ('riotId=' + encodeURIComponent(String(id))).toLowerCase();
  const platformParam = ('platform=' + platform + '&').toLowerCase();
  const matchKey = k => k.startsWith('nx-' + pref) || (k.startsWith('nx-c:') && (k.toLowerCase().includes(riotParam) || k.toLowerCase().includes(platformParam)));
  for(const k of Object.keys(mem)) if(k.startsWith(pref) || k.toLowerCase().includes(riotParam) || k.toLowerCase().includes(platformParam)) delete mem[k];
  try{
    const keys = [];
    if(typeof localStorage.length === 'number' && typeof localStorage.key === 'function'){
      for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k) keys.push(k); }
    } else keys.push(...Object.keys(localStorage));
    keys.forEach(k => { if(matchKey(k)) localStorage.removeItem(k); });
  }catch(e){}
};
})();
