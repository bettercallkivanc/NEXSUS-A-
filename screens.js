(() => {
const {data, ui} = NX, {esc, card, stat, badge, select, chart} = ui;
const $ = s => document.querySelector(s);
const load = (k, d) => { try{ return JSON.parse(localStorage.getItem('nx-'+k)) ?? d; }catch(e){ return d; } };
const save = (k, v) => { try{ localStorage.setItem('nx-'+k, JSON.stringify(v)); return true; }catch(e){ return false; } };
const state = {mine:null, enemy:null, items:load('items',[]), runes:load('runes',[])};
const kda = m => ((m.k+m.a)/(m.d||1)).toFixed(2);
const avg = (l,f) => (l.reduce((s,m)=>s+f(m),0)/(l.length||1));
const table = list => list.length ? `<div class="scroll"><table><tr><th>Şampiyon</th><th>Sonuç</th><th>K/D/A</th><th>CS/dk</th><th>Süre</th><th>Rol</th><th>Tarih</th><th></th></tr>${list.map(m=>`<tr><td>${m.champion}</td><td>${m.win?'Galibiyet':'Yenilgi'}</td><td>${m.k}/${m.d}/${m.a}</td><td>${(m.cs/m.min).toFixed(1)}</td><td>${m.min} dk</td><td>${m.role}</td><td>${m.date}</td><td><a style="color:var(--ice)" href="#match-${m.id}">İncele</a></td></tr>`).join('')}</table></div>` : '<p class="muted">Bu filtrede maç yok. Filtreyi değiştir.</p>';
const stats = l => `<div class="grid">${stat('Kazanma oranı','%'+Math.round(avg(l,m=>+m.win)*100))}${stat('KDA',avg(l,m=>+kda(m)).toFixed(2))}${stat('CS / dk',avg(l,m=>m.cs/m.min).toFixed(1))}${stat('Hasar / dk',Math.round(avg(l,m=>m.damage/m.min)))}${stat('Görüş skoru',avg(l,m=>m.vision).toFixed(0))}${stat('Altın / dk',Math.round(avg(l,m=>m.gold/m.min)))}</div>`;
const trend = l => { const o=[...l].reverse(); return card('Gidişat', `<div class="two"><div>${chart(o.map(m=>+kda(m)),'KDA')}</div><div>${chart(o.map(m=>m.cs/m.min),'CS/dk')}</div></div>`); };

async function champPicker(key, title, view){
  const r = await data.getChampionData();
  if(!r.data) return ui.toast('Şampiyon listesi alınamadı. İnternetini kontrol et.');
  ui.modal(`<h2>${title}</h2><div class="row"><input id="q" placeholder="Ara" aria-label="Şampiyon ara"><select id="tag" aria-label="Sınıf"><option value="">Tüm sınıflar</option><option value="Mage">Büyücü</option><option value="Assassin">Suikastçı</option><option value="Fighter">Dövüşçü</option><option value="Tank">Tank</option><option value="Marksman">Nişancı</option><option value="Support">Destek</option></select></div><div class="picks" id="list"></div>`);
  const all = Object.values(r.data.data);
  const draw = () => { $('#list').innerHTML = all.filter(c=>c.name.toLocaleLowerCase('tr').includes($('#q').value.toLocaleLowerCase('tr')) && (!$('#tag').value||c.tags.includes($('#tag').value))).map(c=>`<button data-id="${c.id}"><img loading="lazy" alt="" src="${data.img('champion',c.image.full)}">${esc(c.name)}</button>`).join('') || 'Sonuç yok'; };
  $('#q').oninput = $('#tag').onchange = draw; draw();
  $('#list').onclick = e => { const b=e.target.closest('button'); if(!b) return; state[key]=r.data.data[b.dataset.id]; $('#modal').close(); view(); };
}

const screens = {
async dashboard(){
  const [p,h,i] = await Promise.all([data.getPlayerProfile(), data.getMatchHistory(), data.getPlayerInsights()]);
  const u=p.data;
  return `<h1>Pick better. Build smarter. Play better.</h1>` +
  card(`${u.name}#${u.tag} ${badge(p.status)}`, `<p>${u.server}, Solo/Duo ${u.rank}, ${u.lp} LP. Ana rol ${u.role}, ana şampiyon ${u.champion}. Maç sayısı ${h.data.length}.</p>${p.isDemo?'<p class="muted">Riot hesabı bağlı değil. Gördüğün profil örnektir.</p>':''}`) +
  stats(h.data) + card('Öne çıkanlar '+badge(i.status), i.data.map(t=>`<p>${t}</p>`).join('')) +
  `<div class="row">${[['counter','Counter Lab'],['build','Build Lab'],['coach','AI Coach'],['review','Match Review']].map(x=>`<button data-go="${x[0]}">${x[1]}</button>`).join('')}</div>` +
  card('Son maçlar '+badge(h.status), table(h.data));
},
async counter(){
  const m = await data.getMatchupData();
  const info = c => c ? `<p><b>${esc(c.name)}</b>, ${esc(c.title)}</p><p class="muted">Data Dragon puanları: saldırı ${c.info.attack}/10, savunma ${c.info.defense}/10, büyü ${c.info.magic}/10, oynanış zorluğu ${c.info.difficulty}/10</p>` : '<p class="muted">Henüz seçmedin.</p>';
  return `<h1>Counter Lab</h1><div class="row">${select('lane','Koridor',['Top','Jungle','Mid','ADC','Support'],'Mid')}<button data-pick="mine">Şampiyonunu seç</button><button data-pick="enemy">Rakibi seç</button></div><div class="two">${card('Sen',info(state.mine))}${card('Rakip',info(state.enemy))}</div>` +
  card('Eşleşme istatistiği '+badge(m.status), '<p>Win rate, pick rate ve örneklem için doğrulanmış bir kaynak bağlı değil. Bu yüzden sayı göstermiyorum.</p>') +
  card('Genel oyun planı', '<p><b>Erken:</b> İlk dalgalarda rakibin ana yeteneğini izle, boşa harcadığında kısa takas yap.</p><p><b>Orta:</b> Roam atmadan önce dalgayı it. Objective başlamadan görüş kur.</p><p><b>Geri çekil:</b> Rakip ormancı görünmüyorsa ve dalga karşı taraftaysa ileride durma.</p><p class="muted">Bunlar her eşleşmede geçerli ilkeler, seçtiğin şampiyonlara özel analiz değil.</p>');
},
async build(){
  const [it,ru] = await Promise.all([data.getItemData(), data.getRuneData()]);
  const items = it.data ? Object.entries(it.data.data).filter(([id,x])=>x.gold.purchasable && x.maps['11'] && x.inStore!==false && x.gold.total>=300).filter((e,i,a)=>a.findIndex(f=>f[1].name===e[1].name)===i) : [];
  const btn = (kind,id,name,src) => `<button data-${kind}="${id}" aria-pressed="${state[kind+'s'].includes(String(id))}"><img loading="lazy" alt="" src="${src}">${esc(name)}</button>`;
  return `<h1>Build Lab</h1><div class="row"><button data-pick="mine">${state.mine?esc(state.mine.name):'Şampiyon seç'}</button>${select('threat','Rakip takım',['Karışık','Ağır fiziksel','Ağır büyü','Çok iyileşen'],load('threat','Karışık'))}</div>` +
  card('Ne düşünmelisin', `<p id="why"></p>`) +
  card('Seçimin', `<p>${state.items.map(id=>esc(it.data?.data[id]?.name||id)).join(', ')||'Item seçmedin.'}</p><p>${state.runes.map(id=>esc(ru.data?.flatMap(p=>p.slots.flatMap(s=>s.runes)).find(r=>r.id==id)?.name||id)).join(', ')||'Rune seçmedin.'}</p><div class="row"><button data-act="save">Kaydet</button><button data-act="clear">Temizle</button></div>`) +
  card('Itemler '+badge(it.status), it.data?`<input id="iq" placeholder="Item ara" aria-label="Item ara"><div class="picks" id="items">${items.map(([id,x])=>btn('item',id,x.name,data.img('item',x.image.full))).join('')}</div>`:'<p>Item listesi alınamadı. Bağlantını kontrol edip sayfayı yenile.</p>') +
  card('Rune’lar '+badge(ru.status), ru.data?ru.data.map(p=>`<details><summary>${esc(p.name)}</summary>${p.slots.map(s=>`<div class="picks">${s.runes.map(r=>btn('rune',r.id,r.name,data.runeImg(r.icon))).join('')}</div>`).join('<hr>')}</details>`).join(''):'<p>Rune listesi alınamadı.</p>');
},
async coach(){
  return `<h1>AI Coach</h1><p class="muted">Canlı oyun verisi yok. Durumu sen seçiyorsun, cevaplar sabit kurallardan geliyor.</p><div class="row">${select('sit','Durum',Object.keys(tips),'Rakip dalgayı kuleme itiyor')}</div><section class="card glass" id="tip"></section>`;
},
async review(){
  const h = await data.getMatchHistory();
  return `<h1>Match Review ${badge(h.status)}</h1><div class="row">${select('res','Sonuç',['Tümü','Galibiyet','Yenilgi'])}${select('ch','Şampiyon',['Tümü',...new Set(h.data.map(m=>m.champion))])}</div><section class="card glass" id="list">${table(h.data)}</section>`;
},
async match(id){
  const r = await data.getMatchDetails(id), m=r.data;
  if(!m) return card('Maç bulunamadı','<a href="#review">Maç listesine dön</a>');
  return `<h1>${m.champion}, ${m.win?'galibiyet':'yenilgi'} ${badge(r.status)}</h1>`+
  `<div class="grid">${stat('K/D/A',`${m.k}/${m.d}/${m.a}`)}${stat('CS',m.cs)}${stat('Hasar',m.damage)}${stat('Altın',m.gold)}${stat('Görüş',m.vision)}${stat('Süre',m.min+' dk')}</div>`+
  card('Özet',`<p>${m.d>4?`${m.d} kez öldün. En çok burayı düzeltmen gerekiyor.`:`Sadece ${m.d} kez öldün, hayatta kalman iyiydi.`} Dakikada ${(m.cs/m.min).toFixed(1)} CS aldın.</p>`)+
  card('Sonraki maç için üç hedef','<p>Dakikada en az 7 CS hedefle.<br>En fazla 4 kez öl.<br>Her objective öncesi görüş kur.</p><p class="muted">Zaman çizelgesi verisi olmadığı için olay sırası gösterilmiyor.</p>');
},
async profile(){
  const [p,h] = await Promise.all([data.getPlayerProfile(), data.getMatchHistory()]);
  const names=[...new Set(h.data.map(m=>m.champion))];
  return `<h1>${p.data.name}#${p.data.tag} ${badge(p.status)}</h1>`+stats(h.data)+trend(h.data)+
  card('Şampiyon karşılaştırması',`<div class="scroll"><table><tr><th>Şampiyon</th><th>Maç</th><th>Kazanma</th><th>KDA</th></tr>${names.map(n=>{const l=h.data.filter(m=>m.champion===n);return `<tr><td>${n}</td><td>${l.length}</td><td>%${Math.round(avg(l,m=>+m.win)*100)}</td><td>${avg(l,m=>+kda(m)).toFixed(2)}</td></tr>`}).join('')}</table></div>`);
},
async settings(){
  return `<h1>Ayarlar</h1>`+card('Görünüm',`<label><input type="checkbox" id="calm" ${load('calm',false)?'checked':''}> Animasyonları azalt</label>`)+
  card('Veri kaynakları',`<p>Profil ve maçlar ${badge('demo')}</p><p>Şampiyon, item, rune: Riot Data Dragon</p><p>Eşleşme istatistiği ${badge('unavailable')}</p><p>Riot hesabı: bağlı değil. API anahtarı ileride yalnızca sunucu tarafında tutulacak.</p>`)+
  card('Gizlilik','<p>Ayarların ve build seçimin bu tarayıcıda saklanır.</p><button data-act="wipe">Kayıtlarımı sil</button>');
}};

const tips = {
'Rakip dalgayı kuleme itiyor':['Dalga sana doğru geliyor.','Kule altında güvenli farm al.','İleri çıkarsan gank yersin.','Rakip ormancının yerini.'],
'Rakip ormancı görünmüyor':['Ormancının konumu belli değil.','Görüşsüz nehre girme.','Ölmek dalga ve objective kaybettirir.','Ward süresini ve yan koridorları.'],
'Ejder yaklaşıyor':['Objective birazdan açılacak.','Dalganı önceden it, sonra ejdere git.','Geç kalan taraf görüşsüz girer.','Takımın canını ve ultileri.'],
'Gerideyim':['Rakip senden güçlü.','Zorlama savaşa girme, farm al.','Her ölüm farkı büyütür.','Item farkını.'],
'Öndeyim':['Avantaj sende.','Dalgayı itip objective al.','Kill kovalamak avantajı geri verebilir.','Haritada görünmeyen rakipleri.']};

NX.state=state; Object.assign(screens,NX.extra);
async function render(){
  const [name='dashboard', id] = location.hash.slice(1).split('-');
  const route = screens[name] ? name : 'dashboard', view=$('#view');
  document.querySelectorAll('#nav a').forEach(a=>a.toggleAttribute('aria-current', a.hash==='#'+(route==='match'?'review':route)));
  view.innerHTML='<div class="skel"></div>';
  try{ view.innerHTML = await screens[route](id); }
  catch(e){ console.error(e); view.innerHTML=card('Ekran yüklenemedi','<p>Sayfayı yenile.</p>'); return; }
  if(route!=='coach'&&route!=='review'&&route!=='settings') bind(route);
  if(route==='settings') bind(route);
  NX.binds[route]?.(render); if(route==='match') NX.matchBind?.();
}
function bind(route){
  if(route==='coach'){ const f=()=>{const t=tips[$('#sit').value]; $('#tip').innerHTML=['Ne oldu','Ne yapmalısın','Neden','Sırada neye bakmalısın'].map((h,i)=>`<h3>${h}</h3><p>${t[i]}</p>`).join('');}; $('#sit').onchange=f; f(); }
  if(route==='build'){ const why={'Karışık':'Önce hasarını tamamlayan core itemlere odaklan.','Ağır fiziksel':'Zırh veren bir item düşün.','Ağır büyü':'Büyü direnci veren bir item düşün.','Çok iyileşen':'Ağır yara veren bir item düşün.'};
    const f=()=>{save('threat',$('#threat').value); $('#why').textContent=why[$('#threat').value];}; $('#threat').onchange=f; f();
    if($('#iq')) $('#iq').oninput=e=>document.querySelectorAll('#items button').forEach(b=>b.hidden=!b.textContent.toLocaleLowerCase('tr').includes(e.target.value.toLocaleLowerCase('tr'))); }
  if(route==='review'){ const f=async()=>{const {data:l}=await data.getMatchHistory(), r=$('#res').value, c=$('#ch').value; $('#list').innerHTML=table(l.filter(m=>(r==='Tümü'||m.win===(r==='Galibiyet'))&&(c==='Tümü'||m.champion===c)));}; $('#res').onchange=$('#ch').onchange=f; }
  if(route==='settings') $('#calm').onchange=e=>{save('calm',e.target.checked); document.body.classList.toggle('calm',e.target.checked); ui.toast('Ayar uygulandı');};
}
$('#view').onclick = e => {
  const b=e.target.closest('button'); if(!b) return;
  const d=b.dataset;
  if(d.go) location.hash=d.go;
  if(d.pick) champPicker(d.pick, d.pick==='mine'?'Şampiyonun':'Rakip', render);
  for(const k of ['item','rune']) if(d[k]){ const l=state[k+'s'], i=l.indexOf(d[k]); i<0?l.push(d[k]):l.splice(i,1); b.setAttribute('aria-pressed',i<0); ui.toast(i<0?'Eklendi':'Çıkarıldı'); }
  if(d.act==='save'){ const ok=save('items',state.items)&&save('runes',state.runes); ui.toast(ok?'Build kaydedildi':'Kaydedilemedi'); render(); }
  if(d.act==='clear'){ state.items=[]; state.runes=[]; save('items',[]); save('runes',[]); render(); }
  if(d.act==='wipe'){ ui.modal('<p>Tüm kayıtlar silinsin mi?</p><button id="yes">Sil</button>'); $('#yes').onclick=()=>{try{['items','runes','calm','threat'].forEach(k=>localStorage.removeItem('nx-'+k));}catch(e){} state.items=[]; state.runes=[]; document.body.classList.remove('calm'); $('#modal').close(); render(); ui.toast('Silindi');}; }
};
$('#nav').innerHTML=[['dashboard','Panel'],['counter','Counter'],['build','Build'],['coach','Koç'],['review','Maçlar'],['champions','Şampiyon'],['profile','Profil'],['settings','Ayarlar']].map(x=>`<a href="#${x[0]}">${x[1]}</a>`).join('');
document.body.classList.toggle('calm',load('calm',false));
addEventListener('hashchange',render); render();
})();
