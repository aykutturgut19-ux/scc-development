# Değişiklik günlüğü

## 2026-11-17

- Dört resmî kaynak bağımsız tools/sources dizinlerine indirildi; commit/lisans kilidi kaydedildi.
- Ayrı Codex profilleri ve 283 Agency Agents TOML dosyası hazırlandı.
- Impeccable 0.1.25 motoru resmî sürümden indirilip SHA-256 ile doğrulandı.
- Yerel metin, statik tarama, iş akışı ve kamera güvenliği testleri kaydedildi.
- İlk Impeccable test beklentisinin başarısızlığı saklandı; doğru resmî fixture ile ayrı kontrol eklendi.
- Tarayıcı/LLM/3B uçtan uca kontrolleri doğrulanmadı olarak kaydedildi.
- AGENTS.md, DEVELOPMENT_MEMORY.md, kullanım ve güvenlik raporları oluşturuldu.

### Ayrı kurulum doğrulaması

- Dört kaynak sürümü ve yerel testler yeniden doğrulandı; 17 kontrol geçti.
- Üç skill'in yalıtılmış Codex dosya keşfi model çağrısı olmadan doğrulandı; Agency custom-agent çağrısı doğrulanmadı olarak korundu.
- Impeccable varsayılan motor bağlantısının eksik olduğu tespit edildi; açık IMPECCABLE_BIN ile launcher çalışması doğrulandı. Varsayılan entegrasyon başarılı sayılmadı.
- AGENTS.md, geliştirme hafızası ve değişiklik günlüğü denetlendi; yeni kanıt ve kapsam sınırları kaydedildi.

- Koordinasyon 20261117T180756743351 / agency-agents / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T180756743351.json

- Koordinasyon 20261117T180801197470 / taste-skill / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T180801197470.json

- Koordinasyon 20261117T180805406686 / impeccable / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T180805406686.json

- Koordinasyon 20261117T180809708577 / img2threejs / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T180809708577.json

- Koordinasyon 20261117T181919890883 / agency-agents / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T181919890883.json

- Koordinasyon 20261117T181923921754 / taste-skill / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T181923921754.json

- Koordinasyon 20261117T181927408019 / impeccable / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T181927408019.json

- Koordinasyon 20261117T181931023375 / img2threejs / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T181931023375.json

## Phase 2 — 2026-11-17

- Altı SCC rolü ve gerçek yerel keşif doğrulaması eklendi; gerçek ajan çağrısının kimlik doğrulama engeli kaydedildi.
- Sandbox açık Chromium/Playwright, yerel kütüphane sysroot'u, güvenli wrapper ve tasarım/görsel testleri hazırlandı.
- Impeccable mevcut motoru profile otomatik bağlandı; statik ve tarayıcı denetimi doğrulandı.
- Ayrı img2threejs strict codegen/Three.js build/render/root animasyon örneği test edildi.
- Sıralı koordinasyon, ağ/dosya yalıtımı, zorunlu hafıza ve regresyon kapıları test edildi.
- Sabit sürümlü, çevrimdışı varsayılan restore; temiz cache tabanlı restore testi, lisanslar, ignore kuralları ve commit öncesi tarama eklendi.
- Başarısız ilk testler ve doğrulanmayan üretim/ajan özellikleri açıkça korunmuştur. Push yapılmadı.

- Koordinasyon 20261117T182450307777 / agency-agents / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182450307777.json

- Koordinasyon 20261117T182455166617 / taste-skill / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182455166617.json

- Koordinasyon 20261117T182459028383 / impeccable / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182459028383.json

- Koordinasyon 20261117T182502677805 / img2threejs / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182502677805.json

- Koordinasyon 20261117T182605460410 / agency-agents / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182605460410.json

- Koordinasyon 20261117T182614111621 / taste-skill / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182614111621.json

- Koordinasyon 20261117T182617985265 / impeccable / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182617985265.json

- Koordinasyon 20261117T182621685740 / img2threejs / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182621685740.json

