// PC'de çalışır: node companion.js  (RIOT_CA=riotgames.pem, ORIGIN=site adresi)
const http=require('http'), https=require('https'), fs=require('fs'), crypto=require('crypto');
const token=crypto.randomBytes(16).toString('hex'), ca=fs.readFileSync(process.env.RIOT_CA);
const read = () => new Promise((ok,no)=>https.get('https://127.0.0.1:2999/liveclientdata/allgamedata',{ca,checkServerIdentity:()=>undefined},r=>{let s='';r.on('data',c=>s+=c);r.on('end',()=>{try{ok(JSON.parse(s))}catch(e){no(e)}})}).on('error',no));
http.createServer(async(req,res)=>{
  res.setHeader('Access-Control-Allow-Origin',process.env.ORIGIN);
  res.setHeader('Access-Control-Allow-Headers','Authorization');
  if(req.method==='OPTIONS') return res.end();
  if(req.headers.authorization!==`Bearer ${token}`){res.statusCode=401;return res.end();}
  try{ const g=await read(), a=g.activePlayer; // yalnızca kendi verin
    res.end(JSON.stringify({time:g.gameData.gameTime, level:a.level, gold:a.currentGold}));
  }catch(e){res.statusCode=503;res.end();}
}).listen(21337,'127.0.0.1',()=>console.log('Eşleştirme kodu:',token));
