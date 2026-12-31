window.NX = window.NX || {};
(() => {
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LABEL = {demo:'ÖRNEK', live:'CANLI', cached:'ÖNBELLEK', stale:'ESKİ ÖNBELLEK', error:'HATA', unavailable:'VERİ YOK', empty:'BOŞ', loading:'YÜKLENİYOR'};
const fin = n => typeof n === 'number' && Number.isFinite(n);
const num = (n,d=0) => { const x = +n; return fin(x) ? x.toLocaleString('tr-TR',{minimumFractionDigits:d,maximumFractionDigits:d}) : '—'; };
const pct = (n,d=0) => { const x = +n; return fin(x) ? '%' + (x*100).toLocaleString('tr-TR',{minimumFractionDigits:d,maximumFractionDigits:d}) : '—'; };
NX.ui = {
  esc, num, pct, fin,
  LABEL,
  errorText: r => {
    const c = r?.code;
    if(c === 'not_found') return 'Riot hesabı bulunamadı. Riot ID ve sunucuyu kontrol et.';
    if(c === 'auth') return 'Riot API anahtarı geçersiz veya süresi dolmuş. Worker’daki RIOT_API_KEY değerini yenile.';
    if(c === 'rate_limit') return `Hız sınırına takıldın. ${r.retryAfter ? r.retryAfter + ' saniye' : 'Biraz'} sonra tekrar dene.`;
    if(c === 'origin') return 'Worker bu site adresine izin vermiyor (ALLOWED_ORIGIN).';
    if(c === 'input') return 'Girdi geçersiz. Riot ID biçimi GameName#TagLine olmalı.';
    return 'Bağlantı kurulamadı. İnterneti ve Worker adresini kontrol et.';
  },
  syncInfo: s => {
    if(!s) return '';
    const st = {ok:'tamam', partial:'kısmi', error:'hata'}[s.status] || s.status;
    const at = s.at ? new Date(s.at).toLocaleString('tr-TR') : 'bilinmiyor';
    const err = s.status !== 'ok' && s.code ? ' · ' + NX.ui.errorText({code:s.code, retryAfter:s.retryAfter}) : '';
    return `<p class="muted">Son güncelleme: ${esc(at)} · Senkron: ${esc(st)} · Yeni maç: ${num(s.added || 0)} · Toplam: ${num(s.total || 0)}${esc(err)}</p>`;
  },
  badge: s => `<span class="badge" data-status="${esc(s)}">${esc(LABEL[s] || s)}</span>`,
  delta: (diff, o={}) => {
    if(!fin(diff)) return `<span class="delta flat">${esc(o.none || 'Karşılaştırma yok')}</span>`;
    const eps = o.eps ?? 0.05;
    if(Math.abs(diff) < eps) return '<span class="delta flat">Değişim yok</span>';
    const up = diff > 0;
    const cls = o.inverse ? (up ? 'bad' : 'good') : (up ? 'good' : 'bad');
    const sign = up ? '▲' : '▼';
    const text = o.fmt ? o.fmt(Math.abs(diff)) : num(Math.abs(diff), o.d || 0);
    return `<span class="delta ${cls}">${sign} ${esc(text)}</span>`;
  },
  card: (title, body, cls='') => `<section class="card glass ${cls}"><h2>${title}</h2>${body}</section>`,
  stat: (label, value, delta='') => `<div class="card glass stat small"><span class="muted">${esc(label)}</span><b>${esc(value)}</b>${delta}</div>`,
  select: (id, label, list, value, aria) => `<label class="muted">${esc(label)} <select id="${esc(id)}" aria-label="${esc(aria || label)}">${list.map(o => `<option value="${esc(o)}" ${o === value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`,
  chart: (values, label) => {
    const v = (values || []).map(Number).filter(fin);
    const l = esc(label || 'Grafik');
    if(!v.length) return `<p class="muted">${l} için grafik verisi yok.</p>`;
    const max = Math.max(...v), min = Math.min(...v), span = (max - min) || 1, n = v.length;
    const x = i => n === 1 ? 150 : 10 + i * 280 / (n - 1);
    const y = val => 75 - (val - min) / span * 60;
    const pts = v.map((val, i) => `${x(i).toFixed(1)},${y(val).toFixed(1)}`);
    return `<svg viewBox="0 0 300 90" role="img" aria-label="${l} grafiği"><polyline fill="none" stroke="var(--ice)" stroke-width="2" points="${pts.join(' ')}"/>${pts.map((p, i) => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="4" fill="var(--lav)"><title>${num(v[i],1)}</title></circle>`).join('')}</svg><p class="muted">${l}: ${v.map(val => num(val,1)).join(', ')} (eskiden yeniye)</p>`;
  },
  loading: () => '<div class="skel" role="status" aria-label="Yükleniyor"></div><div class="skel"></div>',
  empty: msg => `<section class="card glass state"><p class="muted">${esc(msg)}</p></section>`,
  errorCard: msg => `<section class="card glass state error"><h2>Veri alınamadı</h2><p>${esc(msg)}</p><button type="button" data-act="retry">Tekrar dene</button></section>`,
  matchTable: list => {
    const l = Array.isArray(list) ? list : [];
    if(!l.length) return '<p class="muted">Bu filtrede maç yok. Filtreyi değiştir.</p>';
    return `<div class="scroll"><table class="table-cards"><thead><tr><th>Şampiyon</th><th>Sonuç</th><th>K/D/A</th><th>CS/dk</th><th>Süre</th><th>Rol</th><th>Tarih</th><th>Detay</th></tr></thead><tbody>${l.map(m => `<tr><td data-label="Şampiyon">${esc(m.champion)}</td><td data-label="Sonuç">${m.win ? 'Galibiyet' : 'Yenilgi'}</td><td data-label="K/D/A">${num(m.k)}/${num(m.d)}/${num(m.a)}</td><td data-label="CS/dk">${num((+m.cs || 0) / Math.max(1, +m.min || 1), 1)}</td><td data-label="Süre">${num(m.min)} dk</td><td data-label="Rol">${esc(m.role)}</td><td data-label="Tarih">${esc(m.date)}</td><td data-label="Detay"><a class="chip" href="#match-${esc(m.id)}">İncele</a></td></tr>`).join('')}</tbody></table></div>`;
  },
  toast: text => { const t = document.getElementById('toast'); if(!t) return; t.textContent = text; setTimeout(() => { t.textContent = ''; }, 2200); },
  modal: html => { const d = document.getElementById('modal'); d.innerHTML = html + '<form method="dialog"><button type="submit">Kapat</button></form>'; d.showModal(); }
};
})();
