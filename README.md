# NEXUS AI

League of Legends oyuncuları için maç inceleme ve gelişim aracı. Koçluk maç öncesi ve maç sonrasıdır; canlı oyun sırasında anlık yönlendirme, rakip yetenek veya ulti süresi takibi yapmaz.

Yayın adresi: https://bettercallkivanc.github.io/NEXSUS-A-/

## Yapı
- `index.html`: uygulama kabuğu (script sırası: config, core, stats, data, ui, riot, engine, features, screens), manifest ve PWA bağlantıları
- `manifest.webmanifest`, `sw.js`, `icons/`: PWA kurulumu, çevrimdışı kabuk ve sürüm güncelleme bildirimi
- `css/tokens.css`, `css/app.css`: tasarım sistemi, koyu/açık tema, mobil alt menü ve PC yerleşimi
- `js/config.js`: Worker adresi (`NX.API`; boşsa örnek veri)
- `js/core.js`: TTL önbellek, yeniden deneme, JSON gönderimi, `nx-` kayıtlarını silme
- `js/stats.js`: trendler, rol dağılımı, hedef takibi, şampiyon karnesi, item/altın istatistikleri, LP serisi, bildirimler, TR/EN çeviri
- `js/data.js`: veri sağlayıcıları (örnek veri + Data Dragon + yeni yama bildirimi)
- `js/ui.js`: ortak bileşenler, kaçış (escape), durum kartları, tablo, çizgi grafik
- `js/riot.js`: Worker bağlantısı, hesap bağlama, yalnızca yeni maç senkronizasyonu, son 100 maçı saklama, LP geçmişi, AI özeti/koç isteği, hata mesajları
- `js/engine.js`: analiz kuralları, zaman çizelgesi, dakika dakika altın farkı, kural özeti
- `js/features.js`: Şampiyonlar (kişisel karne), AI Coach sohbeti ve geçmişi, Match Review filtreleri, Ayarlar, Daha fazla
- `js/screens.js`: Panel, Counter Lab, Build Lab (gerçek item/altın yan yana), maç detayı, profil, yönlendirme, alt menü, üst hesap çubuğu
- `worker/index.js`, `worker/wrangler.toml`, `worker/package.json`: Cloudflare Worker (`/player`, `/match`, `/timeline`, `POST /ai`, Cache API, günlük AI sınırı, `Retry-After`)
- `companion/companion.js`: deneysel yerel yardımcı (arayüze bağlı değil)
- `test.js`, `test-riot.mjs`, `test-sync.js`: testler

## Çalıştırma
`python3 -m http.server` ve http://localhost:8000

## Testler
- `node test.js`
- `node test-riot.mjs` (sahte Riot/AI yanıtıyla Worker testi; gerçek Riot veya AI bağlantısı test edilmez)
- `node test-sync.js` (sahte Worker yanıtıyla istemci senkronu: yalnızca yeni maç, eski maçları koruma, 100 sınırı, LP geçmişi)

## GitHub Pages ve PWA
Pages açıktır ve `main` dalının kökünden yayın yapar. Yeni sürüm için `main` dalına push yeterlidir; ayrıntı `DEPLOY.md` içinde. Uygulama alt klasörde (`/NEXSUS-A-/`) göreli yollarla çalışır. Yeni sürümde `sw.js` `VERSION` değerini artır; sayfa “Yeni sürüm hazır. Yenile” bildirimi gösterir. Çevrimdışıyken kabuk önbellekten, son veri yerel kayıttan “eski önbellek” etiketiyle gelir.

## PART 06: AI, Build Lab, bildirim, dil/tema
- Maç detayındaki AI özeti Worker üzerinden sunucuda üretilir; sağlayıcı `AI_PROVIDER` ile değiştirilebilir (`openai` veya `gemini`). Anahtar yalnızca Worker secret'ıdır, repoya/tarayıcıya girmez.
- AI özeti yalnızca bitmiş maçlar içindir. Sağlayıcı anahtarı yoksa açıkça “Kural özeti (AI değil)” gösterilir. Şampiyon ve item adları gönderilmeden önce Data Dragon listesiyle doğrulanır.
- Günlük AI sınırı varsayılan 10 istek / IP / gün (`AI_DAILY_LIMIT`). Sınır bellek içi sayılır; üretimde kalıcı sayaç önerilir. Ücret sağlayıcı fiyatına bağlıdır.
- Koç sohbeti bu cihazda saklanır; “Sohbeti sil” geçmişi kaldırır. Sunucu AI sağlayıcısı yoksa kural motoru yanıtlar.
- Build Lab, seçilen şampiyonun kendi maçlarındaki item ve altın istatistiklerini (maç sayısı, kazanma, ortalama altın, ortalama süre) yan yana gösterir. 5 maçtan az örneklemde uyarır; rakip/dış istatistik göstermez.
- Bildirimler yalnızca senkron tamamlandı, yeni yama ve senkron bozuk için çıkar; kapatılabilir.
- Ayarlar’da TR/EN ve koyu/açık tema vardır. Arayüz çevirisi metin düğümlerini kapsar; bazı dinamik içerik ve hata tostları Türkçe kalabilir.

