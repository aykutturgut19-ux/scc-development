# SCC müşteri ve takvim mutabakatı — 22 Kasım 2026

## Takvim: canlı Notion düzeltmesi

- Ziyaretler saved view: 49 kayıt (has_more=false).
- Çalışma Takvimi SQL: 48 ziyaret, 6 deneme, 51 numune, 4 takip; tarihli ziyaret kaynak ID'leri karşılaştırıldı.
- Tek eksik kaynak: Çimsa · Mersin · Buket Polat ile görüşme, 20.11.2026, kaynak https://app.notion.com/p/67522dadc33a826f958e81c4a7e784e0.
- Eksik etkinlik **Notion Çalışma Takvimi**'nde oluşturuldu: https://app.notion.com/p/42022dadc33a81d684c3d41898a32e1a.
- Aktarım anahtarı: `AGENDA-Ziyaret-67522dadc33a826f958e81c4a7e784e0`; tür Ziyaret; durum Gerçekleşti; tarih 2026-11-20; Kaynak URL doğru. Oluşturma sonrası Notion fetch ile doğrulandı.
- Kaynak ziyaret/fabrika relation alanlarının güncellenmesi `INVALID_ARGUMENT validation_error` verdi. Başarılı oluşturma işlemi tekrarlanmadı, mükerrer kayıt yaratılmadı. Bu ilişki alanları açık iş olarak kalır.
- Sürekli otomatik takvim senkronizasyonu doğrulanmadı; bu tur **bir eksik kayıt onarımı**dır.

## Müşteri sayısı: kaynak neden hesaplanamıyor?

- Fabrikalar Notion data source `collection://928e16fb-52aa-4d6a-9938-1664f4d36bda` şemasında `Durum` (Aday/Aktif/Pasif), `Tür` (Müşteri/Tedarikçi) var.
- Gerçek SQL sorgusu `GROUP BY Durum,Tür` sonucunda 85 fabrikanın **85'inde iki alan da NULL**. Dolayısıyla `Tür=Müşteri` veya `Durum=Aktif` üzerinden güvenilir SCC müşteri sayısı üretilemez. `Mevcut katkı tedarikçisi` alanı rakip tedarikçiyi de içerebildiğinden SCC müşterisi kanıtı değildir.
- Dashboard statik verideki 74 müşteri bayrağının hepsi false; bu **0 müşteri** kanıtı değildir. Bu nedenle müşteri KPI'sında 0 yazmak yerine doğrulanmamış göstermek gerekir.
- Gereken kaynak: SCC satış yaptığı tesisleri açıkça işaretleyen doğrulanmış CRM/satış kaydı veya Fabrikalar `Tür=Müşteri` alanlarının doğru doldurulması. Kaynak olmadan sayı uydurulmadı ve tesisler topluca müşteri olarak işaretlenmedi.

## Limit

Notion Query Data Source SQL/rows ücretsiz kota sınırına ulaşıldı (usage_limit_reached); 60 dakika içinde sıfırlanacak, bu sorgu yeniden denenmedi. Saved view sorguları çalışabilir. Ücretli deneme/abonelik başlatılmadı.

## Açık işler

Gerçek müşteri kaynak eşleştirmesi, ziyaret ve fabrika relation alanlarının takvimde bağlanması, idempotent sürekli senkronizasyonun uçtan uca testi, Vercel preview/SSO/iframe regresyonu. Canlı dashboard/CRM ve erişim koruması değiştirilmedi.
