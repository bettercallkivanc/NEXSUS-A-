# Kurulum
1. developer.riotgames.com'dan anahtar al (geliştirme anahtarı 24 saatte biter).
2. worker/wrangler.toml içinde ALLOWED_ORIGIN'i kendi adresin yap.
3. cd worker && npx wrangler secret put RIOT_API_KEY && npx wrangler deploy
4. Worker adresini js/config.js'e yaz. Anahtarı hiçbir dosyaya yazma.
Not: Origin kontrolü ve IP sınırı kimlik doğrulama değildir.

# Companion (deneysel, arayüze henüz bağlı değil)
riotgames.pem dosyasını Riot'un Game Client API dokümanından indir, sonra:
RIOT_CA=riotgames.pem ORIGIN=https://KULLANICI.github.io node companion.js