- Kapsamlı metin önerisi uygulaması, değişiklik sonrası kanıt geçersizleştirme ve bayat regresyon kanıtıyla finish reddi test edildi. Güncel üç skill profilinin yerel Codex keşif kanıtı eklendi.

- Koordinasyon 20261117T184249938710 / agency-agents / aborted: İlk sandbox NETLINK_ROUTE engeli kaydedildi; izinli tekrar geçti fakat başarısız run geçmişi check kapısını kapattı; temiz yeni görevle tekrar edilecek. Kanıt: tools/reports/coordination/20261117T184249938710.json

- Koordinasyon 20261117T184353733080 / agency-agents / complete: Agency kayıtlı offline smoke ve temel regresyonlar geçti; CLI oturumu yok, hosted rol adaptasyonu ayrı kanıtlanıyor. Kanıt: tools/reports/coordination/20261117T184353733080.json

- Koordinasyon 20261117T184424716209 / agency-agents / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T184424716209.json

- Koordinasyon 20261117T184432870326 / taste-skill / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T184432870326.json

- Koordinasyon 20261117T184436231411 / impeccable / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T184436231411.json

- Koordinasyon 20261117T184439730646 / img2threejs / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T184439730646.json

## Son doğrulama ve yayın hazırlığı — 2026-11-17

Altı SCC uzmanının gerçek hosted alt ajan çağrısı tamamlandı; her ajan kendi TOML rol talimatlarını okuyarak salt okunur inceleme yaptı. Kanıt: tools/reports/phase2/hosted-role-invocations.json. Bu yöntem yerel CLI custom-role dispatch değildir; ayrılmış CLI home içinde ChatGPT oturumu bulunmadığı için native dispatch doğrulanmadı. Token kopyalanmadı ve API fallback kullanılmadı.

Dört araç yeniden begin/run/check/finish akışından geçti. İlk yönetilen sandbox NETLINK_ROUTE engeli ve başarısız geçmiş nedeniyle kapanan check ayrı aborted kayıtta korundu; izinli yeniden çalışma Bubblewrap güvenliğini korudu. 17 temel regresyon, izolasyon, workflow kapıları, rol/skill keşfi, scanner negatif/pozitif kontrolleri ve offline cache restore geçti. Impeccable browser 3 bulgu üretti; Three.js tip/derleme/WebGL2/root animasyon testi geçti. Chromium namespace/Seccomp-BPF açık; tehlikeli bayrak yok. İki npm audit sonucu 0 bilinen açık. İlk sandbox-smoke denemesi varsayılan global browser yolunda ikili bulamadı; yerel cache/sysroot ortamıyla tekrar geçti.

Depo düzeyinde core.hooksPath=.githooks etkinleştirildi; hook executable. Hedef aykutturgut19-ux/scc-development private ve mevcut erişim ADMIN olarak doğrulandı. Commit öncesi tüm index blobları ayrıca taranacak ve çalışma ağacıyla eşitliği doğrulanacak: mevcut hook yalnız çalışma ağacını taradığı için bu ek kapı gereklidir. Hook'un index taraması, boş regresyon listesi ve kanıt güncelliği sınırlamaları kalıcı olarak giderilmedi. Uzmanların ek bulguları (rapor snapshot kapsamı, frontend #top hedefi, başarısız testte eski rapor kalması ve reuse içerik bütünlüğü sınırı) hosted raporunda korundu.

Mevcut kaynak sürümleri/kurulumlar korundu. Canlı SCC Dashboard, Notion ve Vercel değiştirilmedi; yeni ücretli hizmet kullanılmadı. Commit/push sonucu işlem sonrasında Git SHA ve uzak ref karşılaştırmasıyla ayrıca doğrulanacak; bu kayıt henüz push başarısı iddiası değildir.

- Son Taste tekrarında layout baseline 17/negative 26 bulgu; tam consistency 44 FAIL/10 WARN. Araç çalışıyor, örnek tasarım onaylı değildir. Git diff kontrolündeki tek log EOF boşluğu düzeltildi.

