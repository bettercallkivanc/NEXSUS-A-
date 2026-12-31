# Kurulum (Worker + Riot verisi)
1. developer.riotgames.com'dan anahtar al (geliştirme anahtarı 24 saatte biter; üretim anahtarı için Riot başvurusu gerekir).
2. `worker/wrangler.toml` içinde `ALLOWED_ORIGIN` değerini sitenin tam adresi yap (örn. `https://KULLANICI.github.io`).
3. `cd worker && npx wrangler login` (veya `CLOUDFLARE_API_TOKEN` ortam değişkeni) ve `npx wrangler secret put RIOT_API_KEY` ile anahtarı kendin gir. Anahtarı sohbete, dosyaya, commit'e veya loga yazma.
4. `cd worker && npx wrangler deploy`
5. Çıkan Worker adresini (`https://...workers.dev`) `js/config.js` içindeki `NX.API` değerine yaz.
6. GitHub Pages açıksa site adresini aç ve Ayarlar > Riot hesabı ekranından `GameName#TagLine` ile hesabı bağla.

## Worker uç noktaları
- `GET /player?riotId=GameName%23TagLine&platform=tr1`: account-v1 (europe), summoner-v4, league-v4 `entries/by-puuid`, champion-mastery-v4 `top`, match-v5 `ids` (count=10).
- `GET /match?platform=tr1&id=TR1_...`: match-v5 maç detayı (europe).
- `GET /timeline?platform=tr1&id=TR1_...`: match-v5 zaman çizelgesi (europe).
- Yönlendirme: TR/EUW/EUNE -> europe, NA/BR -> americas, KR/JP -> asia, OCE -> sea. Platform: tr1, euw1, eun1, na1, br1, kr, jp1, oc1.
- Riot yanıtları Worker önbelleğinde tutulur (hesap 1 saat, rank 15 dk, ustalık 1 saat, maç kimlikleri 5 dk, maç ve zaman çizelgesi 24 saat).
- Hata kodları: `not_found` (404), `auth` (401/403, anahtar geçersiz veya süresi dolmuş), `rate_limit` (429, `Retry-After` korunur), `origin` (izin verilmeyen site).
- İstemci aynı maçı ikinci kez indirmez; maç detayları hesap başına yerel kayıtta tutulur ve Ayarlar > Bağlantıyı kaldır hesabın önbelleğini siler.

## Hız sınırı ve önbellek önerisi
- Worker şu an IP başına dakikada 120 istek sınırı tutar (bellekte, örnek başına). Kalıcı sınır için Durable Objects veya KV sayaç kullan.
- Sunucu önbelleği Cloudflare Cache API ile açıktır; üretimde Riot anahtarının kotasına göre TTL ve istek sıklığını ayarla.
- Riot 429 dönerse `Retry-After` süresine uyulur; istemci 5 saniyeden uzun beklemelerde tekrar denemek yerine kullanıcıya bekleme süresini gösterir.

Not: Origin kontrolü ve IP sınırı kimlik doğrulama değildir.

# GitHub Pages
Pages ayarı bu repoda kapalıdır. Yayından önce GitHub'da Settings > Pages'te kaynak dalı `main`, klasörü kök `/` seç. Site adresi `https://KULLANICI.github.io/REPO/` biçiminde olur; `ALLOWED_ORIGIN` bu adresin origin kısmı olmalıdır. Firebase ve hosting ayarlarını izinsiz değiştirme.

# Companion (deneysel, arayüze henüz bağlı değil)
riotgames.pem dosyasını Riot'un Game Client API dokümanından indir, sonra:
`RIOT_CA=riotgames.pem ORIGIN=https://KULLANICI.github.io node companion/companion.js`

# Politika
Yayından önce Riot geliştirici politikasını yeniden oku:
- https://developer.riotgames.com/policies/general
- https://support-developer.riotgames.com/hc/en-us/articles/22698698001939-League-of-Legends
Zorunlu yasal uyarı metni `index.html` altbilgisinde yer alır.
