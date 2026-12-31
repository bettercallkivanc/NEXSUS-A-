window.NX = window.NX || {};
(() => {
const mem = {};
const read = k => { if(mem[k]) return mem[k]; try{ return JSON.parse(localStorage.getItem('nx-c:'+k)); }catch(e){ return null; } };
const write = (k,v) => { mem[k]=v; try{ localStorage.setItem('nx-c:'+k, JSON.stringify(v)); }catch(e){} };
const log = [];
NX.log = log;
NX.wait = ms => new Promise(r => setTimeout(r, ms));
// TTL'li önbellek, 429/5xx için üstel bekleme, ağ yoksa eski veriyi işaretleyerek döndürür
NX.fetchCached = async (url, ttl) => {
  const hit = read(url);
  if(hit && Date.now()-hit.at < ttl) return {status:'cached', data:hit.data, at:hit.at};
  for(let i=0;i<3;i++){
    try{
      const r = await fetch(url);
      if(r.ok){ const rec={at:Date.now(), data:await r.json()}; write(url,rec); return {status:'live', ...rec}; }
      log.push(`${r.status} ${url}`);
      if(r.status!==429 && r.status<500) break;
      await NX.wait((+r.headers?.get('Retry-After') || 2**i)*1000);
    }catch(e){ log.push(`Ağ hatası ${url}`); if(i<2) await NX.wait(2**i*500); }
  }
  return hit ? {status:'stale', data:hit.data, at:hit.at} : {status:'error', data:null, at:null};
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
})();
