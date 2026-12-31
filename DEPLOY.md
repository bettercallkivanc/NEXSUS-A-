# Kurulum (Worker + Riot verisi + AI)

## 1. Worker (Riot + AI)
1. developer.riotgames.com'dan anahtar al (geliştirme anahtarı 24 saatte biter; üretim anahtarı için Riot başvurusu gerekir).
2. `worker/wrangler.toml` içindeki `ALLOWED_ORIGIN` değeri `https://bettercallkivanc.github.io` olmalı. GitHub Pages alt yolu origin'e yazılmaz.
3. Cloudflare girişi: `cd worker && npx wrangler login` (veya `CLOUDFLARE_API_TOKEN` ortam değişkeni).
4. Riot anahtarını kendin gir: `cd worker && npx wrangler secret put RIOT_API_KEY`. Anahtarı sohbete, dosyaya, commit'e veya loga yazma.
5. AI sağlayıcısı (isteğe bağlı; anahtar yoksa AI özeti yerine açık kural özeti gösterilir):
   - OpenAI uyumlu: `npx wrangler secret put AI_API_KEY`; `AI_PROVIDER=openai` (varsayılan), `AI_MODEL=gpt-4o-mini` (varsayılan), `AI_API_URL` gerekirse özel uç nokta.
   - Gemini: `AI_PROVIDER=gemini`, `AI_MODEL=gemini-2.0-flash`.
   - Günlük sınır: `AI_DAILY_LIMIT` (varsayılan 10 istek / IP / gün). Sınır bellek içi sayılır; Worker yeniden başlarsa sıfırlanır. Kalıcı sınır için KV veya Durable Objects kullan.
   - Çıktı sınırı: `AI_MAX_TOKENS` (varsayılan 250, en çok 600). Ücret sağlayıcının fiyatına bağlıdır; anahtarı açmadan önce güncel fiyatı kontrol et.
6. Yayınla: `cd worker && npx wrangler deploy`
7. Çıkan Worker adresini (`https://...workers.dev`) `js/config.js` içindeki `NX.API` değerine yaz ve siteyi yayınla.

### Worker değişince yeniden yayın adımları
1. `cd worker`
2. `npx wrangler deploy` (secret'ları tekrar yazmana gerek yok; `RIOT_API_KEY` ve varsa `AI_API_KEY` korunur).
3. Yalnızca yeni bir AI/anahtar değiştiyse: `npx wrangler secret put AI_API_KEY` veya `npx wrangler secret put RIOT_API_KEY`.
4. Worker adresi değişmediyse `js/config.js` aynı kalır. Değiştiyse `NX.API` değerini güncelle.
5. `ALLOWED_ORIGIN` yanlışsa Worker 403 `origin` döner; site adresi değişmediği sürece değiştirme.

## Worker uç noktaları
- `GET /player?riotId=GameName%23TagLine&platform=tr1`: account-v1 (europe), summoner-v4, league-v4 `entries/by-puuid`, champion-mastery-v4 `top`, match-v5 `ids` (count=10).
- `GET /match?platform=tr1&id=TR1_...`: match-v5 maç detayı (europe).
- `GET /timeline?platform=tr1&id=TR1_...`: match-v5 zaman çizelgesi (europe).
- `POST /ai`: `{kind:'summary', match:{...}}` (yalnızca bitmiş maç: `gameDuration > 0`) veya `{kind:'chat', question, context}`. Sağlayıcı anahtarı yoksa 503 `ai_unconfigured`; günlük sınırda 429 `ai_limit` + `Retry-After`; anahtar yanıtta dönmez.
- Yönlendirme: TR/EUW/EUNE -> europe, NA/BR -> americas, KR/JP -> asia, OCE -> sea. Platform: tr1, euw1, eun1, na1, br1, kr, jp1, oc1.
- Riot yanıtları Worker önbelleğinde tutulur (hesap 1 saat, rank 15 dk, ustalık 1 saat, maç kimlikleri 5 dk, maç ve zaman çizelgesi 24 saat).
- Hata kodları: `not_found` (404), `auth` (401/403, anahtar geçersiz veya süresi dolmuş), `rate_limit` (429, `Retry-After` korunur), `origin` (izin verilmeyen site), `ai_unconfigured` (503), `ai_limit` (429), `not_finished` (400).

## Hız sınırı ve önbellek önerisi
- Worker IP başına dakikada 120 istek sınırı tutar (bellekte, örnek başına). Kalıcı sınır için Durable Objects veya KV sayaç kullan.
- Sunucu önbelleği Cloudflare Cache API ile açıktır; üretimde Riot anahtarının kotasına göre TTL ve istek sıklığını ayarla.
- Riot 429 dönerse `Retry-After` süresine uyulur; istemci 5 saniyeden uzun beklemelerde tekrar denemek yerine kullanıcıya bekleme süresini gösterir.
- AI günlük sınırı bellek içidir; çok örnekli üretimde kalıcı sayaç önerilir.

Not: Origin kontrolü ve IP sınırı kimlik doğrulama değildir.

# GitHub Pages
Repo `bettercallkivanc/NEXSUS-A-` adresine yönlenir. Pages zaten açıktır ve `main` dalının kökünden (`/`) yayın yapar. Site adresi:
`https://bettercallkivanc.github.io/NEXSUS-A-/`

Yeni sürümü yayınlamak için değişiklikleri `main` dalına al ve push et. GitHub Pages her `main` push'unda yeniden yayınlar. `ALLOWED_ORIGIN` sadece origin kısmıdır: `https://bettercallkivanc.github.io`.

## PWA ve sürüm güncellemesi
- `manifest.webmanifest`, `sw.js` ve `icons/` dosyaları GitHub Pages alt klasöründe göreli yollarla çalışır.
- Service worker uygulama kabuğunu önbelleğe alır; veri isteklerine (Worker, Data Dragon, fontlar) karışmaz. Çevrimdışıyken son yerel veri “eski önbellek” etiketiyle gösterilir.
- Yeni sürüm yayınlarken `sw.js` içindeki `VERSION` değerini artır (örn. `nexus-shell-v4`). Statik dosyaların önbelleğini kırmak için `index.html` ve `sw.js` içindeki `?v=2` sorgusunu da artırabilirsin. Sayfa açılınca “Yeni sürüm hazır. Yenile” bildirimi çıkar; Kapat seçilebilir.
- Bu değişiklikten sonra eski önbelleği temizlemek için kullanıcı bir kez “Yenile”ye basmalıdır.

# Companion (deneysel, arayüze henüz bağlı değil)
riotgames.pem dosyasını Riot'un Game Client API dokümanından indir, sonra:
`RIOT_CA=riotgames.pem ORIGIN=https://bettercallkivanc.github.io node companion/companion.js`

# Politika
Yayından önce Riot geliştirici politikanı yeniden oku:
- https://developer.riotgames.com/policies/general
- https://support-developer.riotgames.com/hc/en-us/articles/22698698001939-League-of-Legends
Zorunlu yasal uyarı metni `index.html` altbilgisinde yer alır. Oyun içi canlı yönlendirme, rakip ulti/yetenek süresi takibi yoktur.
