// PART 08: ilerleme istatistikleri, hedefler, LP geçmişi, bildirimler ve dil.
window.NX = window.NX || {};
(() => {
const fin = n => typeof n === 'number' && Number.isFinite(n);
const avg = (l, f) => { const v = (l || []).map(f).filter(fin); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
const perMin = (m, v) => (+v || 0) / Math.max(1, +m.min || 1);
const kdaOf = m => ((+m.k || 0) + (+m.a || 0)) / ((+m.d || 0) || 1);
const read = (k, d) => { try{ return JSON.parse(localStorage.getItem('nx-' + k)) ?? d; }catch(e){ return d; } };
const write = (k, v) => { try{ localStorage.setItem('nx-' + k, JSON.stringify(v)); return true; }catch(e){ return false; } };
const del = k => { try{ localStorage.removeItem('nx-' + k); }catch(e){} };
const stat = l => ({
  count: l.length,
  win: avg(l, m => m.win ? 1 : 0),
  kda: avg(l, kdaOf), cs: avg(l, m => perMin(m, m.cs)),
  damage: avg(l, m => perMin(m, m.damage)), gold: avg(l, m => perMin(m, m.gold)),
  vision: avg(l, m => +m.vision || 0), deaths: avg(l, m => +m.d || 0),
  min: avg(l, m => +m.min || 0), totalGold: avg(l, m => +m.gold || 0)
});
const METRICS = [
  ['kda', 'KDA', kdaOf],
  ['cs', 'CS / dk', m => perMin(m, m.cs)],
  ['damage', 'Hasar / dk', m => perMin(m, m.damage)],
  ['gold', 'Altın / dk', m => perMin(m, m.gold)]
];
// Son 10 maç ile önceki 10 maçı karşılaştırır; grafik serisi eskiden yeniye son 20 maçtır.
function trends(list){
  const all = (list || []).filter(Boolean);
  const recentList = all.slice(0, 10), prevList = all.slice(10, 20);
  const recent = stat(recentList), prev = prevList.length ? stat(prevList) : null;
  const chrono = all.slice(0, 20).reverse();
  const out = {};
  for(const [key, label, fn] of METRICS){
    out[key] = {
      key, label,
      values: chrono.map(fn),
      recent: recent[key], prev: prev ? prev[key] : null,
      delta: prev && fin(recent[key]) && fin(prev[key]) ? recent[key] - prev[key] : null,
      hasPrev: prevList.length > 0
    };
  }
  return {recent, prev, metrics: out, chrono};
}
function roles(list){
  const map = new Map();
  for(const m of (list || [])){
    const r = m.role || 'Yok';
    if(!map.has(r)) map.set(r, []);
    map.get(r).push(m);
  }
  return [...map.entries()].map(([role, l]) => ({role, ...stat(l)})).sort((a, b) => b.count - a.count || String(a.role).localeCompare(String(b.role), 'tr'));
}
// Hedefler: zayıf alanlardan en fazla üçü sabitlenir.
const GOALS = {
  deaths: {id:'deaths', label:'Maç başına en fazla 4 ölüm', detail:'Az ölüm', value:l => avg(l, m => +m.d || 0), target:4, ok:v => fin(v) && v <= 4, pass:m => (+m.d || 0) <= 4},
  cs: {id:'cs', label:'Dakikada en az 7 CS', detail:'CS / dk', value:l => avg(l, m => perMin(m, m.cs)), target:7, ok:v => fin(v) && v >= 7, pass:m => perMin(m, m.cs) >= 7},
  vision: {id:'vision', label:'Maç başına en az 20 görüş skoru', detail:'Görüş skoru', value:l => avg(l, m => +m.vision || 0), target:20, ok:v => fin(v) && v >= 20, pass:m => (+m.vision || 0) >= 20},
  kda: {id:'kda', label:'KDA en az 2,0', detail:'KDA', value:l => avg(l, kdaOf), target:2, ok:v => fin(v) && v >= 2, pass:m => kdaOf(m) >= 2},
  damage: {id:'damage', label:'Dakikada en az 600 hasar', detail:'Hasar / dk', value:l => avg(l, m => perMin(m, m.damage)), target:600, ok:v => fin(v) && v >= 600, pass:m => perMin(m, m.damage) >= 600},
  gold: {id:'gold', label:'Dakikada en az 350 altın', detail:'Altın / dk', value:l => avg(l, m => perMin(m, m.gold)), target:350, ok:v => fin(v) && v >= 350, pass:m => perMin(m, m.gold) >= 350}
};
function goalCandidates(list){
  const l = (list || []).filter(Boolean);
  return Object.values(GOALS).map(g => {
    const value = g.value(l), weak = fin(value) && !g.ok(value);
    const gap = fin(value) ? Math.abs(value - g.target) / (g.target || 1) : 0;
    return {id:g.id, label:g.label, detail:g.detail, value, target:g.target, weak, gap};
  }).sort((a, b) => Number(b.weak) - Number(a.weak) || b.gap - a.gap);
}
const GOAL_KEY = 'goals';
function loadGoals(){ const g = read(GOAL_KEY, null); return g && Array.isArray(g.ids) ? g : null; }
function pinGoals(ids, list){
  const clean = [...new Set((ids || []).filter(id => GOALS[id]))].slice(0, 3);
  if(clean.length !== 3) return null;
  const g = {ids:clean, at:Date.now(), knownIds:(list || []).filter(Boolean).map(m => String(m.id))};
  write(GOAL_KEY, g);
  return g;
}
function resetGoals(){ del(GOAL_KEY); }
function trackGoals(g, list){
  if(!g || !Array.isArray(g.ids)) return [];
  const known = new Set((g.knownIds || []).map(String));
  return (list || []).filter(m => m && !known.has(String(m.id))).slice(0, 12).map(m => ({
    match:m,
    results:g.ids.map(id => { const def = GOALS[id]; return def ? {id, label:def.label, hit:!!def.pass(m)} : null; }).filter(Boolean)
  }));
}
function goalLabel(id){ return GOALS[id]?.label || id; }
function champStats(list, names){
  const wanted = (Array.isArray(names) ? names : [names]).filter(Boolean).map(String);
  const l = (list || []).filter(m => m && wanted.includes(String(m.champion)));
  return {...stat(l), enough:l.length >= 5};
}
function buildRows(list, itemIds){
  const l = (list || []).filter(Boolean);
  return (itemIds || []).map(id => {
    const withItem = l.filter(m => Array.isArray(m.items) && m.items.map(String).includes(String(id)));
    return {id:String(id), ...stat(withItem), enough:withItem.length >= 5};
  });
}
function lpSeries(history){
  return (Array.isArray(history) ? history : []).filter(x => x && fin(+x.lp)).map(x => ({...x, lp:+x.lp}));
}
// --- Bildirimler: yalnızca senkron tamamlandı, yeni yama, senkron bozuk ---
const NOTICE_KEY = 'notices', ALLOWED = ['sync_done', 'new_patch', 'sync_error'];
function listNotices(){ const n = read(NOTICE_KEY, []); return Array.isArray(n) ? n.filter(x => x && ALLOWED.includes(x.type)) : []; }
function notice(type, text){
  if(!ALLOWED.includes(type) || !text) return false;
  const list = listNotices();
  const last = list[list.length - 1];
  if(last && last.type === type && last.text === text && Date.now() - last.at < 300000) return false;
  list.push({id:String(Date.now()) + '-' + Math.random().toString(36).slice(2, 6), type, text:String(text).slice(0, 180), at:Date.now()});
  write(NOTICE_KEY, list.slice(-5));
  return true;
}
function dismissNotice(id){
  write(NOTICE_KEY, listNotices().filter(x => x.id !== id));
}
function renderNotices(){
  const el = document.getElementById('notices'); if(!el) return;
  const esc = NX.ui?.esc || (s => String(s ?? ''));
  const list = listNotices();
  el.innerHTML = list.map(n => `<div class="notice" role="status" data-type="${esc(n.type)}"><span>${esc(n.text)}</span><button type="button" data-dismiss="${esc(n.id)}" aria-label="Bildirimi kapat">Kapat</button></div>`).join('');
}
// --- Basit TR/EN çeviri: sık görünen arayüz metinleri ---
const EN = {
  'Panel':'Dashboard','Counter':'Counter','Build':'Build','Maçlar':'Matches','Daha fazla':'More','Ayarlar':'Settings','Profil':'Profile','Şampiyonlar':'Champions','Şampiyon':'Champion','Maç':'Match','Maç inceleme':'Match review',
  'Öncelikli gelişim hedefi':'Priority improvement goal','Henüz hedef yok':'No goal yet','Maçları incele':'Review matches','Son maçlar':'Recent matches','Öne çıkanlar':'Highlights',
  'Henüz maç yok. Maçlar geldikçe istatistikler ve hedef burada dolacak.':'No matches yet. Stats and goals will fill as matches arrive.','Henüz içgörü yok.':'No insights yet.','Ana rol':'Main role','Ana şampiyon':'Main champion','Maç':'Matches','Oyuncu':'Player','Derecesiz':'Unranked',
  'Gidişat':'Trend','Şampiyon karşılaştırması':'Champion comparison','Şampiyon':'Champion','Kazanma':'Win rate','Kazanma oranı':'Win rate','Maç sayısı':'Matches','Kişisel karnen':'Your record','Bu şampiyonda 5 maçtan az veri var; yorum güvenilir değil.':'Fewer than 5 matches on this champion; the sample is not reliable.','Henüz bu şampiyonda maçın yok.':'You have no matches on this champion yet.',
  'Trendler':'Trends','Son 10 maç / önceki 10 maç':'Last 10 matches / previous 10','Rol dağılımı':'Role breakdown','Rol':'Role','Hedef takibi':'Goal tracking','Hedefleri sabitle':'Pin goals','Hedefleri değiştir':'Change goals','Seçilen hedefler':'Selected goals','Tuttu':'Hit','Tutmadı':'Miss','Yeni maç yok':'No new matches','En az 3 hedef seç.':'Select 3 goals.','Hedef seçmek için en az 5 maç gerekli.':'Need at least 5 matches to choose goals.',
  'LP geçmişi':'LP history','Henüz LP kaydı yok. Riot hesabını bağla ve yenile.':'No LP record yet. Link your Riot account and refresh.','İlk kayıt':'First record','Son kayıt':'Last record','Altın farkı':'Gold difference','Dakika dakika Mavi - Kırmızı altın farkı':'Minute-by-minute Blue - Red gold difference',
  'AI özeti':'AI summary','AI özeti oluştur':'Create AI summary','Kural özeti oluştur':'Create rule summary','Sunucudaki AI sağlayıcısı henüz ayarlanmadı.':'The server AI provider is not configured yet.','AI özeti yalnızca bitmiş maçlar için üretilir.':'AI summary is only generated for finished matches.',
  'AI Coach':'AI Coach','Koç sohbeti':'Coach chat','Mesajını yaz':'Write your message','Gönder':'Send','Sohbeti sil':'Delete chat','Sohbet geçmişi bu cihazda saklanır. Sil düğmesi bu geçmişi kaldırır.':'Chat history is stored on this device. Delete removes it.',
  'Build Lab':'Build Lab','Gerçek item ve altın istatistiklerin':'Your real item and gold stats','Item':'Item','Ort. altın':'Avg gold','Ort. süre':'Avg duration','Seçimin':'Your picks','Kaydet':'Save','Temizle':'Clear','Eşleşme istatistiği':'Matchup stats','Ne düşünmelisin':'What to consider',
  'Görünüm':'Appearance','Dil':'Language','Tema':'Theme','Koyu':'Dark','Açık':'Light','Veri kaynakları':'Data sources','Gizlilik ve kayıtlar':'Privacy and records','Kayıtlarımı sil':'Delete my records','Hata kayıtları':'Error logs','Animasyonları azalt':'Reduce animations',
  'Riot hesabı':'Riot account','Bağlı değil':'Not linked','Hesabı ara':'Find account','Bağlantıyı kaldır':'Unlink','Yenile':'Refresh','Sunucu':'Server','Son güncelleme':'Last update','Yeni maç':'New matches','Toplam':'Total','Senkron':'Sync',
  'Veri alınamadı':'Could not load data','Tekrar dene':'Try again','Yükleniyor':'Loading','İçerik yok.':'No content.','Bu filtrede maç yok. Filtreyi değiştir.':'No matches in this filter. Change the filter.','Detay':'Detail','İncele':'View','Sonuç':'Result','Galibiyet':'Win','Yenilgi':'Loss','Tarih':'Date','Süre':'Duration','Şampiyon':'Champion','Rol':'Role',
  'Kapat':'Close','Sil':'Delete','Vazgeç':'Cancel','Evet':'Yes','Hayır':'No','Kayıt yok.':'No records.','Kaynak':'Source','patch':'patch','alınma':'fetched','Eski önbellek gösteriliyor.':'Showing stale cache.','Bu ekran örnek veri gösteriyor.':'This screen shows sample data.','Riot hesabı bağlı değil. Gördüğün profil örnektir.':'Riot account is not linked. This profile is sample data.','Maç verisi önbellekten geliyor; güncel olmayabilir.':'Match data comes from cache and may be out of date.',
  'ÖRNEK':'SAMPLE','CANLI':'LIVE','ÖNBELLEK':'CACHED','ESKİ ÖNBELLEK':'STALE CACHE','VERİ YOK':'NO DATA','YÜKLENİYOR':'LOADING','Ölüm sayısını azalt':'Reduce deaths','CS/dk hedefini yükselt':'Raise CS/min','Görüş skorunu artır':'Improve vision score','KDA değerini yükselt':'Raise KDA','İstikrarı koru':'Keep consistency','Bu hedefler genel ilkelerdir.':'These goals are general principles.','Sunucu AI sağlayıcısı ayarlı değilse açık kural özeti gösterilir.':'If no server AI provider is configured, an open rule summary is shown.'
};
function lang(){ return read('lang', 'tr') === 'en' ? 'en' : 'tr'; }
let translateRe = null, translateMap = null;
function trText(s){
  if(!translateRe){
    const keys = Object.keys(EN).sort((a, b) => b.length - a.length);
    translateMap = EN;
    translateRe = new RegExp(keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
  }
  return String(s ?? '').replace(translateRe, m => translateMap[m] ?? m);
}
// Yalnızca metin düğümlerini ve görünen ipucu niteliklerini çevirir; form değerleri (value) değişmez.
function translate(html){
  if(lang() !== 'en') return html;
  return String(html ?? '').replace(/(<[^>]*>)|([^<]+)/g, (seg, tag, text) => {
    if(text) return trText(text);
    return tag.replace(/\b(placeholder|aria-label|title)="([^"]*)"/g, (m, a, v) => `${a}="${trText(v).replace(/"/g, '&quot;')}"`);
  });
}
function applyLang(){ const l = lang(); try{ document.documentElement.lang = l; }catch(e){} }
function applyTheme(){ const t = read('theme', 'dark') === 'light' ? 'light' : 'dark'; try{ document.documentElement.dataset.theme = t; document.documentElement.style.colorScheme = t; }catch(e){} }
NX.stats = {trends, roles, stat, goalCandidates, loadGoals, pinGoals, resetGoals, trackGoals, goalLabel, champStats, buildRows, lpSeries, GOALS};
NX.notice = notice; NX.listNotices = listNotices; NX.dismissNotice = dismissNotice; NX.renderNotices = renderNotices;
NX.lang = lang; NX.translate = translate; NX.applyLang = applyLang; NX.applyTheme = applyTheme;
})();
