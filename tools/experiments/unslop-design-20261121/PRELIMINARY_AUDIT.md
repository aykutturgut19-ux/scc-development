# SCC Unslop Design — ilk kod taraması (21 Kasım 2026)

**Çalışma kapsamı:** sadece `experiment/unslop-dashboard-review-20261121` dalındaki `tools/experiments/unslop-design-20261121/dashboard-copy.html`. Orijinal HTML ile blob SHA birebir aynı: `cdac2488c7c5017c815fca59535f2dbb5233f649`.

**Tarama yöntemi:** Bağlı GitHub üzerinden alınan gerçek HTML kaynak koduna, Unslop checklist'inden seçilmiş JS düzenli ifade denetimleri uygulandı. Bu **resmi Unslop Python betiğinin çalışması değildir**; resmi 0-100 puan, ekran görüntüsü veya tarayıcı audit sonucu yoktur.

| Ön kontrol | Kaynak eşleşmesi |
| --- | ---: |
| linear/radial/conic gradient ifadeleri | 11 |
| 11px ve altı font-size tanımları | 33 |
| 400px+ sabit genişlik ifadeleri | 7 |
| :focus-visible | 4 |
| prefers-reduced-motion | 1 |
| 520/720px mobil medya kuralları | 3 |
| lorem/placeholder.com | 0 |

**Yorum:** Eşleşmeler kusur kararı değildir. Marka rengi, grafik gradientleri ve harita boyutları tasarım sözleşmesi gereği korunabilir. Öncelik: 10-11px metin okunurluğu, mobil taşma, ikon tutarlılığı ve grafik etiketleri. Hiçbir veri veya API bağlantısı değiştirilmedi.

**Resmi araç:** `vendor/slop-scan.py` ve `vendor/unslop-score.py` upstream MIT lisanslı kaynaktan kopyalanmıştır. Yerel konteynerin GitHub DNS erişimi başarısız; Vercel Sandbox Hobby planında mevcut sandbox durmuş, ücret riski nedeniyle yeniden başlatılmadı. GitHub Actions özel repo ücretsiz dakika bakiyesi teyit edilmeden tetiklenmedi.

**Sonraki güvenli adım:** Ücretsiz yürütme kotası teyit edilirse gerçek Python betikleri bu kopyada çalıştırılacak; ardından yalnızca deney dalında görsel iyileştirme ve ekran karşılaştırması.
