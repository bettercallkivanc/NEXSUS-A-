window.NX = window.NX || {};
(() => {
const fin = n => typeof n === 'number' && Number.isFinite(n);
const avg = (l,f) => { if(!l || !l.length) return null; const vals = l.map(f).filter(fin); return vals.length ? vals.reduce((s,v) => s+v, 0) / vals.length : null; };
const kda = m => (m.k + m.a) / (m.d || 1);
const perMin = (m,v) => v / Math.max(1, m.min || 0);
const stats = list => {
  const l = (list || []).filter(Boolean);
  if(!l.length) return {count:0, win:null, kda:null, cs:null, damage:null, vision:null, gold:null};
  return {count:l.length, win:avg(l,m=>+m.win), kda:avg(l,kda), cs:avg(l,m=>perMin(m,m.cs)), damage:avg(l,m=>perMin(m,m.damage)), vision:avg(l,m=>m.vision), gold:avg(l,m=>perMin(m,m.gold))};
};
NX.engine = {
  stats,
  compare(all){
    const l = (all || []).filter(Boolean);
    if(l.length < 2) return {recent:stats(l), prev:null, delta:null};
    const mid = Math.ceil(l.length / 2);
    const recent = stats(l.slice(0, mid)), prev = stats(l.slice(mid));
    const delta = {};
    for(const k of ['win','kda','cs','damage','vision','gold']) delta[k] = fin(recent[k]) && fin(prev[k]) ? recent[k] - prev[k] : null;
    return {recent, prev, delta};
  },
  priority(all){
    const l = (all || []).filter(Boolean);
    if(!l.length) return null;
    const s = stats(l), deaths = avg(l,m=>m.d), out = [];
    if(fin(deaths) && deaths >= 4) out.push({score:(deaths - 4) * 2 + 2, title:'Ölüm sayısını azalt', detail:`Maç başına ortalama ${deaths.toFixed(1)} ölüm var. Hedef: maç başına 4 ve altı.`, href:'#review'});
    if(fin(s.cs) && s.cs < 7) out.push({score:(7 - s.cs) * 2 + 1, title:'CS/dk hedefini yükselt', detail:`Ortalaman dakikada ${s.cs.toFixed(1)} CS. Hedef: dakikada 7 CS.`, href:'#review'});
    if(fin(s.vision) && s.vision < 20) out.push({score:(20 - s.vision) / 5 + 1, title:'Görüş skorunu artır', detail:`Maç başına ortalama görüş skoru ${Math.round(s.vision)}. Hedef: 20 ve üstü.`, href:'#review'});
    if(fin(s.kda) && s.kda < 2) out.push({score:(2 - s.kda) * 2, title:'KDA değerini yükselt', detail:`Ortalama KDA ${s.kda.toFixed(2)}. Hedef: 2 ve üstü.`, href:'#review'});
    if(!out.length) out.push({score:0, title:'İstikrarı koru', detail:`Son ${s.count} maçta belirgin bir zayıflık yok. En güçlü yanını koruyup her maçtan bir ders çıkar.`, href:'#review'});
    return out.sort((a,b) => b.score - a.score)[0];
  },
  performance(all, n){
    const l = (all || []).slice(0, n), half = Math.floor(l.length / 2);
    let trend = 'Yetersiz veri';
    if(l.length >= 4){
      const a = avg(l.slice(0, half), kda), b = avg(l.slice(-half), kda);
      if(fin(a) && fin(b)){ const diff = a - b; trend = diff > 0.5 ? 'Yükseliyor' : diff < -0.5 ? 'Düşüyor' : 'Sabit'; }
    }
    const s = stats(l);
    return {count:l.length, enough:l.length >= n, win:s.win, kda:s.kda, cs:s.cs, trend};
  },
  review(m, all){
    const out = [], list = (all || []).filter(Boolean), cs = perMin(m, m.cs);
    const base = avg(list.length ? list : [m], x => perMin(x, x.cs));
    const vis = perMin(m, m.vision);
    if(fin(base) && cs >= base && !m.win) out.push('Farmın ortalamanın üstünde ama maç gitti. Farmı objective baskısına çevirmeye bak.');
    if(fin(base) && cs < base) out.push(`CS/dk ${cs.toFixed(1)}, ortalaman ${base.toFixed(1)}. İlk 10 dakikada kaçan dalgalara bak.`);
    if((+m.d || 0) >= 6) out.push(`${+m.d} ölüm var. Ormancı görünmezken ileri takas yapma.`);
    if(fin(vis) && vis < 0.7) out.push('Görüş skorun dakikada 0,7’nin altında. Recall’da kontrol totemi al.');
    return out.length ? out : ['Bu verilerde belirgin bir zayıflık görünmüyor.'];
  },
  // Sunucu AI sağlayıcısı yokken kullanılan açık kural özeti (AI değildir).
  matchSummary(m, timeline){
    if(!m) return '';
    const out = [], cs = perMin(m, m.cs), kdaV = (m.k + m.a) / (m.d || 1);
    out.push(`${m.champion} ile ${m.win ? 'kazandın' : 'kaybettin'}: ${m.k}/${m.d}/${m.a}, KDA ${kdaV.toFixed(2)}.`);
    out.push(`Dakikada ${cs.toFixed(1)} CS, ${Math.round(perMin(m, m.damage))} hasar ve ${Math.round(perMin(m, m.gold))} altın ürettin.`);
    if(m.d >= 6) out.push(`${m.d} ölüm var. Sonraki maçta 4 ölümün altında kalmayı dene.`);
    else if(m.d <= 3) out.push(`Az öldün (${m.d}). Bu tempoyu koru.`);
    if(cs < 7) out.push(`CS/dk ${cs.toFixed(1)}; 7 hedefinin altında.`);
    if(timeline?.hasData){
      if(timeline.earlyDeaths) out.push(`İlk 14 dakikada ${timeline.earlyDeaths} kez öldün.`);
      if(timeline.teamObjectives) out.push(`Takımın ${timeline.teamObjectives} objective'inden ${timeline.myObjectives} tanesine katıldın.`);
    }
    return out.join(' ');
  },
  coachReply(question, context = {}){
    const q = String(question || '').toLocaleLowerCase('tr'), tips = [];
    if(q.includes('cs') || q.includes('farm')) tips.push('Dalga gelmeden önce son vuruş pozisyonu al; recall sonrası kaybettiğin dalgayı say.');
    if(q.includes('öl') || q.includes('death')) tips.push('Görünmeyen rakip varken nehir ve yan koridorda ileri durma.');
    if(q.includes('görüş') || q.includes('vision') || q.includes('totem')) tips.push('Recall öncesi kontrol totemi al; objective 60 saniye kala görüş tazele.');
    if(q.includes('objective') || q.includes('ejder') || q.includes('baron')) tips.push('Objective öncesi dalgayı it, takımınla erken pozisyon al.');
    if(q.includes('kda') || q.includes('kill')) tips.push('Takas yapmadan önce rakibin büyülerini ve ormancının yerini kontrol et.');
    if(!tips.length) tips.push('Son maçındaki en yüksek öncelikli hedefe odaklan; hedef takibinde tuttu/tutmadı işaretini kontrol et.');
    tips.push('Bu yanıt kural motorundan gelir; canlı oyun verisi kullanmaz.');
    return tips.join(' ');
  },
  coach(c){
    const r = [], add = (p,s,a,w,k,n) => r.push({p,s,a,w,k,n});
    if(c.deaths >= 3) add(0,'Art arda ölüyorsun.','Güvenli farm al, tek başına takas yapma.','Her ölüm rakibe altın ve dalga verir.','Fazla pasif kalırsan kule baskı yer.','Item farkı.');
    if(c.jungle === 'Görünmüyor') add(1,'Rakip ormancı kayıp.','Nehre görüşsüz girme.','Sayı üstünlüğüyle yakalanabilirsin.','Biraz CS kaçırabilirsin.','Totem süresi ve yan koridorlar.');
    if(c.objective !== 'Yok') add(c.match === 'Geride' ? 2 : 1, `${c.objective} yaklaşıyor.`, c.match === 'Geride' ? 'Görüş kur, avantaj yoksa savaşı zorlama.' : 'Dalgayı önceden it ve takımla git.', 'Erken gelen taraf alanı kontrol eder.', 'Geç kalırsan tek tek yakalanırsın.', 'Takımın canı ve ultileri.');
    if(c.match === 'Önde') add(2,'Öndesin.','Kill kovalamak yerine kule ve objective al.','Avantaj kalıcı kaynağa dönmeli.','Tek başına ilerlemek shutdown verir.','Haritada görünmeyen rakipler.');
    add(3,`${c.phase} oyun.`,{Erken:'Dalga yönetimine ve son vuruşlara odaklan.',Orta:'Yan dalgayı itip objective’e dön.',Geç:'Takımdan ayrılma, pozisyonunu arkada kur.'}[c.phase],'Bu aşamada en sık değer üreten iş bu.','Duruma göre önceliğin değişebilir.','Sıradaki objective zamanı.');
    return r.sort((a,b) => a.p - b.p);
  },
  composition(champs){
    if(!champs || !champs.length) return {type:'Veri yok', tanks:0, note:'Rakip seçilince hesaplanır.'};
    const phys = champs.reduce((s,c) => s + (c.info?.attack || 0), 0), magic = champs.reduce((s,c) => s + (c.info?.magic || 0), 0);
    const tanks = champs.filter(c => (c.tags || []).includes('Tank')).length;
    const type = phys > magic * 1.3 ? 'Fiziksel ağırlıklı' : magic > phys * 1.3 ? 'Büyü ağırlıklı' : 'Karışık';
    return {type, tanks, note:{'Fiziksel ağırlıklı':'Zırh önceliklendir.','Büyü ağırlıklı':'Büyü direnci önceliklendir.','Karışık':'Tek tip dirence yüklenme.'}[type] + (tanks >= 2 ? ' İki veya daha fazla tank var, delici item düşün.' : '')};
  },
  // Riot match timeline + match oyuncularından olayları ve özet sayıları çıkarır.
  timeline(match, raw, puuid){
    const players = Array.isArray(match?.players) ? match.players : [];
    const myIdx = puuid ? players.findIndex(p => p && p.puuid === puuid) : -1;
    const myId = myIdx >= 0 ? myIdx + 1 : 0, myTeam = myId ? players[myIdx].teamId : null;
    const frames = Array.isArray(raw?.info?.frames) ? raw.info.frames : [];
    const name = id => players[+id - 1]?.championName || 'Bilinmeyen';
    const events = [];
    let teamObjectives = 0, myObjectives = 0;
    for(const f of frames) for(const e of (Array.isArray(f?.events) ? f.events : [])){
      const t = +e.timestamp || 0;
      if(e.type === 'CHAMPION_KILL'){
        events.push({t, kind:'death', victimId:+e.victimId || 0, killerId:+e.killerId || 0, victim:name(e.victimId), killer:name(e.killerId), assists:(Array.isArray(e.assistingParticipantIds) ? e.assistingParticipantIds : []).map(name)});
      } else if(e.type === 'BUILDING_KILL' && e.buildingType === 'TOWER_BUILDING'){
        events.push({t, kind:'tower', teamId:e.teamId ?? null, lane:e.laneType || ''});
      } else if(e.type === 'ELITE_MONSTER_KILL'){
        const killer = +e.killerId || 0, ass = (Array.isArray(e.assistingParticipantIds) ? e.assistingParticipantIds : []).map(Number);
        const team = e.teamId ?? (killer ? players[killer - 1]?.teamId : null) ?? null;
        const mine = !!myId && (killer === myId || ass.includes(myId));
        if(myTeam && team === myTeam){ teamObjectives++; if(mine) myObjectives++; }
        events.push({t, kind:'objective', monster:e.monsterType || 'Objective', teamId:team, mine});
      }
    }
    events.sort((a,b) => a.t - b.t);
    // Dakika dakika altın farkı: participantFrames[].totalGold, Mavi (100) - Kırmızı (200).
    const goldDiff = [];
    for(const f of [...frames].sort((a,b) => (+a.timestamp || 0) - (+b.timestamp || 0))){
      const pf = f?.participantFrames; if(!pf || typeof pf !== 'object') continue;
      let blue = 0, red = 0, seen = 0;
      for(const k of Object.keys(pf)){
        const frame = pf[k], pid = +(frame?.participantId ?? k), team = players[pid - 1]?.teamId;
        const gold = +frame?.totalGold; if(!fin(gold) || (team !== 100 && team !== 200)) continue;
        if(team === 100) blue += gold; else red += gold; seen++;
      }
      if(seen) goldDiff.push({t:+f.timestamp || 0, min:Math.round((+f.timestamp || 0) / 60000), diff:blue - red});
    }
    const myDeaths = myId ? events.filter(e => e.kind === 'death' && e.victimId === myId) : [];
    return {hasData:frames.length > 0, events, goldDiff, myId, earlyDeaths:myDeaths.filter(e => e.t <= 14*60*1000).length, deaths:myDeaths.length, teamObjectives, myObjectives};
  }
};
})();
