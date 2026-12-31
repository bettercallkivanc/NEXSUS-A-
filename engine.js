window.NX = window.NX || {};
(() => {
const avg = (l,f) => l.length ? l.reduce((s,m)=>s+f(m),0)/l.length : null;
const kda = m => (m.k+m.a)/(m.d||1);
NX.engine = {
  performance(all, n){
    const l = all.slice(0,n), half = Math.floor(l.length/2);
    let trend = 'Yetersiz veri';
    if(l.length>=4){ const diff = avg(l.slice(0,half),kda) - avg(l.slice(-half),kda); trend = diff>0.5?'Yükseliyor':diff<-0.5?'Düşüyor':'Sabit'; }
    return {count:l.length, enough:l.length>=n, win:avg(l,m=>+m.win), kda:avg(l,kda), cs:avg(l,m=>m.cs/m.min), trend};
  },
  review(m, all){
    const out=[], cs=m.cs/m.min, base=avg(all,x=>x.cs/x.min), vis=m.vision/m.min;
    if(cs>=base && !m.win) out.push('Farmın ortalamanın üstünde ama maç gitti. Farmı objective baskısına çevirmeye bak.');
    if(cs<base) out.push(`CS/dk ${cs.toFixed(1)}, ortalaman ${base.toFixed(1)}. İlk 10 dakikada kaçan dalgalara bak.`);
    if(m.d>=6) out.push(`${m.d} ölüm var. Ormancı görünmezken ileri takas yapma.`);
    if(vis<0.7) out.push('Görüş skorun dakikada 0,7’nin altında. Recall’da kontrol totemi al.');
    return out.length?out:['Bu verilerde belirgin bir zayıflık görünmüyor.'];
  },
  coach(c){
    const r=[], add=(p,s,a,w,k,n)=>r.push({p,s,a,w,k,n});
    if(c.deaths>=3) add(0,'Art arda ölüyorsun.','Güvenli farm al, tek başına takas yapma.','Her ölüm rakibe altın ve dalga verir.','Fazla pasif kalırsan kule baskı yer.','Item farkı.');
    if(c.jungle==='Görünmüyor') add(1,'Rakip ormancı kayıp.','Nehre görüşsüz girme.','Sayı üstünlüğüyle yakalanabilirsin.','Biraz CS kaçırabilirsin.','Totem süresi ve yan koridorlar.');
    if(c.objective!=='Yok') add(c.match==='Geride'?2:1,`${c.objective} yaklaşıyor.`,c.match==='Geride'?'Görüş kur, avantaj yoksa savaşı zorlama.':'Dalgayı önceden it ve takımla git.','Erken gelen taraf alanı kontrol eder.','Geç kalırsan tek tek yakalanırsın.','Takımın canı ve ultileri.');
    if(c.match==='Önde') add(2,'Öndesin.','Kill kovalamak yerine kule ve objective al.','Avantaj kalıcı kaynağa dönmeli.','Tek başına ilerlemek shutdown verir.','Haritada görünmeyen rakipler.');
    add(3,`${c.phase} oyun.`,{Erken:'Dalga yönetimine ve son vuruşlara odaklan.',Orta:'Yan dalgayı itip objective’e dön.',Geç:'Takımdan ayrılma, pozisyonunu arkada kur.'}[c.phase],'Bu aşamada en sık değer üreten iş bu.','Duruma göre önceliğin değişebilir.','Sıradaki objective zamanı.');
    return r.sort((a,b)=>a.p-b.p);
  },
  composition(champs){
    const phys=champs.reduce((s,c)=>s+c.info.attack,0), magic=champs.reduce((s,c)=>s+c.info.magic,0);
    const tanks=champs.filter(c=>c.tags.includes('Tank')).length;
    const type = phys>magic*1.3?'Fiziksel ağırlıklı':magic>phys*1.3?'Büyü ağırlıklı':'Karışık';
    return {type, tanks, note:{'Fiziksel ağırlıklı':'Zırh önceliklendir.','Büyü ağırlıklı':'Büyü direnci önceliklendir.','Karışık':'Tek tip dirence yüklenme.'}[type]+(tanks>=2?' İki veya daha fazla tank var, delici item düşün.':'')};
  }
};
})();
