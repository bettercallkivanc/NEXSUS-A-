# NEXUS AI

## Yapı
- index.html: uygulama kabuğu
- css/tokens.css, css/app.css: tasarım sistemi ve yerleşim
- js/data.js: veri sağlayıcıları (demo + Data Dragon)
- js/ui.js: ortak bileşenler
- js/screens.js: ekranlar ve yönlendirme

## Çalıştırma
`python3 -m http.server` ve http://localhost:8000

## GitHub Pages
Dosyaları ayrı bir dala koy, önce orada dene. Settings > Pages'te yayın dalını ve klasörü kontrol et.
Mevcut Firebase dosyalarının üzerine yazma.

## Riot API
js/data.js içindeki fonksiyonların aynı imzasıyla kendi sunucunu (proxy) çağır. API anahtarı frontend'e konmaz.

## PART 02
- js/core.js: önbellek, TTL, yeniden deneme
- js/engine.js: analiz kuralları
- js/features.js: yeni ekranlar
- Riot hesabı ve maç verisi hâlâ örnek; gerçek bağlantı için sunucu gerekir.
- Test: node test.js
