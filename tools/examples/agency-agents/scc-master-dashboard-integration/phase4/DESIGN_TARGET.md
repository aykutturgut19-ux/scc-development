# SCC Dashboard — TEK VE KESİN TASARIM HEDEFİ

**Onay tarihi:** 21 Kasım 2026

**Kaynak:** Kullanıcının bu konuşmada yüklediği 1536 × 864 px SCC Kimya yönetim ekranı.

**Orijinal görsel:** Kullanıcının özel ChatGPT Library dosyası: `/SCC/dashboard-hedef-tasarim-2026-11-21.jpeg`. Library ID: `libfile_45f9af8d15e8819181aaa83a17f348d3`. Bu dosya dışarıya açık değildir; erişim yetkileri değiştirilmemelidir.

**Bu görsel tek hedef referanstır.** Kullanıcıdan tekrar onay, referans veya görsel istenmeyecek. Tasarım yerine yalnızca renk değişikliği veya başka bir konsept sunulmayacak.

## Birebir korunacak yerleşim

- **Sol menü:** SCC Kimya başlığı ve 11 navigasyon bağlantısı.
- **Üst çubuk:** Genel Bakış, arama, bildirim, profil.
- **Üst KPI şeridi:** Toplam Fabrika, Toplam Kapasite, Kullanılan Kapasite, SCC Müşteri Sayısı.
- **Orta sol (geniş):** Türkiye çimento fabrikaları haritası; tesis noktaları ve filtreler tıklanabilir.
- **Orta sağ:** Bölgelere göre kapasite yatay çubuk grafiği ve fabrika sayısı donut grafiği.
- **Alt sıra:** Kapasite Kullanım Analizi; Ürün Bazlı Satış/Deneme; Son 3 Aktivite; 30 Günlük Takvim.
- **Mobil:** Yatay taşma olmadan açılır menü, iki sütun KPI, tam genişlik harita, alt alta analiz kartları.

## Gerçek veri ve koruma kuralları

- Referans görseldeki **54 fabrika, 85,3 Mn/yıl, 60,7 Mn/yıl, 21 müşteri** gibi sayılar tasarım örneğidir; gerçek veriye dönüştürülmez.
- Harita verisinde şu anda 74 tesis, 83,992 Mn/yıl kayıtlı kurulu kapasite ve 0 müşteri işareti bulunuyor; müşteri eşleştirmesi yapılmadığı için 0, gerçek müşteri sayısı olarak yorumlanmamalı.
- Kullanılan kapasite, satış tonajı, ürün satışları ve CRM aktivitesi yalnızca doğrulanmış kaynaklardan gelir. Yoksa `—` ve açıklama.
- Mevcut Notion/CRM bağlantıları, V5 üretim ve güvenlik ayarları korunur. Yeni tasarım izole preview dalında ilerler.

## Kod yerleşimi

- `index.html`: tek hedef ekranın yeniden yazılmış duyarlı arayüzü.
- `workspace.html`: eski tüm harita, fabrika, CRM, KPI, takvim ve geliştirme alanlarının korunan tam kopyası; harita gömülebilir.
- `scc-data.js`: gerçek fabrika kayıtlarından üretilmiş bölge ve kapasite verileri.
- `browser-reference.test.mjs`: 1440/768/390/320 px görsel ve etkileşim testleri; sandbox kısıtları raporlanmalı.

## Açık işler

- Referans görselin doğrudan Dashboard geliştirme laboratuvarında resim olarak görüntülenmesi (orijinal dosya şimdilik özel Library'de).
- Gerçek kullanıcı tarayıcısında masaüstü/mobil ekran görüntüsü karşılaştırması.
- CRM ürün bazlı satış/deneme, gerçek müşteri sayısı, kapasite kullanım ve son aktivitelerin güvenilir eşleştirilmesi.
- Harita embedinin tıklanabilirlik ve responsive davranışının gerçek cihazda doğrulanması.
- Orijinal SCC kurumsal küpü doğrulanmadan başka 3D logo kullanılmaması.

GitHub gelişim kaydı: https://github.com/aykutturgut19-ux/scc-development/issues/1
