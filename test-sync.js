// Sahte Worker yanıtıyla istemci senkron testi: yalnızca yeni maç, eski maçları koruma, 100 sınırı, LP geçmişi.
const assert = require('assert');
const store = {};
global.window = global;
global.localStorage = {getItem:k => store[k] ?? null, setItem:(k,v) => store[k] = v, removeItem:k => delete store[k], get length(){ return Object.keys(store).length; }, key:i => Object.keys(store)[i] ?? null};
global.setTimeout = f => f();
for(const f of ['core','stats','engine','data','ui']) require('./js/' + f + '.js');
NX.API = 'https://worker.test';
require('./js/riot.js');
let playerCalls = 0;
const calls = [];
const res = body => ({ok:true, status:200, headers:{get:() => null}, json:async() => body});
global.fetch = async url => {
  const u = String(url); calls.push(u);
  if(u.includes('/player?')){
    playerCalls++;
    const ids = playerCalls === 1 ? ['TR1_1','TR1_2'] : playerCalls === 2 ? ['TR1_1','TR1_2','TR1_3'] : playerCalls === 3 ? ['TR1_4'] : Array.from({length:105}, (_, i) => 'TR1_' + (200 + i));
    return res({account:{puuid:'p' + playerCalls, gameName:'Test', tagLine:'TR1'}, summoner:{}, ranked:[{queueType:'RANKED_SOLO_5x5', tier:'GOLD', rank:'II', leaguePoints:40 + playerCalls * 7, wins:10, losses:8}], mastery:[], matchIds:ids});
  }
  if(u.includes('/match?')){
    const id = new URL(u).searchParams.get('id'), num = (+id.split('_')[1]) || 1;
    return res({metadata:{matchId:id}, info:{gameDuration:1800, gameCreation:Date.parse('2026-12-' + String(10 + (num % 18)).padStart(2,'0') + 'T10:00:00Z'), queueId:420, participants:[{puuid:'p' + (playerCalls || 1), championName:'Ahri', win:num !== 2, kills:num % 9 + 4, deaths:2, assists:6, totalMinionsKilled:180 + (num % 40), neutralMinionsKilled:10, teamPosition:'MIDDLE', visionScore:20, totalDamageDealtToChampions:20000, goldEarned:12000, item0:6655, item1:3020, item2:4645}]}});
  }
  throw new Error('Beklenmeyen istek: ' + u);
};
const link = id => { localStorage.setItem('nx-pending', JSON.stringify({id, platform:'tr1'})); localStorage.setItem('nx-linked', JSON.stringify(id)); localStorage.setItem('nx-srv', JSON.stringify('TR')); };
(async () => {
  const f = await NX.data.findAccount('Test#TR1', 'TR'); assert(f.data, 'hesap bulunmalı');
  link('Test#TR1');
  const p = await NX.data.getPlayerProfile(); assert.equal(p.data.name, 'Test');
  assert.equal((await NX.data.getMatchHistory()).data.length, 2);
  assert.equal(NX.data.getLpHistory().length, 1);
  assert.equal(calls.filter(x => x.includes('/match?')).length, 2, 'ilk senkron 2 maç indirir');
  await NX.data.syncNow();
  const h2 = await NX.data.getMatchHistory();
  assert.equal(h2.data.length, 3, 'eski 2 maç korunur, yeni 1 maç eklenir');
  assert.equal(calls.filter(x => x.includes('/match?')).length, 3, 'eski maçlar ikinci kez indirilmez');
  const lp = NX.data.getLpHistory();
  assert.equal(lp.length, 2, 'her yenilemede LP kaydı eklenir');
  assert(lp[0].at && lp[0].rank === 'GOLD II' && lp[0].lp !== lp[1].lp, 'LP kaydı tarih, rank ve LP taşır');
  await NX.data.syncNow();
  const h3 = await NX.data.getMatchHistory();
  assert.equal(h3.data.length, 4, 'kimlik listesi kaysa da eski maçlar kalır');
  assert(h3.data.some(m => String(m.id) === 'TR1_1'), 'en eski maç silinmedi');
  NX.data.unlinkAccount();
  assert.equal(store['nx-acct-tr1-test#tr1'], undefined, 'bağlantı kalkınca hesap kaydı silinir');
  // 100 maç sınırı
  const f2 = await NX.data.findAccount('Test#TR2', 'TR'); assert(f2.data);
  link('Test#TR2');
  const p2 = await NX.data.getPlayerProfile(); assert.equal(p2.data.name, 'Test');
  const h4 = await NX.data.getMatchHistory();
  assert.equal(h4.data.length, 100, 'cihazda en çok 100 maç tutulur');
  assert.equal(Object.keys(NX.stats.trends(h4.data).metrics.kda.values).length, 20);
  console.log('Senkron testleri geçti (sahte Worker yanıtıyla)');
})().catch(e => { console.error(e); process.exit(1); });