## PART 07: mobil/PC ve kararlar
- Mobilde alt menü: Panel, Counter, Build, Maçlar, Daha fazla. PC’de sol menü, üstte hesap ve son güncelleme, iki/üç sütunlu kartlar.
- Kararlar maç sayısıyla birlikte gösterilir; şampiyon başına 5 maçtan az veri varsa “yetersiz / 5 altı” uyarısı vardır.
- 360 px ve 1440 px genişlikte yatay taşma yoktur.

## PART 08: yama özellikleri
- **Trendler:** Panelde KDA, CS/dk, hasar/dk ve altın/dk çizgi grafikleri; son 10 maç önceki 10 maçla karşılaştırılır ve fark gösterilir.
- **Rol:** Role göre maç sayısı ve kazanma oranı tablosu.
- **LP geçmişi:** Her yenilemede rank ve LP tarihle cihazda saklanır; grafik ilk gerçek kayıttan başlar, geçmiş uydurulmaz. Örnek veride LP kaydı oluşmaz.
- **Hedef takibi:** Zayıf alanlardan 3 hedef seçilip sabitlenir; sonraki yeni maçlarda tuttu / tutmadı işaretlenir.
- **Maç grafiği:** Zaman çizelgesindeki `participantFrames[].totalGold` alanından dakika dakika Mavi - Kırmızı altın farkı çizilir.
- **Şampiyon karnesi:** Şampiyon sayfasında maç sayısı, kazanma oranı, KDA ve CS/dk; 5 maçtan azsa uyarı.
- **Senkron:** Yalnızca yeni maçlar indirilir; eski maçlar cihazda kalır, en çok 100 maç tutulur.
- **Güncelleme:** Yeni service worker sürümü gelince “Yeni sürüm hazır. Yenile” bildirimi çıkar.

## Riot API ve politika
- API anahtarı frontend'e konmaz; yalnızca Worker'da `RIOT_API_KEY` olarak tutulur.
- Ekranda Riot'un istediği yasal uyarı metni `index.html` altbilgisinde görünür.
- Win rate, pick rate veya “en iyi build” yalnızca doğrulanmış ve kullanımı izinli bir kaynak bağlanınca gösterilir. Şu an böyle bir dış kaynak bağlı değildir; Build Lab yalnızca kullanıcının kendi maçlarını özetler.
- Oyun sırasında anlık koçluk ve rakip yetenek/ulti süresi takibi yoktur. Riot politikası yayından önce yeniden okunmalıdır:
  - General Policies (son güncelleme 29 Mayıs 2025): https://developer.riotgames.com/policies/general
  - League of Legends Developer API Policy (son güncelleme 26 Kasım 2026): https://support-developer.riotgames.com/hc/en-us/articles/22698698001939-League-of-Legends
- Genel politika: ürünler oyun istemcisinde olmayan ve rekabet üstünlüğü veren bilgiyi (örneğin rakip ulti süresi takibini) kullanamaz; oyuncu kararlarını dikte eden uygulamalar onaylanmaz.

## Riot verisi ve senkron (PART 05)
- Hesap Ayarlar ekranından `GameName#TagLine` ve sunucu ile aranır, kullanıcı önizlemeyi onaylar. Riot ID araması hesap sahipliğini doğrulamaz; sahiplik için Riot Sign On gerekir.
- İlk senkron son 10 maçı çeker. Sonraki senkronlarda yalnızca yeni maç kimlikleri indirilir; aynı maç ikinci kez indirilmez. Eski maçlar silinmez, en çok 100 maç tutulur.
- Panel, Profil ve Ayarlar son güncelleme zamanını, senkron durumunu, eklenen ve toplam maç sayısını gösterir.
- Maç detayında zaman çizelgesi `match-v5 .../timeline` uç noktasından alınır; ölüm, kule ve objective olayları sıralanır. Objective katılımı, erken ölümler ve dakika başına değerlerin hangi veri alanından hesaplandığı ekranda yazılır.
- Ayrı hata mesajları: hesap bulunamadı (404), anahtar geçersiz/süresi dolmuş (401/403), hız sınırı (429 + `Retry-After`).
- Bağlantıyı kaldırma ve hesap değiştirme o hesaba ait yerel önbelleği, LP geçmişini ve maçları siler.
- Worker yayını ve gerçek hesapla test için `DEPLOY.md` adımlarını izle. `js/config.js` içindeki `NX.API` boşken uygulama örnek veriyle çalışır.

## Durumlar
Her ekran yükleniyor, boş, hata (tekrar dene düğmesi), örnek veri ve eski önbellek durumunu gösterir.
