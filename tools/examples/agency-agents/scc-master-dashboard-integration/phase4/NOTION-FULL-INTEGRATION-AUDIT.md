# SCC / Notion Tam Entegrasyon Denetimi — 22.11.2026

## Ana ilke
Notion **tek doğruluk kaynağıdır**. Dashboard, harita, grafik, KPI, takvim, AI analisti ve otomasyonlar Notion kayıtlarından türetilmeli. Mevcut tasarım ve üretim ortamı korunacak; canlıya geçiş ancak mutabakat ve erişim kontrolünden sonra yapılacak.

## Doğrulanan kaynak şemaları
- **Fabrikalar** — 53 sorgulanabilir sütun — `collection://928e16fb-52aa-4d6a-9938-1664f4d36bda`
- **Ziyaretler** — 27 sorgulanabilir sütun — `collection://9c74a4c3-4097-4331-af42-c693b51d4365`
- **Numuneler** — 38 sorgulanabilir sütun — `collection://c19ba00c-8c40-45a4-b31e-fb1f6638445a`
- **Endüstriyel Denemeler** — 43 sorgulanabilir sütun — `collection://9f7d73c0-955a-4ad9-888a-fa1c403b087f`
- **Pazar detayı · Çimento ve katkı** — 46 sorgulanabilir sütun — `collection://77264779-e32e-4777-8242-6117849f5d82`
- **Pazar özeti · Tesisler** — 17 sorgulanabilir sütun — `collection://0562459e-0a55-4744-94a2-8274de9acb7d`
- **Kişiler** — 17 sorgulanabilir sütun — `collection://f12a30f1-1a8b-493d-a628-7ceeb7979e71`
- **Ürünler** — 14 sorgulanabilir sütun — `collection://60788bcd-6706-49e1-884a-22a96572f1e3`
- **Çalışma Takvimi** — 14 sorgulanabilir sütun — `collection://fe3bd751-9528-45e9-8ffd-4ef767a38057`
- **Aksiyonlar** — 14 sorgulanabilir sütun — `collection://a5387554-b53f-45bb-82c7-1c80a617dfad`
- **Teklifler Ve Satışlar** — 29 sorgulanabilir sütun — `collection://a44f46b4-f7c6-4b6d-9f60-61efdb79b07e`
- **Ödeme Takibi** — 14 sorgulanabilir sütun — `collection://e8865845-275f-4064-a4d8-72919f0e2afb`
- **KPI Göstergeleri** — 5 sorgulanabilir sütun — `collection://41722dad-c33a-8173-a33a-000bea5a7f9b`
- **Kullanılan kapasite · Tesis tahminleri** — 22 sorgulanabilir sütun — `collection://86528af3-d5d9-46ea-9109-4998111a3089`

Toplam 14 kaynak / 353 SQL sütunu envantere alındı. Bu, tüm satırların eksiksiz okunduğu anlamına gelmez.

## Gerçekleşen veri aktarımı ve eşleşme
- Notion Fabrikalar: 85 kayıt; harita görünümünde 82 kart (tarihsel ayrımlar korunmalı).
- Ziyaretler: 49; önceki harita eşleştirmesinde 48/49.
- Endüstriyel denemeler: 6/6 eşleşti.
- Numuneler: 51; önceki harita eşleştirmesinde 49/51.
- Pazar detayı: 96 Excel kaynak satırı; çimento tipi ve tedarikçi bazında dozajları içeren salt okunur anlık görüntü aktarıldı.
- Fabrikalar tablosunda mevcut tedarikçi alanı dolu 33 kayıt bulundu; diğerleri pazar detayından eşleştirilmeli.
- 255 kapasite kaydının canlı dashboard'a uçtan uca aktarımı **doğrulanmadı**.
- Mevcut önizleme Notion'un **anlık görüntüsünü** içeriyor; otomatik senkronizasyon **henüz yok**.

