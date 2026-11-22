# SCC kapasite kaynak entegrasyonu — 22 Kasım 2026

## Gerçek Notion verisi

Notion kaynak: `collection://86528af3-d5d9-46ea-9109-4998111a3089` (Kullanılan kapasite · Tesis tahminleri). Üç ayrı read-only SQL sorgusu (2024/2025/2026), her yıl 85 kayıt, toplam **255/255**; SQL has_more=false. Kaynak tesis ilişkileri Notion sayfa ID'siyle taşındı. Bunlar gerçekleşmiş üretim değil, **tahmin** kayıtlarıdır.

## Kaynak kodu

Dal: `feature/scc-capacity-255-data-20261122` (feature/nextgen-dashboard-visual-20261121 tabanı).

- `2ef0cfd8549c272107c462320c7c2b104abf2bc6`: phase4/scc-capacity-estimates.js (255 kaynak kaydı, kaynak ID ve tesis ID).
- `476968227b36d52c66a6692afdab39b8bc7f29fc`: phase4/index.html (kaynak dosyası yükleme, 2025 tahmini kullanılan kapasite ve oranını yalnız tam 74/74 eşleşmede gösterme).
- `be3e4a9213b6734bdd1acb31a159cac37db6a6a2`: tools/tests/phase4-capacity-255-regression.cjs (3 Node test tanımı).

## Eşleşme ve sayısal denetim

- Dashboard statik tesisleri: **74**.
- Kaynak tesis/yıl: **85**, bunlardan her yıl **74 benzersiz tesis ID'si** dashboard ile eşleşiyor, **11'i eşleşmiyor**; eksik tesisler yanlış bir fabrikaya atanmadı.
- 2024 eşleşen kullanılan kapasite: 74.271.254,985 ton; 2025: 81.252.864,623 ton; 2026: 51.335.971,229 ton. 2026 kısmi dönem olduğu için yıllık oran gibi sunulmamalıdır.
- Kaynak tüm 85 tesis 2025 toplamı: 87.307.651,718 ton; dashboard 74 tesis toplamı farklıdır ve açıkça ayrılmalıdır.
- 2025 gösterimi **tahmini**, doğrulanmış üretim veya gerçek SCC müşteri satış rakamı değildir.

## Test ve dağıtım sınırı

GitHub geri okuma ile veri uzunluğu 255, yıllık 85 ve 74/85 eşleşme kontrol edildi. 3 Node regresyon testi repo'ya eklendi ancak bu turda çalıştırılmadı. Vercel izole preview, mobil, SSO ve iframe testleri tamamlanmadı. Üretim/CRM/Notion kayıtlarına yazılmadı; ücretli hizmet açılmadı.

## Kalan engeller

11 tesisin dashboard haritasına eklenip eklenmeyeceği mevcut harita referansıyla tutarlılık açısından incelenmeli. Müşteri kimliklerinin gerçek CRM kaynağı, takvim idempotent senkronizasyonu, KPI mutabakatı, 3D SCC, dört AI aracının gerçek çağrısı, Playwright ve güvenli preview hâlâ açık. Yerel Codex oturumu doğrulanmadı.
