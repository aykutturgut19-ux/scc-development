# Üçüncü taraf kaynak ve lisanslar

Araçların tam Git kimlikleri `reports/sources.lock.json` içindedir. Kaynakların tamamı `sources/` altında yerel ve Git dışında tutulur.

| Kaynak | Lisans | Bu depoda korunan türev |
|---|---|---|
| https://github.com/msitarzewski/agency-agents | MIT | Altı SCC rol adaptörü; kaynak rol eşlemeleri roles/manifest.json içinde |
| https://github.com/Leonxlnx/taste-skill | MIT | Sabit kaynağa profil bağlantısı; yerel örnek özgün SCC test kodudur |
| https://github.com/pbakaus/impeccable | Apache-2.0 | Yerel dağıtım kopyası/motor Git dışında; setup ile kaynak sürümden türetilir |
| https://github.com/img2threejs/img2threejs | Apache-2.0 | Sabit conformance fixture'dan üretilen model Git dışında; spec/model hash'leri model.lock.json içinde |

Lisans ve upstream NOTICE metinleri varsa `LICENSES/` dizinine kopyalanmıştır. Araç başına LICENSE dosyası korunur. Kaynak lisansları, kaynakta anılan dış resim/font veya markaların bütün kullanım haklarını vermez; bu testte dış fotoğraf/font indirilmedi.

Tarayıcı altyapısı Playwright 1.65.1 (Apache-2.0), Three.js 0.187.0 (MIT), @types/three 0.187.0 (MIT), TypeScript 7.0.2 (Apache-2.0) ve esbuild 0.28.2 (MIT) kullanır. Tam npm bağımlılıkları ve integrity değerleri iki package-lock.json dosyasında tutulur. node_modules ve npm paket ikilileri Git dışında tutulur.

Chromium 159.0.8154.6, Playwright'ın 1255 revizyonlu HTTPS dağıtımıdır; ikililer ve içerdikleri lisans metinleri cache altında yerel saklanır, bu depoda yeniden dağıtılmaz. browser.lock.json yerel bütünlük bazını kaydeder; bağımsız yayıncı imzası doğrulaması değildir.

16 Ubuntu Noble kütüphane paketi, sistem keyring'iyle imzası doğrulanan Ubuntu indekslerinden alındı. Paket SHA-256 değerleri imzalı indekslerle karşılaştırıldı; URL/sürüm/özetler browser/system-libs.lock.json içindedir. Paketler yalnız cache/sysroot altına açıldı; maintainer betikleri veya sistem paket kurulumu çalıştırılmadı. Paketlerin copyright dosyaları bu yerel sysroot içinde kalır. Büyük paket/ikili dosyalar GitHub'a taşınmaz.
