# NEXUS AI

League of Legends oyuncuları için maç inceleme ve gelişim aracı. Koçluk maç öncesi ve maç sonrasıdır; canlı oyun sırasında anlık yönlendirme yapmaz.

## Yapı
- `index.html`: uygulama kabuğu (script sırası: config, core, data, ui, riot, engine, features, screens)
- `css/tokens.css`, `css/app.css`: tasarım sistemi ve yerleşim
- `js/config.js`: Worker adresi (`NX.API`; boşsa örnek veri)
- `js/core.js`: TTL önbellek, yeniden deneme, `nx-` kayıtlarını silme
- `js/data.js`: veri sağlayıcıları (örnek veri + Data Dragon)
- `js/ui.js`: ortak bileşenler, kaçış (escape), durum kartları, tablo
- `js/riot.js`: Worker bağlantısı, hesap bağlama, yalnızca yeni maç senkronizasyonu, hata mesajları, hesap önbelleği temizleme
- `js/engine.js`: analiz kuralları, istatistik karşılaştırması, öncelikli hedef
- `js/features.js`: Şampiyonlar, AI Coach, Match Review filtreleri, Ayarlar, Daha fazla
- `js/screens.js`: Panel, Counter Lab, Build Lab, maç detayı, profil, yönlendirme, alt menü
- `worker/index.js`, `worker/wrangler.toml`, `worker/package.json`: Cloudflare Worker (`/player`, `/match`, `/timeline`, Cache API, `Retry-After`)
- `companion/companion.js`: deneysel yerel yardımcı (arayüze bağlı değil)
- `test.js`, `test-riot.mjs`: testler

## Çalıştırma
`python3 -m http.server` ve http://localhost:8000

## Testler
- `node test.js`
- `node test-riot.mjs` (sahte Riot yanıtıyla Worker testi; gerçek Riot bağlantısı test edilmez)

## GitHub Pages
Pages ayarı bu repoda kapalıdır. Yayın açmadan önce Settings > Pages'te dalı ve klasörü (kök `/`) seç. Firebase ayarlarına dokunma.

## Riot API ve politika
- API anahtarı frontend'e konmaz; yalnızca Worker'da `RIOT_API_KEY` olarak tutulur.
- Ekranda Riot'un istediği yasal uyarı metni `index.html` altbilgisinde görünür.
- Win rate, pick rate veya “en iyi build” yalnızca doğrulanmış ve kullanımı izinli bir kaynak bağlanınca gösterilir. Şu an böyle bir kaynak bağlı değildir.
- Oyun sırasında anlık koçluk ve rakip yetenek/ulti süresi takibi yoktur. Riot politikası yayından önce yeniden okunmalıdır:
  - General Policies (son güncelleme 29 Mayıs 2025): https://developer.riotgames.com/policies/general
  - League of Legends Developer API Policy (son güncelleme 26 Kasım 2026): https://support-developer.riotgames.com/hc/en-us/articles/22698698001939-League-of-Legends
- Genel politika: ürünler oyun istemcisinde olmayan ve rekabet üstünlüğü veren bilgiyi (örneğin rakip ulti süresi takibini) kullanamaz; oyuncu kararlarını dikte eden uygulamalar onaylanmaz.

## Riot verisi ve senkron (PART 05)
- Hesap Ayarlar ekranından `GameName#TagLine` ve sunucu ile aranır, kullanıcı önizlemeyi onaylar. Riot ID araması hesap sahipliğini doğrulamaz; sahiplik için Riot Sign On gerekir.
- İlk senkron son 10 maçı çeker. Sonraki senkronlarda yalnızca yeni maç kimlikleri indirilir; aynı maç ikinci kez indirilmez.
- Panel, Profil ve Ayarlar son güncelleme zamanını, senkron durumunu, eklenen ve toplam maç sayısını gösterir.
- Maç detayında zaman çizelgesi `match-v5 .../timeline` uç noktasından alınır; ölüm, kule ve objective olayları sıralanır. Objective katılımı, erken ölümler ve dakika başına değerlerin hangi veri alanından hesaplandığı ekranda yazılır.
- Ayrı hata mesajları: hesap bulunamadı (404), anahtar geçersiz/süresi dolmuş (401/403), hız sınırı (429 + `Retry-After`).
- Bağlantıyı kaldırma ve hesap değiştirme o hesaba ait yerel önbelleği siler.
- Worker yayını ve gerçek hesapla test için `DEPLOY.md` adımlarını izle. `js/config.js` içindeki `NX.API` boşken uygulama örnek veriyle çalışır.

## Durumlar
Her ekran yükleniyor, boş, hata (tekrar dene düğmesi), örnek veri ve eski önbellek durumunu gösterir.