- Koordinasyon 20261117T185104291767 / agency-agents / aborted: Örnek-kapsamlı görev kapısı altyapı dosyası düzenleyemez; kullanıcı tarafından istenen denetim altyapısı bakımı ayrı kaydedildi, değişiklik sonrası yeni koordinasyon ve tüm doğrulama zorunlu. Kanıt: tools/reports/coordination/20261117T185104291767.json

- Koordinasyon 20261117T190139416487 / agency-agents / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T190139416487.json

- Koordinasyon 20261117T190148784097 / taste-skill / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T190148784097.json

- Koordinasyon 20261117T190152724343 / impeccable / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T190152724343.json

- Koordinasyon 20261117T190156797545 / img2threejs / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T190156797545.json

## Kalıcı güvenlik kapısı düzeltmeleri — 2026-11-17

Önceki yayının 4c4f731c3004861d291de30f806dfe5adf182570 commit'i private origin/main ile eşleşmişti. Bu bakımda önceden bildirilen denetim eksikleri ele alındı: gerçek index blob taraması ve hook'ta index/çalışma ağacı eşitliği; tam 17 test kimliği/sonuç şeması; kod, config, lock ve rapor hash'lerine bağlı doğrulama mührü; başarısız workflow'ta eski başarıyı geçersizleştirme ve gerekçeli abort; koordinatörün kaynak kilitleri ve diğer raporları koruması; sentetik hesap dizini gizleme ve yabancı profil yazma negatif testleri.

Npm kurulumları paket lock'unun geçişli sürümleri ve tüm dosya/symlink içerikleriyle kontrol edilir. Npm içerik manifestleri mevcut yerel kurulumun açıkça oluşturulmuş başlangıç kaydıdır, bağımsız yayıncı onayı değildir. Sysroot manifesti SHA-256 kilitli .deb dosyalarının temiz geçici çıkarımından türetildi ve mevcut kurulumla eşleşti. setup ve commit kapısı mevcut içerikte sapmayı reddeder; otomatik yeniden baseline/onarım yapmaz.

Yeni tools/run_validation.py her gerekli kanıtı başlangıçta başarısız/bekliyor işaretler, tüm yerel paketi çalıştırır ve yalnız başarıda kesin kod/rapor hash'lerini kaydeder. Sonraki kod veya kanıt değişikliği commit'i engeller. Hook --staged salt okunur çalışır; raporu stage sonrasında değiştirmez. Önceki tarihsel sınırlamalar bu bölümle güncellenir. CLI custom-role oturumu ve Taste tasarım onayı sınırları değişmedi; frontend tasarım kusuru bu güvenlik bakımı kapsamına alınmadı.

Canlı SCC, Notion ve Vercel değiştirilmedi; ücretli hizmet/model çağrısı kullanılmadı. Son test ve yayın sonucu tools/reports/phase2/validation-run.json ve validation-seal.json ile Git ref karşılaştırmasında raporlanır.

- Koordinasyon 20261117T190329699097 / agency-agents / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T190329699097.json

- Koordinasyon 20261117T190339269891 / taste-skill / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T190339269891.json

- Koordinasyon 20261117T190344035953 / impeccable / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T190344035953.json

- Koordinasyon 20261117T190348256215 / img2threejs / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T190348256215.json

- Kalıcı düzeltmelerin son kodunda 21/21 sentetik güvenlik regresyonu, 17/17 temel regresyon ve 15 adımlı tam yerel doğrulama geçti. Dört araç koordinasyonu, yeni hesap/profil izolasyonu, offline restore, tarayıcı ve 3B akışları yeniden doğrulandı. Kod değişikliğinden sonra eski mühür reddi ayrıca gözlendi. Nihai audit bulgusuz; hook etkindir. Kanıt: tools/reports/phase2/hardening-final.json ve validation-seal.json.
