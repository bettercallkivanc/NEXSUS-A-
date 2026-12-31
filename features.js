(() => {
const {ui, data, engine} = NX, {esc, card, badge, select} = ui;
const $ = s => document.querySelector(s);
const load = (k,d) => { try{ return JSON.parse(localStorage.getItem('nx-'+k)) ?? d; }catch(e){ return d; } };
const save = (k,v) => { try{ localStorage.setItem('nx-'+k, JSON.stringify(v)); }catch(e){} };
const strip = s => esc(String(s).replace(/<[^>]*>/g,' '));
const when = r => r.fetchedAt ? `<p class="muted">Kaynak ${r.source}, patch ${r.patchVersion}, alınma ${new Date(r.fetchedAt).toLocaleString('tr-TR')} ${badge(r.status)}</p>` : '';
const champLink = c => `<a class="chip" href="#champion-${c.id}">${esc(c.name)}</a> `;
const kit = d => [['Pasif',d.passive],...d.spells.map((s,i)=>['QWER'[i],s])].map(([k,s])=>`<details><summary>${k}: ${esc(s.name)}${s.cooldownBurn?` (bekleme ${s.cooldownBurn} sn)`:''}</summary><p>${strip(s.description)}</p></details>`).join('');

NX.extra = {
async champions(){
  const r = await data.getChampionData();
  if(!r.data) return card('Şampiyonlar '+badge('error'),'<p>Liste alınamadı. Bağlantını kontrol edip sayfayı yenile.</p>');
  const all=Object.values(r.data.data), pick=ids=>ids.map(i=>all.find(c=>c.id===i)).filter(Boolean).map(champLink).join('')||'<span class="muted">Henüz yok.</span>';
  return `<h1>Şampiyonlar</h1>${when(r)}`+card('Favoriler',pick(load('fav',[])))+card('Son baktıkların',pick(load('recent',[])))+card('Tümü',`<input id="cq" placeholder="İsimle ara" aria-label="Şampiyon ara"><p id="cl">${all.map(champLink).join('')}</p>`);
},
async champion(id){
  const r = await data.getChampionDetail(id);
  const d = r.data?.data[id];
  if(!d) return card('Şampiyon bulunamadı','<a href="#champions">Listeye dön</a>');
  save('recent',[id,...load('recent',[]).filter(x=>x!==id)].slice(0,6));
  return `<h1>${esc(d.name)}</h1><p>${esc(d.title)}. Kaynak tipi: ${esc(d.partype||'yok')}.</p><button id="fav" data-id="${id}" aria-pressed="${load('fav',[]).includes(id)}">Favori</button>`+card('Yetenekler',kit(d))+when(r);
},
async counter(){
  const s=NX.state, out=[`<h1>Counter Lab</h1><div class="row"><button data-pick="mine">${s.mine?esc(s.mine.name):'Şampiyonunu seç'}</button><button data-pick="enemy">${s.enemy?esc(s.enemy.name):'Rakibi seç'}</button></div>`];
  out.push(card('Eşleşme istatistiği '+badge('unavailable'),'<p>Skor, win rate ve örneklem için istatistik kaynağı bağlı değil.</p>'));
  if(s.enemy){
    const r=await data.getChampionDetail(s.enemy.id), d=r.data?.data[s.enemy.id];
    out.push(card('Rakibin tehditleri', d?kit(d)+(d.enemytips.length?`<h3>Riot’un ipuçları</h3>${d.enemytips.map(t=>`<p>${strip(t)}</p>`).join('')}`:'')+when(r):'<p>Yetenek verisi alınamadı.</p>'));
  } else out.push(card('Rakibin tehditleri','<p>Rakibi seçince yetenekleri ve bekleme süreleri burada açılır.</p>'));
  out.push(card('Koridor planı','<p><b>Seviye 1-3:</b> Rakip ana yeteneğini boşa atınca kısa takas yap.</p><p><b>Seviye 6:</b> Rakibin ultisini hesaba katmadan ileri durma.</p><p><b>Recall:</b> Dalgayı kuleye itip dön.</p><p><b>Dalga:</b> Gank riski varsa kendi tarafında tut, objective öncesi it.</p><p class="muted">Genel ilkeler; şampiyona özel değil.</p>'));
  return out.join('');
},
async coach(){
  return `<h1>AI Coach</h1><p class="muted">Kural motoru. Canlı oyun verisi almıyor, durumu sen giriyorsun.</p><div class="row">${select('phase','Aşama',['Erken','Orta','Geç'])}${select('match','Durum',['Eşit','Geride','Önde'])}${select('jungle','Rakip ormancı',['Görünüyor','Görünmüyor'],'Görünmüyor')}${select('objective','Objective',['Yok','Ejder','Baron'])}${select('deaths','Son ölüm',['0','1','2','3'])}</div><div id="recs"></div>`;
},
async review(){
  const h=await data.getMatchHistory();
  const rows=[10,20,50].map(n=>{const p=engine.performance(h.data,n); return p.count?`<tr><td>Son ${n}</td><td>${p.count}${p.enough?'':' (yetersiz)'}</td><td>%${Math.round(p.win*100)}</td><td>${p.kda.toFixed(2)}</td><td>${p.cs.toFixed(1)}</td><td>${p.trend}</td></tr>`:'';}).join('');
  return `<h1>Match Review ${badge(h.status)}</h1>`+card('Gelişim',rows?`<div class="scroll"><table><tr><th>Dönem</th><th>Maç</th><th>Kazanma</th><th>KDA</th><th>CS/dk</th><th>KDA trendi</th></tr>${rows}</table></div>`:'<p>Maç geçmişi boş.</p>')+card('Maçlar',h.data.map(m=>`<details><summary>${m.champion}, ${m.win?'galibiyet':'yenilgi'}, ${m.k}/${m.d}/${m.a}, ${m.date}</summary>${engine.review(m,h.data).map(t=>`<p>${t}</p>`).join('')}<a class="chip" href="#match-${m.id}">Detay</a></details>`).join('')||'<p>Maç yok.</p>');
},
async settings(){
  const linked=load('linked',null);
  return `<h1>Ayarlar</h1>`+card('Riot hesabı',`<p id="acc">${linked?`Bağlı: ${esc(linked)}`:'Bağlı değil'}</p><div class="row"><input id="rid" placeholder="GameName#TagLine" aria-label="Riot ID">${select('srv','Sunucu',['TR','EUW','EUNE','NA','KR'])}<button id="find">Hesabı ara</button>${linked?'<button id="unlink">Bağlantıyı kaldır</button>':''}</div><div id="found"></div><p class="muted">Gerçek arama için güvenli bir sunucu gerekiyor. ${NX.API?'':'Şu an yalnızca örnek hesap DemoOyuncu#TR1 bulunur.'} Riot ID aramak hesabın sana ait olduğunu doğrulamaz.</p>`)+
  card('Görünüm',`<label><input type="checkbox" id="calm" ${load('calm',false)?'checked':''}> Animasyonları azalt</label>`)+card('Hata kayıtları',NX.log.map(esc).join('<br>')||'Kayıt yok.');
}};

NX.binds = {
  champions(){ $('#cq') && ($('#cq').oninput=e=>document.querySelectorAll('#cl a').forEach(a=>a.hidden=!a.textContent.toLocaleLowerCase('tr').includes(e.target.value.toLocaleLowerCase('tr')))); },
  champion(){ const b=$('#fav'); b && (b.onclick=()=>{const l=load('fav',[]), id=b.dataset.id, on=!l.includes(id); save('fav',on?[...l,id]:l.filter(x=>x!==id)); b.setAttribute('aria-pressed',on);}); },
  coach(){
    const f=()=>{const c=Object.fromEntries(['phase','match','jungle','objective','deaths'].map(k=>[k,$('#'+k).value])); $('#recs').innerHTML=engine.coach(c).map(r=>card(`${['Kritik','Yüksek','Orta','Düşük'][r.p]}: ${r.s}`,`<p><b>Yap:</b> ${r.a}</p><p><b>Neden:</b> ${r.w}</p><p><b>Risk:</b> ${r.k}</p><p><b>Sonraki kontrol:</b> ${r.n}</p>`)).join('');};
    ['phase','match','jungle','objective','deaths'].forEach(k=>$('#'+k).onchange=f); f();
  },
  settings(rerender){
    $('#find').onclick=async()=>{ const id=$('#rid').value.trim(); $('#found').innerHTML='<p>Aranıyor…</p>';
      const r=await data.findAccount(id,$('#srv').value);
      $('#found').innerHTML=r.data?`<p>Hesap bulundu: ${esc(id)}</p><button id="ok">Onayla ve bağla</button>`:`<p>${r.message}</p>`;
      if(r.data) $('#ok').onclick=()=>{save('linked',id); rerender();}; };
    if($('#unlink')) $('#unlink').onclick=()=>{save('linked',null); rerender();};
  },
  async build(){
    const r=await data.getChampionData(); if(!r.data) return;
    const all=Object.values(r.data.data), picked=[];
    $('#view').insertAdjacentHTML('beforeend',card('Rakip takım analizi',`<input id="en" list="ens" placeholder="Rakip ekle (en fazla 5)" aria-label="Rakip ekle"><datalist id="ens">${all.map(c=>`<option value="${esc(c.name)}">`).join('')}</datalist><p id="comp">Rakipleri ekle.</p>`));
    $('#en').onchange=e=>{const c=all.find(x=>x.name===e.target.value); if(c&&picked.length<5&&!picked.includes(c)) picked.push(c); e.target.value=''; if(!picked.length) return; const a=engine.composition(picked); $('#comp').textContent=`${picked.map(x=>x.name).join(', ')}. ${a.type}. ${a.note} (Data Dragon puanlarından kaba tahmin.)`;};
  }
};
})();
