(() => {
const {data, ui, engine, stats} = NX, {esc, card, stat, badge, select, chart} = ui;
const $ = s => document.querySelector(s);
const load = (k, d) => { try{ return JSON.parse(localStorage.getItem('nx-'+k)) ?? d; }catch(e){ return d; } };
const save = (k, v) => { try{ localStorage.setItem('nx-'+k, JSON.stringify(v)); return true; }catch(e){ return false; } };
const state = {mine:null, enemy:null, lane:load('lane','Mid'), items:load('items',[]), runes:load('runes',[]), champQuery:'', champTag:'', champAll:[]};
NX.state = state;
const kda = m => (+m.k + +m.a) / ((+m.d) || 1);
const perMin = (m,v) => (+v || 0) / Math.max(1, +m.min || 1);
const strip = s => esc(String(s ?? '').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim());
const when = r => r ? `<p class="muted">${r.fetchedAt ? `Kaynak: ${esc(r.source || 'bilinmiyor')}, patch ${esc(r.patchVersion || 'bilinmiyor')}, alınma ${esc(new Date(r.fetchedAt).toLocaleString('tr-TR'))} ` : ''}${badge(r.status)}${r.status === 'stale' ? ' Eski önbellek gösteriliyor.' : ''}${r.status === 'demo' ? ' Bu ekran örnek veri gösteriyor.' : ''}</p>` : '';

const ROLE_TR = {TOP:'Top', JUNGLE:'Jungle', MIDDLE:'Mid', BOTTOM:'ADC', UTILITY:'Support', Mid:'Mid', Top:'Top', Jungle:'Jungle', ADC:'ADC', Support:'Support'};
const roleName = r => ROLE_TR[r] || r || 'Yok';
const summaryHtml = s => {
  if(!s) return '';
  const label = s.local ? 'Kural özeti (AI değil)' : `AI özeti · ${esc(s.provider || 'AI')}`;
  return `${s.message ? `<p class="state info muted">${esc(s.message)}</p>` : ''}${s.text ? `<p><b>${label}:</b> ${esc(s.text)}</p>` : ''}${s.at ? `<p class="muted">${esc(new Date(s.at).toLocaleString('tr-TR'))}</p>` : ''}`;
};
function lpCard(){
  const lp = stats.lpSeries(data.getLpHistory?.());
  if(!lp.length) return card('LP geçmişi', '<p class="muted">Henüz LP kaydı yok. Riot hesabını bağla ve yenile.</p>');
  const first = lp[0], last = lp[lp.length - 1];
  const body = chart(lp.map(x => x.lp), 'LP', {d:0, unit:'kayıt', tip:(v, i) => `${lp[i].rank || 'Derecesiz'} · ${v} LP · ${new Date(lp[i].at).toLocaleString('tr-TR')}`}) +
    `<p class="muted">İlk kayıt: ${esc(first.rank || 'Derecesiz')} · ${ui.num(first.lp)} LP (${esc(new Date(first.at).toLocaleString('tr-TR'))})<br>Son kayıt: ${esc(last.rank || 'Derecesiz')} · ${ui.num(last.lp)} LP (${esc(new Date(last.at).toLocaleString('tr-TR'))})</p>`;
  return card('LP geçmişi', body + '<p class="muted">Her yenilemede rank ve LP cihazda tarihle saklanır. Grafik ilk kayıttan başlar; geçmiş uydurulmaz.</p>');
}
function trendsCard(hist){
  if(!hist.length) return card('Trendler', '<p class="muted">Grafikler için henüz maç verisi yok.</p>');
  const t = stats.trends(hist), m = t.metrics;
  const block = (key, label, d, eps) => {
    const x = m[key], delta = ui.delta(x.delta, {d, eps, none:x.hasPrev ? 'Karşılaştırma yok' : 'Önceki 10 maç yok'});
    return `<div class="trend"><h3>${esc(label)} ${delta}</h3>${chart(x.values, label, {d, tip:(v, i) => `${v} · ${i + 1}. maç`})}<p class="muted">Son 10: ${ui.num(x.recent, d)} · Önceki 10: ${x.prev === null ? 'yok' : ui.num(x.prev, d)}</p></div>`;
  };
  return card('Trendler', `<p class="muted">Son 10 maç önceki 10 maçla karşılaştırılır. Çizgiler eskiden yeniye son 20 maçı gösterir.</p><div class="two">${block('kda','KDA',2,.05)}${block('cs','CS / dk',1,.1)}${block('damage','Hasar / dk',0,50)}${block('gold','Altın / dk',0,20)}</div>`);
}
function rolesCard(hist){
  const r = stats.roles(hist);
  if(!r.length) return card('Rol dağılımı', '<p class="muted">Henüz rol verisi yok.</p>');
  const rows = r.map(x => `<tr><td data-label="Rol">${esc(roleName(x.role))}</td><td data-label="Maç sayısı">${ui.num(x.count)}</td><td data-label="Kazanma oranı">${ui.pct(x.win)}</td><td data-label="KDA">${ui.num(x.kda,2)}</td></tr>`).join('');
  return card('Rol dağılımı', `<div class="scroll"><table class="table-cards"><thead><tr><th>Rol</th><th>Maç sayısı</th><th>Kazanma oranı</th><th>KDA</th></tr></thead><tbody>${rows}</tbody></table></div>`);
}
function goalsCard(hist){
  if(!hist.length) return card('Hedef takibi', '<p class="muted">Henüz maç yok. Hedefler ilk maçlardan sonra seçilir.</p>');
  if(hist.length < 5) return card('Hedef takibi', '<p class="muted">Hedef seçmek için en az 5 maç gerekli.</p>');
  const g = stats.loadGoals();
  if(g){
    const rows = stats.trackGoals(g, hist);
    const table = rows.length ? `<div class="scroll"><table class="table-cards"><thead><tr><th>Maç</th>${g.ids.map(id => `<th>${esc(stats.goalLabel(id))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><td data-label="Maç">${esc(r.match.champion)} · ${esc(r.match.date || '')}</td>${r.results.map(x => `<td data-label="${esc(x.label)}">${x.hit ? '✓ Tuttu' : '✗ Tutmadı'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="muted">Hedef sabitlendikten sonra yeni maç yok.</p>';
    return card('Hedef takibi', `<p>Sabitlenen hedefler:</p><ol>${g.ids.map(id => `<li>${esc(stats.goalLabel(id))}</li>`).join('')}</ol>${table}<div class="row"><button type="button" data-act="reset-goals">Hedefleri değiştir</button></div><p class="muted">İşaretler yalnızca hedefi sabitledikten sonra gelen yeni maçlar için hesaplanır.</p>`);
  }
  const cand = stats.goalCandidates(hist), top = cand.slice(0, 3).map(x => x.id);
  const opts = cand.map(c => `<label class="goalopt"><input type="checkbox" name="goal" value="${esc(c.id)}" ${top.includes(c.id) ? 'checked' : ''}><span><b>${esc(c.label)}</b> <span class="muted">${c.weak ? 'zayıf alan' : 'koru'} · şu an ${ui.num(c.value, c.id === 'deaths' ? 1 : 2)} · hedef ${ui.num(c.target, c.id === 'deaths' ? 1 : 2)}</span></span></label>`).join('');
  return card('Hedef takibi', `<p>Zayıf alanlardan üç hedef seç ve sabitle. Sonraki maçlarda tuttu / tutmadı işaretlenir.</p><div class="goals">${opts}</div><div class="row"><button type="button" data-act="pin-goals">Hedefleri sabitle</button></div><p class="muted">En fazla 3 hedef seçilebilir. Örneklem en az 5 maç.</p>`);
}
function statGrid(hist){
  const cmp = engine.compare(hist), rec = cmp.recent, d = cmp.delta || {};
  const none = {none:'Karşılaştırma yok'};
  return `<div class="grid stats6">` +
    stat('Kazanma oranı', rec.count ? ui.pct(rec.win) : '—', ui.delta(d.win, {fmt:x => ui.num(x*100,0) + ' puan', eps:.005, ...none})) +
    stat('KDA', rec.count ? ui.num(rec.kda,2) : '—', ui.delta(d.kda, {d:2, eps:.05, ...none})) +
    stat('CS / dk', rec.count ? ui.num(rec.cs,1) : '—', ui.delta(d.cs, {d:1, eps:.1, ...none})) +
    stat('Hasar / dk', rec.count ? ui.num(rec.damage,0) : '—', ui.delta(d.damage, {d:0, eps:50, ...none})) +
    stat('Görüş skoru', rec.count ? ui.num(rec.vision,0) : '—', ui.delta(d.vision, {d:0, eps:1, ...none})) +
    stat('Altın / dk', rec.count ? ui.num(rec.gold,0) : '—', ui.delta(d.gold, {d:0, eps:20, ...none})) +
  `</div>`;
}

async function champPicker(key, title, view){
  const r = await data.getChampionData();
  if(!r.data){ ui.toast('Şampiyon listesi alınamadı. Tekrar dene.'); return; }
  const all = Object.values(r.data.data || {});
  ui.modal(`<h2>${esc(title)}</h2><div class="row"><input id="q" placeholder="Ara" aria-label="Şampiyon ara"><select id="tag" aria-label="Rol"><option value="">Tüm roller</option><option value="Mage">Büyücü</option><option value="Assassin">Suikastçı</option><option value="Fighter">Dövüşçü</option><option value="Tank">Tank</option><option value="Marksman">Nişancı</option><option value="Support">Destek</option></select></div><div class="picks" id="list"></div>`);
  const draw = () => {
    const q = ($('#q')?.value || '').toLocaleLowerCase('tr'), tag = $('#tag')?.value || '';
    const el = $('#list'); if(!el) return;
    const list = all.filter(c => c.name.toLocaleLowerCase('tr').includes(q) && (!tag || (c.tags || []).includes(tag)));
    el.innerHTML = list.map(c => `<button type="button" data-id="${esc(c.id)}"><img loading="lazy" alt="" src="${esc(data.img('champion', c.image?.full || ''))}">${esc(c.name)}</button>`).join('') || '<p class="muted">Sonuç yok.</p>';
  };
  $('#q').oninput = draw; $('#tag').onchange = draw; draw();
  $('#list').onclick = e => { const b = e.target.closest('button'); if(!b || !b.dataset.id) return; state[key] = r.data.data[b.dataset.id]; $('#modal').close(); view(); };
}

async function enemyThreats(ch){
  const r = await data.getChampionDetail(ch.id), d = r.data?.data?.[ch.id];
  if(!d) return card('Rakibin tehditleri ' + badge(r.status), r.status === 'error' ? ui.errorCard('Rakip verisi alınamadı.') : '<p class="muted">Yetenek verisi yok.</p>');
  const spells = Array.isArray(d.spells) ? d.spells : [];
  const list = [['Pasif', d.passive], ...spells.map((s,i) => ['QWER'[i], s])].filter(x => x[1]).map(([k,s]) => `<details><summary>${esc(k)}: ${esc(s.name || '')}${s.cooldownBurn ? ` (bekleme ${esc(s.cooldownBurn)} sn)` : ''}</summary><p>${strip(s.description || '')}</p></details>`).join('');
  const tips = Array.isArray(d.enemytips) ? d.enemytips : [];
  return card('Rakibin tehditleri ' + badge(r.status), (list || '<p class="muted">Yetenek bilgisi yok.</p>') + (tips.length ? `<h3>Riot’un ipuçları</h3>${tips.map(t => `<p>${strip(t)}</p>`).join('')}` : '') + when(r));
}

const screens = {
  async dashboard(){
    const [p, h, i] = await Promise.all([data.getPlayerProfile(), data.getMatchHistory(), data.getPlayerInsights()]);
    if(p.status === 'error' || !p.data) return `<h1>Panel</h1>` + ui.errorCard(ui.errorText(p));
    const u = p.data, hist = Array.isArray(h.data) ? h.data : [], ins = Array.isArray(i.data) ? i.data : [];
    const sync = h.sync || p.sync || data.getSyncInfo?.();
    const goal = engine.priority(hist);
    const hero = `<section class="card glass hero"><span class="muted">Oyuncu ${badge(p.status)}</span><h1>${esc(u.name)}#${esc(u.tag)}</h1><p>${esc(u.server)} · ${esc(u.rank)} · ${ui.num(u.lp)} LP</p><p class="muted">Ana rol: ${esc(roleName(u.role))} · Ana şampiyon: ${esc(u.champion)} · Maç: ${hist.length}</p>${p.isDemo ? '<p class="muted">Riot hesabı bağlı değil. Gördüğün profil örnektir.</p>' : ''}${h.isCached || h.status === 'stale' ? '<p class="muted">Maç verisi önbellekten geliyor; güncel olmayabilir.</p>' : ''}${ui.syncInfo(sync)}${NX.API && (sync || load('linked', null)) ? '<div class="row"><button type="button" data-act="sync">Yenile</button></div>' : ''}</section>`;
    const goalCard = goal ? `<section class="card glass goal"><span class="muted">Öncelikli gelişim hedefi</span><h2>${esc(goal.title)}</h2><p>${esc(goal.detail)}</p><a class="chip" href="${esc(goal.href || '#review')}">Maçları incele</a></section>` : `<section class="card glass goal"><span class="muted">Öncelikli gelişim hedefi</span><h2>Henüz hedef yok</h2><p>İlk maçını oynadıktan sonra burada tek bir hedef görünecek.</p></section>`;
    const emptyHist = hist.length ? '' : ui.empty('Henüz maç yok. Maçlar geldikçe istatistikler ve hedef burada dolacak.');
    const insights = card('Öne çıkanlar ' + badge(i.status), ins.length ? ins.map(t => `<p>${esc(t)}</p>`).join('') : '<p class="muted">Henüz içgörü yok.</p>');
    const quick = `<div class="row">${[['counter','Counter Lab'],['build','Build Lab'],['coach','AI Coach'],['review','Match Review']].map(x => `<button type="button" data-go="${x[0]}">${x[1]}</button>`).join('')}</div>`;
    const recent = card('Son maçlar ' + badge(h.status), (h.status === 'error' && !hist.length) ? '<p class="muted">Maç geçmişi alınamadı.</p><button type="button" data-act="retry">Tekrar dene</button>' : ui.matchTable(hist));
    return `<h1>Panel</h1>` + hero + goalCard + statGrid(hist) + emptyHist + trendsCard(hist) + rolesCard(hist) + goalsCard(hist) + lpCard() + insights + quick + recent;
  },
  async counter(){
    const m = await data.getMatchupData();
    const info = c => c ? `<p><b>${esc(c.name)}</b>, ${esc(c.title || '')}</p><p class="muted">Data Dragon puanları: saldırı ${esc(c.info?.attack)}/10, savunma ${esc(c.info?.defense)}/10, büyü ${esc(c.info?.magic)}/10, oynanış zorluğu ${esc(c.info?.difficulty)}/10</p>` : '';
    const plan = m.status === 'error' ? ui.errorCard('Eşleşme verisi alınamadı.') : card('Eşleşme istatistiği ' + badge(m.status), '<p>Win rate, pick rate ve örneklem için doğrulanmış bir kaynak bağlı değil. Bu yüzden sayı göstermiyorum.</p>');
    return `<h1>Counter Lab</h1>` +
      `<section class="card glass"><div class="row">${select('lane','Koridor',['Top','Jungle','Mid','ADC','Support'],state.lane)}<button type="button" data-pick="mine">${state.mine ? esc(state.mine.name) : 'Şampiyonunu seç'}</button><button type="button" data-pick="enemy">${state.enemy ? esc(state.enemy.name) : 'Rakibi seç'}</button></div></section>` +
      `<div class="two">${card('Sen', info(state.mine) || '<p class="muted">Henüz seçmedin.</p>')}${card('Rakip', info(state.enemy) || '<p class="muted">Henüz seçmedin.</p>')}</div>` +
      plan +
      card('Genel oyun planı', '<p><b>Erken:</b> İlk dalgalarda rakibin ana yeteneğini izle, boşa harcadığında kısa takas yap.</p><p><b>Orta:</b> Roam atmadan önce dalgayı it. Objective başlamadan görüş kur.</p><p><b>Geri çekil:</b> Rakip ormancı görünmüyorsa ve dalga karşı taraftaysa ileride durma.</p><p class="muted">Bunlar maç öncesi genel ilkeler; seçtiğin şampiyonlara özel analiz değil.</p>') +
      (state.enemy ? await enemyThreats(state.enemy) : card('Rakibin tehditleri', '<p class="muted">Rakibi seçince yetenekleri ve bekleme süreleri burada açılır.</p>'));
  },
  async build(){
    const [it, ru] = await Promise.all([data.getItemData(), data.getRuneData()]);
    const items = it.data?.data ? Object.entries(it.data.data).filter(([id,x]) => x.gold?.purchasable && x.maps?.['11'] && x.inStore !== false && (x.gold?.total || 0) >= 300).filter((e,i,a) => a.findIndex(f => f[1].name === e[1].name) === i) : [];
    const runePages = Array.isArray(ru.data) ? ru.data : [];
    const runeName = id => runePages.flatMap(p => p.slots || []).flatMap(s => s.runes || []).find(r => String(r.id) === String(id))?.name || ('Rune ' + id);
    const btn = (kind, id, name, src) => `<button type="button" data-${kind}="${esc(id)}" aria-pressed="${state[kind+'s'].includes(String(id))}"><img loading="lazy" alt="" src="${esc(src)}">${esc(name)}</button>`;
    const itemName = id => it.data?.data?.[id]?.name || ('Item ' + id);
    const h = await data.getMatchHistory();
    const hist = Array.isArray(h.data) ? h.data : [];
    const mine = state.mine ? [state.mine.id, state.mine.name] : [];
    const pool = mine.length ? hist.filter(m => mine.includes(String(m.champion))) : hist;
    const base = NX.stats.stat(pool), rows = NX.stats.buildRows(pool, state.items), enough = pool.length >= 5;
    const statRow = (name, s, note = '') => `<div class="card glass stat small buildstat"><span class="muted">${esc(name)}</span><b>${ui.num(s.count)} maç</b><span class="muted">Kazanma ${ui.pct(s.win)}</span><span class="muted">Ort. altın ${ui.num(s.totalGold,0)}</span><span class="muted">Ort. süre ${ui.num(s.min,1)} dk</span>${note}</div>`;
    const buildStats = card('Gerçek item ve altın istatistiklerin', !hist.length ? '<p class="muted">Henüz maç yok. Maçlar geldikçe kendi item ve altın istatistiklerin burada görünür.</p>' : `<p class="muted">Kaynak: senin maç geçmişin (${esc(state.mine ? state.mine.name + ' maçların' : 'tüm maçların')}), ${ui.num(pool.length)} maç. Seçtiğin itemlarla oynadığın maçlar yan yana.</p>${(state.mine && !enough) ? '<p class="state info muted">Bu şampiyonda 5 maçtan az veri var; item istatistikleri karar için yeterli değil.</p>' : (!state.mine && !enough) ? '<p class="state info muted">En az 5 maç gerekli; örneklem küçük.</p>' : ''}<div class="grid buildstats">${statRow('Tüm maçlar', base)}${rows.map(r => statRow(itemName(r.id), r, r.enough ? '' : '<span class="muted">Bu item 5 maçtan az; yetersiz.</span>')).join('')}</div>${state.items.length ? '' : '<p class="muted">Item seçince o itemle oynadığın maçların istatistiği burada görünür.</p>'}<p class="muted">Altın: maç sonu <code>goldEarned</code> ortalaması. Süre: <code>gameDuration</code>. Item: <code>item0..item6</code> alanları. Yalnızca kendi maçların; rakip veya dış istatistik sitesi verisi değil.</p>`);
    const itemCard = card('Itemler ' + badge(it.status), it.status === 'error' && !it.data ? ui.errorCard('Item listesi alınamadı. Bağlantını kontrol et.') : items.length ? `<input id="iq" placeholder="Item ara" aria-label="Item ara"><div class="picks" id="items">${items.map(([id,x]) => btn('item', id, x.name, data.img('item', x.image?.full || ''))).join('')}</div>` : ui.empty('Item listesi boş.'));
    const runeCard = card('Rune’lar ' + badge(ru.status), ru.status === 'error' && !ru.data ? ui.errorCard('Rune listesi alınamadı. Bağlantını kontrol et.') : runePages.length ? runePages.map(p => `<details><summary>${esc(p.name)}</summary>${(p.slots || []).map(s => `<div class="picks">${(s.runes || []).map(r => btn('rune', r.id, r.name, data.runeImg(r.icon || ''))).join('')}</div>`).join('<hr>')}</details>`).join('') : ui.empty('Rune listesi boş.'));
    const why = {'Karışık':'Önce hasarını tamamlayan core itemlere odaklan.','Ağır fiziksel':'Zırh veren bir item düşün.','Ağır büyü':'Büyü direnci veren bir item düşün.','Çok iyileşen':'Ağır yara veren bir item düşün.'};
    return `<h1>Build Lab</h1><div class="row"><button type="button" data-pick="mine">${state.mine ? esc(state.mine.name) : 'Şampiyon seç'}</button>${select('threat','Rakip takım',Object.keys(why),load('threat','Karışık'))}</div>` +
      card('Ne düşünmelisin', `<p id="why"></p>`) +
      card('Seçimin', `<p>${state.items.length ? state.items.map(id => esc(itemName(id))).join(', ') : 'Item seçmedin.'}</p><p>${state.runes.length ? state.runes.map(id => esc(runeName(id))).join(', ') : 'Rune seçmedin.'}</p><div class="row"><button type="button" data-act="save">Kaydet</button><button type="button" data-act="clear">Temizle</button></div>`) +
      buildStats + itemCard + runeCard +
      '<p class="muted">Bu ekran item ve rune seçimini kaydetmene yardım eder. İstatistikler yalnızca kendi maçlarından hesaplanır; doğrulanmış dış kaynak olmadan rakip win rate, pick rate veya “en iyi build” göstermez.</p>';
  },
  async match(id){
    const r = await data.getMatchDetails(id), m = r.data;
    if(!m){
      if(r.status === 'error') return `<h1>Maç</h1>` + ui.errorCard(r.code ? ui.errorText(r) : 'Maç detayı alınamadı.');
      return `<h1>Maç</h1>` + card('Maç bulunamadı', '<a class="chip" href="#review">Maç listesine dön</a>');
    }
    const [it, ru, su] = await Promise.all([data.getItemData(), data.getRuneData(), data.getSummonerData()]);
    const items = it.data?.data || {};
    const runes = {};
    (Array.isArray(ru.data) ? ru.data : []).forEach(p => (p.slots || []).forEach(s => (s.runes || []).forEach(x => { runes[String(x.id)] = x; })));
    const spells = su.data?.data || {};
    const itemIcon = id => {
      const x = items[String(id)];
      if(!x) return `<span class="icon">Bilinmeyen item (${esc(id)})</span>`;
      return `<span class="icon"><img loading="lazy" alt="" src="${esc(data.img('item', x.image?.full || ''))}">${esc(x.name || '')}</span>`;
    };
    const playerCard = p => {
      const team = p.teamId === 100 ? 'Mavi' : 'Kırmızı';
      const itemsHtml = [0,1,2,3,4,5,6].map(i => +p['item'+i]).filter(id => id > 0).map(itemIcon).join('') || '<span class="muted">Item yok</span>';
      const runeId = p.perks?.styles?.[0]?.selections?.[0]?.perk ?? (Array.isArray(p.runes) ? p.runes[0] : null);
      const rune = runeId ? runes[String(runeId)] : null;
      const runeHtml = rune ? `<span class="icon"><img loading="lazy" alt="" src="${esc(data.runeImg(rune.icon || ''))}">${esc(rune.name || '')}</span>` : '<span class="muted">Rune bilgisi yok</span>';
      const spellHtml = [p.summoner1Id, p.summoner2Id].filter(Boolean).map(sid => {
        const s = spells[String(sid)];
        return s ? `<span class="icon"><img loading="lazy" alt="" src="${esc(data.img('spell', s.image?.full || ''))}">${esc(s.name || '')}</span>` : `<span class="icon">Sihirdar büyüsü ${esc(sid)}</span>`;
      }).join('') || '<span class="muted">Büyü bilgisi yok</span>';
      return `<article class="player ${p.teamId === 100 ? 'blue' : 'red'}"><header><b>${esc(p.championName || 'Bilinmeyen')}</b> <span class="muted">${team} · ${ui.num(p.kills)}/${ui.num(p.deaths)}/${ui.num(p.assists)} · ${ui.num(p.goldEarned)} altın · ${ui.num(p.totalDamageDealtToChampions)} hasar · ${ui.num(p.visionScore)} görüş</span></header><div class="icons"><span class="muted">Itemler:</span>${itemsHtml}</div><div class="icons"><span class="muted">Rune:</span>${runeHtml}</div><div class="icons"><span class="muted">Büyüler:</span>${spellHtml}</div></article>`;
    };
    const players = Array.isArray(m.players) ? m.players : [];
    const playersCard = card('10 oyuncu', (players.length ? `<div class="players">${players.map(playerCard).join('')}</div>` : '<p class="muted">Oyuncu listesi yok.</p>') + (it.status === 'error' ? '<p class="muted">Item adları alınamadı; bilinmeyen itemler kimlikle gösteriliyor.</p>' : ''));
    const csPerMin = ui.num(perMin(m, m.cs), 1);
    const tl = m.timeline;
    const clock = ms => { const s = Math.max(0, Math.floor((+ms || 0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    const teamName = id => id === 100 ? 'Mavi' : id === 200 ? 'Kırmızı' : '';
    const eventText = e => {
      if(e.kind === 'death') return `${e.killer} → ${e.victim}${e.assists.length ? ` (yardım: ${e.assists.join(', ')})` : ''}`;
      if(e.kind === 'tower') return `${teamName(e.teamId)} takım kule yıktı${e.lane ? ` (${e.lane})` : ''}`;
      if(e.kind === 'objective') return `${teamName(e.teamId)} takım ${e.monster} aldı${e.mine ? ' · sen katıldın' : ''}`;
      return '';
    };
    const tlCard = !tl ? card('Zaman çizelgesi', r.timelineError ? ui.errorCard(ui.errorText(r.timelineError)) : '<p class="muted">Zaman çizelgesi verisi yok.</p>') :
      (Array.isArray(tl.events) && tl.events.length ? card('Zaman çizelgesi', `<ol class="timeline">${tl.events.map(e => `<li><span class="muted">${clock(e.t)}</span> ${esc(eventText(e))}</li>`).join('')}</ol><p class="muted">Veri alanı: timeline <code>info.frames[].events[]</code>; olay türleri <code>CHAMPION_KILL</code>, <code>BUILDING_KILL</code> (TOWER_BUILDING), <code>ELITE_MONSTER_KILL</code>. Sıra <code>timestamp</code> (ms) değerine göre.</p>`) : card('Zaman çizelgesi', '<p class="muted">Zaman çizelgesinde olay yok.</p>'));
    const objCard = tl ? card('Objective katılımı', `<p>${ui.num(tl.myObjectives)} / ${ui.num(tl.teamObjectives)} takım objective’inde yer aldın.</p><p class="muted">Veri alanı: <code>ELITE_MONSTER_KILL</code> olaylarında <code>teamId</code>, <code>killerId</code> ve <code>assistingParticipantIds</code>. Takımın objective sayısı ile senin katıldığın sayı karşılaştırılır.</p>`) : card('Objective katılımı', '<p class="muted">Objective verisi için zaman çizelgesi gerekli.</p>');
    const earlyCard = tl ? card('Erken ölümler', `<p>İlk 14 dakikada ${ui.num(tl.earlyDeaths)} ölüm (toplam ${ui.num(tl.deaths)}).</p><p class="muted">Veri alanı: <code>CHAMPION_KILL</code> olaylarında <code>victimId</code> senin oyuncu numarana eşit ve <code>timestamp</code> ≤ 840000 ms.</p>`) : card('Erken ölümler', '<p class="muted">Erken ölüm verisi için zaman çizelgesi gerekli.</p>');
    const fieldsCard = card('Dakika başına değerler hangi alandan?', '<p class="muted">CS/dk: <code>info.participants[].totalMinionsKilled + neutralMinionsKilled</code> ÷ <code>info.gameDuration/60</code>. Hasar/dk: <code>totalDamageDealtToChampions</code> ÷ aynı süre. Altın/dk: <code>goldEarned</code> ÷ aynı süre. Görüş skoru: <code>visionScore</code> (maç toplamı). Rol: <code>teamPosition</code>.</p>');
    const gd = Array.isArray(tl?.goldDiff) ? tl.goldDiff : [];
    const goldCard = card('Altın farkı', gd.length ? chart(gd.map(x => x.diff), 'Altın farkı (Mavi - Kırmızı)', {zero:true, d:0, unit:'dakika', tip:(v, i) => `${gd[i].min}. dakika: ${v > 0 ? '+' : ''}${ui.num(v)} altın`}) + '<p class="muted">Dakika dakika Mavi - Kırmızı altın farkı. Veri alanı: <code>info.frames[].participantFrames[].totalGold</code>; her karede iki takımın toplamı çıkarılır.</p>' : '<p class="muted">Altın farkı için timeline <code>participantFrames</code> verisi yok.</p>');
    const finished = ((+m.gameDuration || 0) > 0) || ((+m.min || 0) > 0);
    const savedSummary = load('summary-' + m.id, null);
    const summaryCard = finished ? card('AI özeti', `<p class="muted">AI özeti yalnızca bitmiş maçlar için üretilir. Sunucu AI sağlayıcısı ayarlı değilse açık kural özeti gösterilir.</p><div class="row"><button type="button" data-act="summary" data-id="${esc(m.id)}">AI özeti oluştur</button></div><div id="ai-summary" aria-live="polite">${summaryHtml(savedSummary)}</div>`) : card('AI özeti', '<p class="muted">Maç henüz bitmedi; AI özeti yalnızca bitmiş maçlar için üretilir.</p>');
    return `<p><a class="chip" href="#review">← Maçlar</a></p><h1>${esc(m.champion)}, ${m.win ? 'galibiyet' : 'yenilgi'} ${badge(r.status)}</h1>` + when(r) +
      `<div class="grid stats6">${stat('K/D/A', `${ui.num(m.k)}/${ui.num(m.d)}/${ui.num(m.a)}`)}${stat('CS', ui.num(m.cs))}${stat('CS / dk', csPerMin)}${stat('Hasar', ui.num(m.damage))}${stat('Altın', ui.num(m.gold))}${stat('Görüş', ui.num(m.vision))}</div>` +
      card('Özet', `<p>${(+m.d || 0) > 4 ? `${ui.num(m.d)} kez öldün. En çok burayı düzeltmen gerekiyor.` : `Sadece ${ui.num(m.d)} kez öldün, hayatta kalman iyiydi.`} Dakikada ${csPerMin} CS aldın.</p>`) +
      tlCard + goldCard + `<div class="two">${objCard}${earlyCard}</div>` + summaryCard + fieldsCard + playersCard +
      card('Sonraki maç için üç hedef', '<p>Dakikada en az 7 CS hedefle.<br>En fazla 4 kez öl.<br>Her objective öncesi görüş kur.</p><p class="muted">Bu hedefler genel ilkelerdir. Kişisel hedeflerini Panel’deki Hedef takibi bölümünden seçip sabitleyebilirsin.</p>');
  },
  async profile(){
    const [p, h] = await Promise.all([data.getPlayerProfile(), data.getMatchHistory()]);
    if(p.status === 'error' || !p.data) return `<h1>Profil</h1>` + ui.errorCard(ui.errorText(p));
    const hist = Array.isArray(h.data) ? h.data : [], u = p.data;
    const sync = h.sync || p.sync || data.getSyncInfo?.();
    const o = [...hist].reverse();
    const trendHtml = o.length ? card('Gidişat', `<div class="two"><div>${chart(o.map(m => kda(m)), 'KDA')}</div><div>${chart(o.map(m => perMin(m, m.cs)), 'CS/dk')}</div></div>`) : '';
    const names = [...new Set(hist.map(m => m.champion))];
    const rows = names.map(n => {
      const l = hist.filter(m => m.champion === n), s = engine.stats(l);
      return `<tr><td data-label="Şampiyon">${esc(n)}</td><td data-label="Maç">${ui.num(s.count)}${s.count < 5 ? ' <span class="muted">(5 altı)</span>' : ''}</td><td data-label="Kazanma">${ui.pct(s.win)}</td><td data-label="KDA">${ui.num(s.kda,2)}</td><td data-label="CS/dk">${ui.num(s.cs,1)}</td></tr>`;
    }).join('');
    const comp = card('Şampiyon karşılaştırması', names.length ? `<div class="scroll"><table class="table-cards"><thead><tr><th>Şampiyon</th><th>Maç</th><th>Kazanma</th><th>KDA</th><th>CS/dk</th></tr></thead><tbody>${rows}</tbody></table></div><p class="muted">Bir şampiyonda 5 maçtan az veri varsa yorum güvenilir değil; tabloda “5 altı” yazar.</p>` : '<p class="muted">Henüz maç yok.</p>');
    return `<h1>${esc(u.name)}#${esc(u.tag)} ${badge(p.status)}</h1>${when(p)}${ui.syncInfo(sync)}${NX.API && (sync || load('linked', null)) ? '<div class="row"><button type="button" data-act="sync">Yenile</button></div>' : ''}${statGrid(hist)}${hist.length ? '' : ui.empty('Henüz maç yok. İstatistikler maç oynadıkça dolacak.')}${trendHtml}${lpCard()}${comp}`;
  }
};

Object.assign(screens, NX.extra);

function bind(route){
  if(route === 'counter'){
    const lane = $('#lane');
    if(lane) lane.onchange = () => { state.lane = lane.value; save('lane', lane.value); };
  }
  if(route === 'build'){
    const why = {'Karışık':'Önce hasarını tamamlayan core itemlere odaklan.','Ağır fiziksel':'Zırh veren bir item düşün.','Ağır büyü':'Büyü direnci veren bir item düşün.','Çok iyileşen':'Ağır yara veren bir item düşün.'};
    const th = $('#threat');
    if(th){ const f = () => { save('threat', th.value); const el = $('#why'); if(el) el.textContent = why[th.value] || ''; }; th.onchange = f; f(); }
    const iq = $('#iq');
    if(iq) iq.oninput = e => document.querySelectorAll('#items button').forEach(b => { b.hidden = !b.textContent.toLocaleLowerCase('tr').includes(e.target.value.toLocaleLowerCase('tr')); });
  }
}

const NAV = [['dashboard','Panel','Dashboard'],['counter','Counter','Counter'],['build','Build','Build'],['review','Maçlar','Matches'],['more','Daha fazla','More']];
function updateNav(navRoute){
  const nav = $('#nav'); if(!nav) return;
  const en = NX.lang?.() === 'en';
  nav.innerHTML = NAV.map(x => `<a href="#${x[0]}" ${x[0] === navRoute ? 'aria-current="page"' : ''}>${en ? x[2] : x[1]}</a>`).join('');
}
function updateTop(){
  const el = $('#top'); if(!el) return;
  const linked = load('linked', null), srv = load('srv', 'TR'), sync = data.getSyncInfo?.();
  const en = NX.lang?.() === 'en';
  const at = sync?.at ? new Date(sync.at).toLocaleString(en ? 'en-GB' : 'tr-TR') : '—';
  const who = linked ? `${linked} · ${srv}` : (en ? 'Sample player' : 'Örnek oyuncu');
  el.innerHTML = `<span><b>${esc(who)}</b></span><span class="muted">${en ? 'Last update' : 'Son güncelleme'}: ${esc(at)}</span>`;
}
function initPWA(){
  const box = $('#update');
  if(box){
    box.onclick = e => {
      const b = e.target.closest('button'); if(!b) return;
      if(b.dataset.act === 'dismiss-update'){ box.hidden = true; return; }
      if(b.dataset.act === 'update'){
        if(waiting){ reloading = true; waiting.postMessage({type:'SKIP_WAITING'}); setTimeout(() => { location.reload(); }, 350); }
        else location.reload();
      }
    };
  }
  if(!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if(reloading) location.reload(); });
  navigator.serviceWorker.register('./sw.js', {scope:'./'}).then(reg => {
    if(reg.waiting){ waiting = reg.waiting; if(box) box.hidden = false; }
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing; if(!nw) return;
      nw.addEventListener('statechange', () => {
        if(nw.state === 'installed' && navigator.serviceWorker.controller){ waiting = nw; if(box) box.hidden = false; }
      });
    });
  }).catch(() => {});
}
let waiting = null, reloading = false;

async function render(){
  const raw = location.hash.slice(1) || 'dashboard';
  const i = raw.indexOf('-');
  const name = i < 0 ? raw : raw.slice(0, i), id = i < 0 ? undefined : raw.slice(i + 1);
  const route = screens[name] ? name : 'dashboard';
  const navRoute = route === 'match' ? 'review' : ['coach','champions','champion','profile','settings'].includes(route) ? 'more' : route;
  const view = $('#view');
  updateNav(navRoute);
  view.innerHTML = ui.loading();
  let html;
  try{ html = await screens[route](id); }
  catch(e){ console.error(e); view.innerHTML = ui.errorCard('Ekran yüklenemedi. Tekrar dene.'); return; }
  view.innerHTML = NX.translate ? NX.translate(html || ui.empty('İçerik yok.')) : (html || ui.empty('İçerik yok.'));
  try{ bind(route); }catch(e){ console.error(e); }
  if(NX.binds && NX.binds[route]){ try{ NX.binds[route](render); }catch(e){ console.error(e); } }
  NX.renderNotices?.();
  if(NX.lang?.() === 'en'){ const n = $('#notices'); if(n && NX.translate) n.innerHTML = NX.translate(n.innerHTML); }
  updateTop();
}
NX.render = render;

$('#view').onclick = async e => {
  const b = e.target.closest('button'); if(!b) return;
  const d = b.dataset;
  if(d.act === 'pin-goals'){
    const checked = [...document.querySelectorAll('input[name="goal"]:checked')].map(x => x.value);
    if(checked.length !== 3){ ui.toast('Tam 3 hedef seç.'); return; }
    try{ const r = await data.getMatchHistory(); if(!NX.stats.pinGoals(checked, r.data || [])) throw 1; ui.toast('Hedefler sabitlendi'); render(); }
    catch(err){ ui.toast('Hedefler kaydedilemedi'); }
    return;
  }
  if(d.act === 'reset-goals'){ NX.stats.resetGoals(); ui.toast('Hedefler sıfırlandı'); render(); return; }
  if(d.act === 'summary'){
    b.disabled = true; const box = $('#ai-summary'); if(box) box.innerHTML = '<p class="muted">Özet hazırlanıyor…</p>';
    try{
      const mr = await data.getMatchDetails(d.id);
      const s = await data.getMatchSummary(mr.data);
      const saved = {...s, at:s.at || Date.now()};
      if(!saved.text && !saved.message) saved.message = ui.errorText(saved);
      save('summary-' + d.id, saved);
      if(box) box.innerHTML = summaryHtml(saved);
    }catch(err){ if(box) box.innerHTML = '<p class="muted">Özet alınamadı. Tekrar dene.</p>'; }
    b.disabled = false; return;
  }
  if(d.go){ location.hash = d.go; return; }
  if(d.pick){ champPicker(d.pick, d.pick === 'mine' ? 'Şampiyonun' : 'Rakip', render); return; }
  if(d.fav){
    const l = load('fav', []), id = d.fav, on = !l.includes(id);
    save('fav', on ? [...l, id] : l.filter(x => x !== id));
    ui.toast(on ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı');
    render();
    return;
  }
  for(const k of ['item','rune']) if(d[k]){
    const l = state[k+'s'], i = l.indexOf(d[k]);
    i < 0 ? l.push(d[k]) : l.splice(i, 1);
    b.setAttribute('aria-pressed', String(i < 0));
    ui.toast(i < 0 ? 'Eklendi' : 'Çıkarıldı');
    if(k === 'item' && location.hash.startsWith('#build')){ save('items', state.items); render(); return; }
  }
  if(d.act === 'save'){ const ok = save('items', state.items) && save('runes', state.runes); ui.toast(ok ? 'Build kaydedildi' : 'Kaydedilemedi'); render(); }
  if(d.act === 'clear'){ state.items = []; state.runes = []; save('items', []); save('runes', []); render(); }
  if(d.act === 'retry'){ render(); }
  if(d.act === 'sync'){
    if(!NX.API){ ui.toast('Riot hesabı bağlı değil'); return; }
    b.disabled = true; ui.toast('Senkronize ediliyor…');
    Promise.resolve(data.syncNow?.()).then(r => {
      const bad = r?.sync?.status === 'error' || r?.status === 'error';
      ui.toast(bad ? 'Senkron başarısız: ' + (r?.sync?.code ? ui.errorText(r.sync) : 'Bağlantıyı kontrol et') : 'Senkron tamamlandı');
      render();
    }).catch(() => { ui.toast('Senkron başarısız'); render(); });
    return;
  }
  if(d.act === 'wipe'){
    ui.modal('<h2>Kayıtlarımı sil</h2><p><code>nx-</code> ile başlayan tüm yerel kayıtlar, önbellek ve ayarlar silinecek. Bu işlem geri alınamaz.</p><div class="row"><button type="button" id="yes">Sil</button><button type="button" id="no">Vazgeç</button></div>');
    const yes = $('#yes'), no = $('#no');
    if(yes) yes.onclick = () => {
      NX.clearAll?.();
      state.items = []; state.runes = []; state.mine = null; state.enemy = null; state.lane = 'Mid'; state.champQuery = ''; state.champTag = '';
      document.body.classList.remove('calm');
      $('#modal').close();
      render();
      ui.toast('Tüm kayıtlar silindi');
    };
    if(no) no.onclick = () => $('#modal').close();
  }
};

NX.applyLang?.(); NX.applyTheme?.();
document.body.classList.toggle('calm', load('calm', false));
const noticeBox = $('#notices');
if(noticeBox) noticeBox.onclick = e => { const b = e.target.closest('[data-dismiss]'); if(!b) return; NX.dismissNotice?.(b.dataset.dismiss); NX.renderNotices?.(); if(NX.lang?.() === 'en'){ const n = $('#notices'); if(n && NX.translate) n.innerHTML = NX.translate(n.innerHTML); } };
initPWA();
addEventListener('hashchange', render);
render();
})();
