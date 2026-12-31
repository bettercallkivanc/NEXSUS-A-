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
    if(c === 'not_finished') return 'AI özeti yalnızca bitmiş maçlar için üretilir.';
    if(c === 'dd') return 'Şampiyon adı Data Dragon listesinde doğrulanamadı.';
    if(c === 'ai_unconfigured') return 'Sunucudaki AI sağlayıcısı henüz ayarlanmadı.';
    if(c === 'ai_limit') return `Günlük AI sınırına ulaştın. ${r.retryAfter ? r.retryAfter + ' saniye' : 'Yarın'} sonra tekrar dene.`;
    if(c === 'ai') return 'AI sağlayıcısı yanıt vermedi. Biraz sonra tekrar dene.';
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
  chart: (values, label, o={}) => {
    const v = (values || []).map(Number).filter(fin);
    const l = esc(label || 'Grafik');
    if(!v.length) return `<p class="muted">${l} için grafik verisi yok.</p>`;
    let max = Math.max(...v), min = Math.min(...v);
    if(o.zero){ max = Math.max(max, 0); min = Math.min(min, 0); }
    const span = (max - min) || 1, n = v.length, pad = 6;
    const x = i => n === 1 ? 150 : pad + i * 280 / (n - 1);
    const y = val => 78 - (val - min) / span * 66;
    const pts = v.map((val, i) => `${x(i).toFixed(1)},${y(val).toFixed(1)}`);
    const zero = o.zero && min < 0 && max > 0 ? `<line x1="0" x2="300" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="var(--line-strong)" stroke-dasharray="3 3"/>` : '';
    const dots = pts.map((p, i) => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="${n > 30 ? 2 : 3.5}" fill="var(--lav)"><title>${esc(o.tip ? o.tip(v[i], i) : num(v[i], o.d ?? 1))}</title></circle>`).join('');
    const first = num(v[0], o.d ?? 1), last = num(v[n - 1], o.d ?? 1);
    const range = n === 1 ? first : `${first} → ${last}`;
    return `<div class="chartbox"><svg viewBox="0 0 300 90" role="img" aria-label="${l} grafiği">${zero}<polyline fill="none" stroke="var(--ice)" stroke-width="2" vector-effect="non-scaling-stroke" points="${pts.join(' ')}"/>${dots}</svg><p class="muted chartnote">${l}: ${esc(range)} <span>(${n} ${esc(o.unit || 'maç')}, eskiden yeniye)</span></p></div>`;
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