## Öncelikli kapanması gereken entegrasyon boşlukları
1. **Canlı okuma**: Vercel server-side Notion API bağlantısı; token yalnızca sunucuda, istemci JavaScript'ine gömülmeyecek. İstek sınırı, sayfalama, cache ve artımlı güncelleme uygulanacak.
2. **Kimlik eşleştirme**: Her fabrikanın kalıcı Notion sayfa ID'si kanonik anahtar. OYAK İskenderun I/II gibi tarihsel kayıtlar tek harita kartına çoklu kaynak ilişkisiyle bağlanacak. Metin adı eşleştirmesi yalnızca kontrollü yedek yöntem.
3. **Fabrika kartı**: Kapasite, son tamamlanmış ziyaret, son fiziksel deneme, son numune ve sevk tarihi, deneme dozu, mevcut tedarikçi ve 2025 pazar Excel tedarikçi dozları ayrı alanlarda.
4. **Pazar verisi**: 96 satırın tamamı çimento tipi ve tedarikçi bazında korunacak; çoklu tedarikçilerin dozajı birleştirilmeyecek; tahmin/gerçekleşen ayrımı görünür olacak.
5. **Kapasite**: 255 kayıt tekil kaynak anahtarıyla yüklenip il/bölge/tesis grafiklerinde mutabık kalacak; kurulu ve kullanılan kapasite karıştırılmayacak.
6. **KPI ve takvim**: Ziyaret, numune, deneme, aksiyon ve takip tarihleri aynı Notion kayıtlarından türetilecek; tarihsel ve planlı kayıtlar farklı sayılacak.
7. **Diğer modüller**: Kişiler, ürünler, teklifler/satışlar, ödemeler, pazar özetleri ve AI analizlerinin veri erişimi ve ilişkileri tamamlanacak.
8. **Güvenlik/ücret**: Mevcut özel erişim korunacak; ücretsiz plan sınırları aşılmadan ve Plus bağımlılığı yaratmadan çalışacak.
9. **Yayın kapısı**: Önce önizleme testleri; kayıt sayısı, referans bütünlüğü, veri tazeliği, 401/403 erişim, mobil harita ve kart testi geçmeden üretim güncellenmeyecek.

## Doğrulama engeli
Notion SQL ve rows sorguları 22.11.2026 oturumunda workspace kullanım sınırına ulaştı. Şema taraması tamamlandı ancak diğer 10 modülün tam satır denetimi ve 255 kapasite mutabakatı bu oturumda bitirilemedi. Sınır aşılmadan kaynak kayıtları varmış gibi veya sıfırmış gibi yorumlanmayacak.

## Tamamlanma ölçütü
14 kaynak için sayfalı veri erişimi, kalıcı ID eşleştirme, eksik ilişki raporu, canlı okuma, 255 kapasite doğrulaması, KPI/takvim mutabakatı ve mobil uçtan uca test **hep birlikte** geçmeli.

## 22.11.2026 — Canlı önizleme çalışma testi
Vercel deployment `dpl_22JgBSJcKGd31ReJm16qmWEmAsPU` READY. HTTP 200: `/`, `/workspace.html`, `/scc-factory-details.js`, `/scc-capacity-estimates.js`, `/scc-plant-reconciliation.js`, `/kpi-snapshot.js`, `/assets/map-2.b64`, `/assets/map-3.b64`.

**Kesin hatalar (HTTP 404):** `/api/metrics`, `/api/crm?type=visits`, `/api/crm?type=samples`, `/api/crm?type=trials`, `/api/ai`. Bu önizleme statik dosyalarla deploy edilmiş; API işlevleri paketlenmemiş. Son 3 Aktivite, Notion anlık görüntüsü ile statik olarak onarıldı ama canlı değil. `index.html` içindeki CRM canlı sayaçları ve `workspace.html` içindeki CRM listesi, takvim ziyaret yükleme ve AI model bağlantı göstergesi bu API'lere bağlı. Satış Asistanı'nın metrik tabanlı analizi de `/api/metrics` yanıtını bekliyor.

**Doğrulama bekleyenler:** tarayıcıda kart tıklama, mobil yerleşim, animasyonlar, takvim navigasyonu, kapasite/KPI mutabakatı, 14 Notion kaynağının canlı senkronizasyonu. HTTP 200 bunların başarılı olduğunu kanıtlamaz. Üretim sisteminde değişiklik yapılmadı.
