# SCC dashboard: müşteri ve takvim mutabakatı (2026-11-22)

## Erişim
- Notion fetch geliştirme hafızası: OK; GitHub main tree fetch: OK (dab60d639f151a79b1418894c6c3d8255f07f924); Vercel get_project: OK (latest deployment dpl_45mc4AkU8rexXvGP9xiDA2JVwPG7; deployment sağlık doğrulaması değil).
- Notion SQL/rows: BLOCKED, `usage_limit_reached` (entitlement), 60 dakika içinde kota sıfırlanabilir; ücretli trial açılmadı. Saved view mode çalışıyor.

## Takvim, gerçek salt okunur saved-view denetimi
- Ziyaret default view: 49 kayıt, has_more=false.
- Çalışma Takvimi default view: 110 kayıt, 2 sayfa, has_more=false; 49 ziyaret, 51 numune sevki, 6 endüstriyel deneme, 4 takip.
- 49 ziyaret takvim satırının 49'unda aktarım anahtarı mevcut; anahtarların tamamı benzersiz. Bu yalnız takvim içi tekrar denetimidir; 49 ziyaretin kaynak UUID'leriyle bire bir karşılaştırma bu turda yapılmadı.
- Canlı otomatik eşitleme doğrulanmadı; kaynak kayıtlarına yazılmadı.

## Müşteri sayısı
- Fabrikalar Notion envanter view: 85 kayıt, has_more=false. Bu fabrika sayısıdır, SCC müşteri sayısı değildir.
- Saved view `Tür`, `Durum` ve `Teklifler ve satışlar` alanlarını göstermiyor; SQL kota engeli nedeniyle güvenilir SCC müşteri sayısı hesaplanamadı.
- Statik phase4 `customer:false` bayrakları doğrulanmış CRM statüsü değil. Sayı uydurulmadı.

## Kaynak değişikliği
- `47d07414bce1a47c5a871803b495927b22b7fa47`: takvim kartı Notion'un gerçek çalışma takvimine bağlandı; canlı senkronizasyon yokluğu açık belirtildi; doğrulanmamış müşteri filtre durumu belirsiz olarak gösterildi.
- `160a4b70bde0d70acdb7c0cf8faae2d4c5ce22bc`: iki Node regresyon testi eklendi, çalıştırılmadı.
- Yalnız izole dal değişti; production, Notion kayıtları, CRM, erişim ayarları değişmedi. Güvenli preview ve auth/iframe/mobil testleri tamamlanmadan canlı yayın yok.

## Sonraki somut adım
- Ücretsiz Notion SQL kotası yenilenince `Tür` ve `Durum` bazında tesis/müşteri statüsü tam okunmalı; 49 kaynak ziyaret UUID'si 49 takvim aktarım anahtarıyla karşılaştırılmalı, yalnız doğrulanmış fark için idempotent düzeltme yapılmalı.
