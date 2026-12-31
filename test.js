const assert=require('assert');const store={};
global.window=global;global.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v};
global.setTimeout=(f)=>f();
for(const f of ['core','engine','data'])require('./js/'+f+'.js');
const res=(status,body)=>({ok:status===200,status,headers:{get:()=>null},json:async()=>body});
(async()=>{
  let n=0;global.fetch=async()=>++n<2?res(429):res(200,{x:1});
  assert.equal((await NX.fetchCached('a',1e6)).status,'live');assert.equal(n,2);
  assert.equal((await NX.fetchCached('a',1e6)).status,'cached');
  global.fetch=async()=>{throw 1};
  assert.equal((await NX.fetchCached('a',-1)).status,'stale');
  assert.equal((await NX.fetchCached('b',1)).status,'error');
  assert.equal((await NX.data.findAccount('Yok#TR1')).data,null);
  assert.ok((await NX.data.findAccount('DemoOyuncu#TR1')).data);
  assert.equal(NX.engine.performance([],10).count,0);
  assert.equal(NX.engine.coach({phase:'Erken',match:'Eşit',jungle:'Görünmüyor',objective:'Yok',deaths:'3'})[0].p,0);
  console.log('Testler geçti');
})();
