(() => {
const {ui, data, engine} = NX, {esc, card, badge, select} = ui;
const $ = s => document.querySelector(s);
const load = (k,d) => { try{ return JSON.parse(localStorage.getItem('nx-'+k)) ?? d; }catch(e){ return d; } };
const save = (k,v) => { try{ localStorage.setItem('nx-'+k, JSON.stringify(v)); return true; }catch(e){ return false; } };
const strip = s => esc(String(s ?? '').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim());
const when = r => r ? `<p class="muted">${r.fetchedAt ? `Kaynak: ${esc(r.source || 'bilinmiyor')}, patch ${esc(r.patchVersion || 'bilinmiyor')}, alınma ${esc(new Date(r.fetchedAt).toLocaleString('tr-TR'))} ` : ''}${badge(r.status)}${r.status === 'stale' ? ' Eski önbellek gösteriliyor.' : ''}${r.status === 'demo' ? ' Bu ekran örnek veri gösteriyor.' : ''}</p>` : '';
const ROLES = {Mage:'Büyücü', Assassin:'Suikastçı', Fighter:'Dövüşçü', Tank:'Tank', Marksman:'Nişancı', Support:'Destek'};
const kit = d => {
  const spells = Array.isArray(d.spells) ? d.spells : [];
  const list = [['Pasif', d.passive], ...spells.map((s,i) => ['QWER'[i], s])].filter(x => x[1]);
  return list.map(([k,s]) => `<details><summary>${esc(k)}: ${esc(s.name || '')}${s.cooldownBurn ? ` (bekleme ${esc(s.cooldownBurn)} sn)` : ''}</summary><p>${strip(s.description || '')}</p></details>`).join('') || '<p class="muted">Yetenek bilgisi yok.</p>';
};
const champCard = (c, fav) => `<div class="champ"><button class="favbtn" type="button" data-fav="${esc(c.id)}" aria-pressed="${fav}" aria-label="${fav ? 'Favorilerden çıkar' : 'Favorilere ekle'}: ${esc(c.name)}">${fav ? '★' : '☆'}</button><a href="#champion-${esc(c.id)}"><img loading="lazy" alt="" src="${esc(data.img('champion', c.image?.full || ''))}"><span>${esc(c.name)}</span></a></div>`;

NX.extra = {
  async champions(){
    const r = await data.getChampionData();
    if(!r.data) return `<h1>Şampiyonlar</h1>` + (r.status === 'error' ? ui.errorCard('Şampiyon listesi alınamadı. Bağlantını kontrol et.') : ui.empty('Şampiyon listesi boş.'));
    const all = Object.values(r.data.data || {});
    if(!all.length) return `<h1>Şampiyonlar ${badge(r.status)}</h1>` + when(r) + ui.empty('Şampiyon listesi boş.');
    const fav = load('fav', []), recent = load('recent', []);
    const byIds = ids => ids.map(id => all.find(c => c.id === id)).filter(Boolean);
    const grid = list => list.length ? `<div class="champgrid">${list.map(c => champCard(c, fav.includes(c.id))).join('')}</div>` : '<p class="muted">Henüz yok.</p>';
    const st = NX.state || {};
    st.champAll = all;
    const q = st.champQuery || '', tag = st.champTag || '';
    const filtered = all.filter(c => c.name.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr')) && (!tag || (c.tags || []).includes(tag)));
    return `<h1>Şampiyonlar ${badge(r.status)}</h1>${when(r)}` +
      card('Favoriler', grid(byIds(fav))) +
      card('Son baktıkların', grid(byIds(recent))) +
      card('Tüm şampiyonlar', `<div class="row"><input id="cq" value="${esc(q)}" placeholder="İsimle ara" aria-label="Şampiyon ara"><select id="ctag" aria-label="Rol filtresi"><option value="">Tüm roller</option>${Object.entries(ROLES).map(([k,v]) => `<option value="${esc(k)}" ${k === tag ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div><p id="cmeta" class="muted">${filtered.length} şampiyon</p><div id="cgrid">${filtered.length ? `<div class="champgrid">${filtered.map(c => champCard(c, fav.includes(c.id))).join('')}</div>` : '<p class="muted">Bu filtrede şampiyon yok.</p>'}</div>`);
  },
  async champion(id){
    const r = await data.getChampionDetail(id);
    const d = r.data?.data?.[id];
    if(!d) return `<h1>Şampiyon</h1>` + (r.status === 'error' || !r.data ? ui.errorCard('Şampiyon verisi alınamadı.') : card('Şampiyon bulunamadı','<a class="chip" href="#champions">Listeye dön</a>'));
    save('recent', [id, ...load('recent', []).filter(x => x !== id)].slice(0, 6));
    const fav = load('fav', []).includes(id);
    return `<p><a class="chip" href="#champions">← Şampiyonlar</a></p><h1>${esc(d.name)} ${badge(r.status)}</h1><p>${esc(d.title || '')}. Kaynak tipi: ${esc(d.partype || 'yok')}.</p><div class="row"><button type="button" data-fav="${esc(id)}" aria-pressed="${fav}" aria-label="Favori">${fav ? '★ Favoride' : '☆ Favoriye ekle'}</button></div>` + card('Yetenekler', kit(d)) + when(r);
  },
  async coach(){
    return `<h1>AI Coach</h1><p class="muted">Kural motoru. Maç öncesi ve maç sonrası planlama içindir; canlı oyun verisi almaz, durumu sen giriyorsun.</p>` + card('Durum', `<div class="row">${select('phase','Aşama',['Erken','Orta','Geç'])}${select('match','Durum',['Eşit','Geride','Önde'])}${select('jungle','Rakip ormancı',['Görünüyor','Görünmüyor'],'Görünmüyor')}${select('objective','Objective',['Yok','Ejder','Baron'])}${select('deaths','Son ölüm',['0','1','2','3'])}</div><div id="recs" aria-live="polite"></div>`);
  },
  async review(){
    const h = await data.getMatchHistory();
    const list = Array.isArray(h.data) ? h.data : [];
    if(h.status === 'error' && !list.length) return `<h1>Match Review ${badge(h.status)}</h1>` + ui.errorCard('Maç geçmişi alınamadı. Bağlantını kontrol et.');
    if(!list.length) return `<h1>Match Review ${badge(h.status)}</h1>${when(h)}` + ui.empty('Henüz maç yok. Maç oynadıktan sonra burada inceleme görünecek.');
    const rows = [10,20,50].map(n => {
      const p = engine.performance(list, n);
      if(!p.count) return '';
      return `<tr><td data-label="Dönem">Son ${n}</td><td data-label="Maç">${p.count}${p.enough ? '' : ' (yetersiz)'}</td><td data-label="Kazanma">${ui.pct(p.win)}</td><td data-label="KDA">${ui.num(p.kda, 2)}</td><td data-label="CS/dk">${ui.num(p.cs, 1)}</td><td data-label="KDA trendi">${esc(p.trend)}</td></tr>`;
    }).join('');
    const champs = [...new Set(list.map(m => m.champion))].sort((a,b) => String(a).localeCompare(String(b),'tr'));
    const roles = [...new Set(list.map(m => m.role))].sort();
    const stats = card('Gelişim', `<div class="scroll"><table class="table-cards"><thead><tr><th>Dönem</th><th>Maç</th><th>Kazanma</th><th>KDA</th><th>CS/dk</th><th>KDA trendi</th></tr></thead><tbody>${rows}</tbody></table></div>`);
    const filters = `<div class="row">${select('res','Sonuç',['Tümü','Galibiyet','Yenilgi'])}${select('ch','Şampiyon',['Tümü',...champs])}${select('role','Rol',['Tümü',...roles])}${select('date','Tarih',['Tümü','Son 7 gün','Son 30 gün'])}</div>`;
    return `<h1>Match Review ${badge(h.status)}</h1>${when(h)}` + stats + card('Maçlar', filters + `<div id="mlist" aria-live="polite">${ui.matchTable(list)}</div>`);
  },
  async more(){
    const items = [['coach','AI Coach','Maç öncesi ve sonrası plan'],['champions','Şampiyonlar','Görsel liste, rol filtresi ve favoriler'],['profile','Profil','İstatistikler ve şampiyon karşılaştırması'],['settings','Ayarlar','Riot hesabı, görünüm ve kayıtlar']];
    return `<h1>Daha fazla</h1>` + card('Araçlar', items.map(([h,t,d]) => `<p><a class="chip" href="#${h}">${esc(t)}</a> <span class="muted">${esc(d)}</span></p>`).join(''));
  },
  async settings(){
    const linked = load('linked', null), srv = load('srv', 'TR');
    const sync = data.getSyncInfo?.();
    return `<h1>Ayarlar</h1>` +
      card('Riot hesabı', `<p>${linked ? `Bağlı: <b>${esc(linked)}</b>` : 'Bağlı değil'}</p>${NX.API ? ui.syncInfo(sync) : ''}<div class="row"><input id="rid" placeholder="GameName#TagLine" aria-label="Riot ID" autocomplete="off">${select('srv','Sunucu',['TR','EUW','EUNE','NA','KR','JP','BR','OCE'],srv)}<button id="find" type="button">Hesabı ara</button>${linked ? '<button id="unlink" type="button">Bağlantıyı kaldır</button>' : ''}${linked && NX.API ? '<button type="button" data-act="sync">Yenile</button>' : ''}</div><div id="found" aria-live="polite"></div><p class="muted">Gerçek arama için güvenli bir sunucu gerekiyor. ${NX.API ? '' : 'Şu an yalnızca örnek hesap DemoOyuncu#TR1 bulunur.'} Riot ID aramak hesabın sana ait olduğunu doğrulamaz; sahiplik için Riot Sign On gerekir ve bu Riot’un onayına bağlıdır.</p>`) +
      card('Görünüm', `<label><input type="checkbox" id="calm" ${load('calm', false) ? 'checked' : ''}> Animasyonları azalt</label>`) +
      card('Veri kaynakları', `<p>Profil ve maçlar: ${NX.API ? 'Riot API (sunucu üzerinden)' : 'örnek veri'}</p><p>Şampiyon, item, rune ve sihirdar büyüsü: Riot Data Dragon</p><p>Eşleşme istatistiği: doğrulanmış kaynak bağlı değil, sayı gösterilmiyor.</p><p>Riot API anahtarı tarayıcıya konmaz; yalnızca sunucuda tutulur.</p>`) +
      card('Gizlilik ve kayıtlar', `<p>Ayarların, build seçimin ve önbellek bu tarayıcıda <code>nx-</code> önekli kayıtlarda saklanır.</p><div class="row"><button type="button" data-act="wipe">Kayıtlarımı sil</button></div><p class="muted">Bu düğme onay sorar; sonra <code>nx-</code> ile başlayan tüm yerel kayıtları ve önbelleği siler.</p>`) +
      card('Hata kayıtları', NX.log && NX.log.length ? NX.log.map(esc).join('<br>') : '<p class="muted">Kayıt yok.</p>');
  }
};

NX.binds = {
  champions(){
    const st = NX.state || (NX.state = {});
    const draw = () => {
      const q = ($('#cq')?.value || ''), ql = q.toLocaleLowerCase('tr'), tag = $('#ctag')?.value || '';
      st.champQuery = q; st.champTag = tag;
      const fav = load('fav', []);
      const list = (st.champAll || []).filter(c => c && c.name.toLocaleLowerCase('tr').includes(ql) && (!tag || (c.tags || []).includes(tag)));
      const el = $('#cgrid'), meta = $('#cmeta');
      if(el) el.innerHTML = list.length ? `<div class="champgrid">${list.map(c => champCard(c, fav.includes(c.id))).join('')}</div>` : '<p class="muted">Bu filtrede şampiyon yok.</p>';
      if(meta) meta.textContent = `${list.length} şampiyon`;
    };
    if($('#cq')) $('#cq').oninput = draw;
    if($('#ctag')) $('#ctag').onchange = draw;
  },
  coach(){
    const f = () => {
      const keys = ['phase','match','jungle','objective','deaths'];
      const c = Object.fromEntries(keys.map(k => [k, $('#'+k)?.value || '']));
      const el = $('#recs'); if(!el) return;
      el.innerHTML = engine.coach(c).map(r => card(`${esc(['Kritik','Yüksek','Orta','Düşük'][r.p])}: ${esc(r.s)}`, `<p><b>Yap:</b> ${esc(r.a)}</p><p><b>Neden:</b> ${esc(r.w)}</p><p><b>Risk:</b> ${esc(r.k)}</p><p><b>Sonraki kontrol:</b> ${esc(r.n)}</p>`)).join('');
    };
    ['phase','match','jungle','objective','deaths'].forEach(k => { const el = $('#'+k); if(el) el.onchange = f; });
    f();
  },
  review(){
    let list = [];
    data.getMatchHistory().then(h => { list = Array.isArray(h.data) ? h.data : []; apply(); });
    const apply = () => {
      const el = $('#mlist'); if(!el) return;
      const r = $('#res')?.value || 'Tümü', c = $('#ch')?.value || 'Tümü', ro = $('#role')?.value || 'Tümü', d = $('#date')?.value || 'Tümü';
      const days = d === 'Son 7 gün' ? 7 : d === 'Son 30 gün' ? 30 : 0;
      const maxAge = days * 864e5, now = Date.now();
      const filtered = list.filter(m => {
        if(r !== 'Tümü' && m.win !== (r === 'Galibiyet')) return false;
        if(c !== 'Tümü' && m.champion !== c) return false;
        if(ro !== 'Tümü' && m.role !== ro) return false;
        if(days){ const t = new Date(m.date).getTime(); if(!Number.isFinite(t) || now - t > maxAge || t > now + 864e5) return false; }
        return true;
      });
      el.innerHTML = ui.matchTable(filtered);
    };
    ['res','ch','role','date'].forEach(k => { const el = $('#'+k); if(el) el.onchange = apply; });
  },
  settings(rerender){
    const find = $('#find');
    if(find) find.onclick = async () => {
      const id = ($('#rid')?.value || '').trim(), srv = $('#srv')?.value || 'TR';
      const out = $('#found'); if(!out) return;
      out.innerHTML = '<p class="muted">Aranıyor…</p>';
      try{
        const r = await data.findAccount(id, srv);
        if(r.data){
          out.innerHTML = `<p>Hesap bulundu: ${esc(id)}</p><button type="button" id="ok">Onayla ve bağla</button>`;
          $('#ok').onclick = () => {
            const oldLinked = load('linked', null), oldSrv = load('srv', 'TR');
            const cand = load('candidate', null) || {id, platform: data.platformFor?.(srv)};
            if(oldLinked && (oldLinked !== id || oldSrv !== srv)) data.removeAccount?.(data.platformFor?.(oldSrv), oldLinked);
            save('pending', cand); save('candidate', null); save('linked', id); save('srv', srv); rerender();
          };
        } else out.innerHTML = `<p>${esc(r.message || 'Hesap bulunamadı.')}</p>`;
      }catch(e){ out.innerHTML = '<p>Hesap aranamadı. Tekrar dene.</p>'; }
    };
    const unlink = $('#unlink');
    if(unlink) unlink.onclick = () => { data.unlinkAccount?.(); if(!NX.API){ save('linked', null); save('pending', null); save('candidate', null); } ui.toast('Bağlantı kaldırıldı; bu hesabın önbelleği silindi'); rerender(); };
    const calm = $('#calm');
    if(calm) calm.onchange = e => { save('calm', e.target.checked); document.body.classList.toggle('calm', e.target.checked); ui.toast('Ayar uygulandı'); };
  }
};
})();
