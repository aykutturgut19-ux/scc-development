# Phase 3 — ürün geliştirme ve karar bütünleştirme

## Güncel sonuç

Kurulum aşaması kapandı. Mevcut sabit sürümler ve güvenlik kapıları korunarak ürün geliştirmeye geçildi. `scc-master-dashboard-integration` için yerel bir entegrasyon adayı uygulandı ve sentetik verilerle test edildi. Uzak proje değiştirilmedi; eksiksiz kaynak/erişim kapıları açık.

Son doğrulanmış GitHub geliştirme commit'i: `43c9c6eb1e5b6f1591cfa7f64b53535172062e7b`; yerel HEAD ile origin/main eşleşti. Bu Phase 3 çalışması henüz commit/push veya deployment olarak sunulmaz.

## Kaynak kararlar ve merkezi hafıza

Merkezi giriş noktası [DEVELOPMENT_MEMORY.md](../../../DEVELOPMENT_MEMORY.md). Kaynaklar:

- [Notion geliştirme hafızası](https://app.notion.com/p/41a22dadc33a81cf83f7cad29d046781): V5/harita/CRM koruması, 74/7 harita-kart regresyonları, olay kimliği, auth ve yayın kapıları.
- [İkincil Dashboard](https://app.notion.com/p/41a22dadc33a8147be41ff650aaa75e1): mevcut V5 embed korunur; ziyaret/numune/deneme/KPI, ardından kapasite ve pazar analizleri önceliği.
- [Karar eşlemesi](decisions.json): yalnız karar özeti ve kaynak referansları; müşteri kayıtları veya gerçek CRM olayları içermez.

İlk bütünleştirme tek yönlü ve salt okunurdur: ilgili Notion kararını oku → kalıcı karar kimliği/tarih/kaynak URL/kapsam ile eşle → Git hafızasında karar ve test kanıtını kaydet. Notion'a otomatik yazma veya çift yönlü sync yapılmaz. Güncelleme tarihi tek başına üstünlük sağlamaz; açık supersedes veya kullanıcı kararı gerekir. Çelişki iki kaynakla kaydedilir ve yalnız ilgili entegrasyon/yayın durur. Her geliştirmeden önce merkezi hafıza ve ilgili karar ID'leri okunur; sonrasında dosya hashleri, test sonucu, sınır ve geri alma kaydedilir.

## Öncelik ve doğrulanabilir işler

| Sıra | Dilim | Durum / çıkış kapısı |
|---|---|---|
| P0 | Tam kaynak, auth ve geri dönüş noktası | Metadata erişilir; HTML/KPI kaynak yanıtı kesilmiş. Tam checkout ve yetkili preview bağlantısı gerekli. |
| P1 | Ortak tesis/olay sözleşmesi ve KPI | Yerel uygulanmış: kesin factoryId, kind:id, tekrar/çatışma tanısı, yapılandırılmış durum, bilinmeyen kapasite null, sonuçlanan deneme paydası. Gerçek CRM mutabakatı açık. |
| P1 | Harita → Dashboard kartı | Sentetik 74/7 seçim ve aynı sayfa kartı uygulanmış. Gerçek SVG geometrisi/etiket koordinatları korunarak ancak eksiksiz kaynak sonrası entegre edilecek. |
| P1 | Ziyaret/numune/endüstriyel deneme | Aynı tesis bağlamında yerel özet ve faaliyet listesi var. Gerçek sabit olay kimliği ve durum şeması doğrulanmadan gerçek KPI yayımlanmaz. |
| P2 | AI Analyst | Yerel deterministik gecikmiş takip analizi var; model bağlantısı olduğu iddia edilmez. Doğrulanmış sıfır-maliyet bağlantısı yokken sağlayıcı çağrısı/fallback yok. |
| P2 | Mobil/masaüstü | Yerel aday 1440/1024/768/390/320 px geçti; gerçek preview/iframe testleri açık. |
| P3 | Numune 3B görseli | img2threejs strict/WebGL2 spike geçti. Gerçek numune modeli veya Dashboard özelliği olarak eklenmedi; ana akışa bağımlı değil. |

## Fiilî çıktı ve testler

Kaynak: `tools/examples/agency-agents/scc-master-dashboard-integration/`.

- 21 domain/API testi: sabit kimlik, kesin eşleşme, tekrar/çatışma, null/0, geçersiz tarih, KPI paydası, oturumsuz/yetkisiz/yazma reddi, upstream çağrısının engellenmesi, no-store ve hata temizleme.
- Beş viewportta 370 tesis seçimi ve 35 bölge seçimi; liste ilk açılışta kapalı; arama, kart aç/kapa, Escape/odak geri dönüşü ve yatay taşma kontrolleri. Dış ağ isteği ve konsol hatası yok.
- Taste metin taraması bulgusuz. Impeccable statik taramasında bir flat-type-hierarchy uyarısı açık; tasarım onayı değildir. Masaüstü ve 320 px ekran görüntüleri ayrıca incelendi.
- Altı rolün aktif katkısı [agents.json](agents.json), dört aracın gerçek kullanımı ve sınırları [tools.json](tools.json), kaynak hashleri [product-tests.json](product-tests.json).

Yeniden test: `node --test tools/examples/agency-agents/scc-master-dashboard-integration/domain.test.mjs` ve `node tools/examples/agency-agents/scc-master-dashboard-integration/browser.test.mjs`. Bubblewrap/Chromium güvenliği korunur. Test görüntüleri Git dışında `tools/artifacts/agency-agents/phase3/` altındadır. Uygulama kaynakları değişirse bu ürün testleri tekrar zorunludur; yalnız araç smoke testleri ürün regresyonunun yerine geçmez.

## Kalan erişim ve yayın sınırı

[access.json](access.json) ayrı ayrı metadata, tam kaynak, GitHub repo, CLI ve preview durumunu kaydeder. Aynı adlı GitHub deposu mevcut hesapta çözümlenemedi; yokluğu kesin iddia edilmez. Vercel kaynak aracı HTML'de 188416, KPI dosyasında 80 base64 karakter atladığını bildirdi. Tam yedek alınmış sayılmaz.

Eksiksiz test-projesi kaynak deposu/arşivi ve yetkili preview oturumu sağlanmadan mevcut Dashboard'a patch veya deployment uygulanmaz. Sonrasında gerçek 74 tesis/7 bölge, aynı şehirde farklı fabrika eşleşmesi, anon/custom-domain/iframe güvenliği, gerçek KPI mutabakatı ve mobil/masaüstü kapıları birlikte geçmelidir. READY tek başına uygulama kanıtı değildir. V5, eski harita, Notion CRM/embed ve üretim alias'ı korunur.

Yerel geri alma: yalnız yeni aday dizinindeki patch'i geri çevirme; kaynak pinleri ve kurulu araçlara dokunma yok. Bu turda remote deployment/alias değişmediği için dağıtım geri alma gerekmiyor. Mevcut Phase2 raporuna eşzamanlı eklenen boş satır korundu; çakışma kapısının reddi ve yeniden başlangıç kaydedildi.

## Git dosya durumu

Bu tur yeni commit/push istenmediği için kaynaklar yerel değişiklik olarak bırakıldı; son yayın SHA'sı değişmedi. Global `git diff --check`, önceki/eşzamanlı `tools/PHASE2_REPORT_TR.md` EOF boş satırını bildiriyor. Bu satır bize ait olmadığı için korunmuştur. Yeni Phase3 değişikliklerinin hedefli whitespace kontrolü geçti. Commit hazırlığı öncesi bu farkın sahipliği ayrıca çözümlenmeli.
