(() => {
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const LABEL = {demo:'DEMO', live:'CANLI', cached:'ÖNBELLEK', unavailable:'VERİ YOK', error:'HATA', stale:'ESKİ ÖNBELLEK'};
NX.ui = {
  esc,
  badge: s => `<span class="badge">${LABEL[s]}</span>`,
  card: (title, body) => `<section class="card glass"><h2>${title}</h2>${body}</section>`,
  stat: (label, value) => `<div class="card glass stat"><span class="muted">${label}</span><b>${value}</b></div>`,
  select: (id, label, list, value) => `<label class="muted">${label} <select id="${id}">${list.map(o=>`<option ${o===value?'selected':''}>${o}</option>`).join('')}</select></label>`,
  chart: (values, label) => {
    const max = Math.max(...values), min = Math.min(...values);
    const pts = values.map((v,i)=>`${10+i*280/(values.length-1||1)},${75-(v-min)/(max-min||1)*60}`);
    return `<svg viewBox="0 0 300 90" role="img" aria-label="${label}"><polyline fill="none" stroke="var(--ice)" stroke-width="2" points="${pts.join(' ')}"/>${pts.map((p,i)=>`<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="4" fill="var(--lav)"><title>${values[i].toFixed(1)}</title></circle>`).join('')}</svg><div class="muted">${label}: ${values.map(v=>v.toFixed(1)).join(', ')} (eskiden yeniye)</div>`;
  },
  toast: text => { const t = document.getElementById('toast'); t.textContent = text; setTimeout(()=>t.textContent='', 2200); },
  modal: html => { const d = document.getElementById('modal'); d.innerHTML = html + '<form method="dialog"><button>Kapat</button></form>'; d.showModal(); }
};
})();
