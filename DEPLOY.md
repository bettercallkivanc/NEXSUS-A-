# Kurulum
1. developer.riotgames.com'dan anahtar al (geliştirme anahtarı 24 saatte biter).
2. `worker/wrangler.toml` içinde `ALLOWED_ORIGIN` değerini kendi adresin yap.
3. `cd worker && npx wrangler secret put RIOT_API_KEY && npx wrangler deploy`
4. Worker adresini `js/config.js` içine yaz. Anahtarı hiçbir dosyaya, commit'e veya loga yazma.
Not: Origin kontrolü ve IP sınırı kimlik doğrulama değildir. Worker'ı yayınlamak PART 05 işidir.

# GitHub Pages
Pages ayarı şu an kapalıdır. Yayından önce Settings > Pages'te yayın dalını (onay sonrası `main`) ve klasörü (kök `/`) kontrol et. Firebase ve hosting ayarlarını izinsiz değiştirme.

# Companion (deneysel, arayüze henüz bağlı değil)
riotgames.pem dosyasını Riot'un Game Client API dokümanından indir, sonra:
`RIOT_CA=riotgames.pem ORIGIN=https://KULLANICI.github.io node companion/companion.js`

# Politika
Yayından önce Riot geliştirici politikasını yeniden oku:
- https://developer.riotgames.com/policies/general
- https://support-developer.riotgames.com/hc/en-us/articles/22698698001939-League-of-Legends
Zorunlu yasal uyarı metni `index.html` altbilgisinde yer alır.
