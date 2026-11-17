# Geliştirme hafızası

Tarih: 2026-11-17 UTC. Görev: dört açık kaynak aracın araştırılması ve bağımsız yerel kurulumlarının hazırlanması.

## Korunan kapsam

Mevcut README.md değişmedi. SCC uygulaması, Notion ve Vercel üzerinde işlem yapılmadı. Genel ~/.codex, çalışma alanı kökündeki salt okunur .agents/.codex ve güvenlik ayarları değiştirilmedi. Satın alma, yeni abonelik ve ücretli API çağrısı yapılmadı. Model kullanan uçtan uca test başlatılmadı.

## Kaynaklar ve kurulum

Resmî depolar GitHub üzerinden doğrulandı; LICENSE dosyaları yerel kaynaklarda saklandı. Tam commit kimlikleri sources.lock.json dosyasında. Kaynaklar tools/sources altında bağımsız Git klonlarıdır; ana deponun submodule kaydı değildir. Yerel kurulumlar göreli sembolik bağlantılar kullanır. İncelenen kaynakları güncellemek bu bağlantıların içeriğini de değiştirir: güncellemeden önce yeniden inceleme gerekir.

- Agency Agents: msitarzewski/agency-agents; MIT. Resmî convert.sh ile 283 Codex TOML üretildi; profil .codex/agents dizinine bağlandı. Bağımsız sürüm etiketi yerine commit sabitlendi.
- Taste Skill: Leonxlnx/taste-skill; MIT; 2.5.1. design-taste-frontend skill profiline bağlandı.
- Impeccable: pbakaus/impeccable; Apache-2.0; skill 4.9.2, motor 0.1.25. Codex .agents dağıtımı bağlandı. Linux x64 motoru resmî GitHub release üzerinden indirildi; depodaki engine-checksums.txt SHA-256 değeri eşleşti.
- img2threejs: img2threejs/img2threejs; Apache-2.0; skill 2.0.1, yükleyici package.json 0.2.0. Tam kaynak kökü bağlandı; forge ve grimoire böylece erişilebilir. Ek img2 pluginleri kurulmadı.

## Kararlar ve test sınırları

Skill-installer yönergeleri okundu. Genel hedeflere yazan upstream yükleyiciler ve npm/npx yerine, incelenmiş klonlardan profil bağlantıları kuruldu. skill-installer ağ yardımcısı çalıştırılmadı; aynı kaynakları yeniden indirmek yerine yerel ve ayrı profiller tercih edildi.

Node v24.22.2, Python 3.14.2, Codex CLI 0.169.0 bulundu. Chrome/Chromium ve Bun/Cargo bulunmadı. PyYAML mevcut ortamdan kullanıldı. İndirmeler sandbox DNS engeli sonrasında izinli ağ erişimiyle yapıldı; TLS doğrulaması korundu.

283 TOML Python tomllib ile ayrıştırıldı. Üç skill için YAML name/description doğrulandı. Taste UTF-8 ve iki copy-lint kontrolü geçti. img2threejs workflow state 23 ve camera safety 6 testi geçti. Impeccable engine-probe ve temiz/pozitif statik tarama geçti. İlk Impeccable statik örneği copy-lint örneğiydi: beklenen 2 yerine 0 döndü. Bu başarısız test tests.json içinde korunur; resmî typography-should-flag.html ile doğru pozitif kontrol ayrıca geçmiştir.

Codex içinde skill keşfi/ajan çağırma, tarayıcı render/gate, görselden 3B üretim, animasyon ve Three.js derleme testi yapılmadı. Kurulum dosyalarının geçerli olması tam uçtan uca uyumluluk testi değildir. Rapor: tools/STATUS_TR.md.

Son yerel tekrar: python3 tools/verify.py, çıkış 0; 17 kontrol geçti. verification.json ve verify-*.log kanıtları saklandı. Üçüncü taraf klonları ve motor ikilisi yerel artifact olarak gitignore kapsamındadır; bunlar ana repo commitine otomatik dahil edilmez.

## Sonraki ayrı doğrulama — 2026-11-17

- Kaynak commitleri, temiz Git durumları, üç skill YAML'ı ve sürüm metadata'sı yeniden kontrol edildi; uyuşmazlık yok.
- python3 tools/verify.py yeniden çıkış 0, 17/17. Bu kontrol paketi varsayılan Impeccable launcher bağını kapsamıyor.
- Codex app-server normal yönetilen home ile salt okunur dosya sistemi nedeniyle başlayamadı. Geçici ve boş CODEX_HOME ile yalnız initialize/skills/list çalıştırıldı; hiçbir thread/turn/model isteği yapılmadı. Taste Skill, Impeccable ve img2threejs etkin olarak keşfedildi, errors boş. Bu, mevcut yönetilen oturumun yükleme testi değildir.
- Agency Agents custom-agent keşfi/çağırma hâlâ doğrulanmadı; 283 TOML ve bağlantı geçerli. skills/list sonucu custom-agent entegrasyonuna kanıt değildir. Yerel debug prompt dökümünde seçili rol adları bulunmadı; tek başına başarısızlık sayılmaz.
- Yeni bulgu: Impeccable skill launcher'ın varsayılan motor hedefleri boş. İndirilen runtime otomatik bağlanmamış; ağsız probe 127. IMPECCABLE_BIN açıkça verildiğinde launcher probe 0. Dolayısıyla doğrudan detect hazır, varsayılan Codex motor entegrasyonu eksik/koşullu. Kurulum değiştirilmedi.
- Chrome/Chromium hâlâ yok; tarayıcı ve 3B uçtan uca testleri doğrulanmadı. Fiilî hazırlık kapsamları tools/STATUS_TR.md tablosunda.
- AGENTS.md kurallarıyla hafıza kayıtları tutarlı; bu yeni bulgular önceki sınırlı doğrulama açıklamalarını günceller. Canlı sisteme dokunulmadı ve ücretli çağrı yapılmadı.

- Koordinasyon 20261117T180756743351 / agency-agents / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T180756743351.json

- Koordinasyon 20261117T180801197470 / taste-skill / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T180801197470.json

- Koordinasyon 20261117T180805406686 / impeccable / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T180805406686.json

- Koordinasyon 20261117T180809708577 / img2threejs / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T180809708577.json

- Koordinasyon 20261117T181919890883 / agency-agents / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T181919890883.json

- Koordinasyon 20261117T181923921754 / taste-skill / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T181923921754.json

- Koordinasyon 20261117T181927408019 / impeccable / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T181927408019.json

- Koordinasyon 20261117T181931023375 / img2threejs / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T181931023375.json

## Phase 2 — 2026-11-17

- Mevcut dört kaynak klonu ve başarılı kurulumlar korundu; kaynak sürümleri değişmedi. Rapor: tools/PHASE2_REPORT_TR.md.
- Altı SCC rolü roles/manifest.json altında hazırlandı. Yerel Codex debug registry'sinde altısı bulundu. Gerçek hosted rol çağrısı bir kez denendi, token yenileme hatasıyla başlayamadı. CLI oturumu da yok. Başarılı gerçek ajan çağrısı doğrulanmadı; token kopyalama/API fallback yapılmadı.
- Playwright 1.65.1 / Chromium 159.0.8154.6 (rev1255) yerel cache'e eklendi. 16 imzalı Ubuntu paketinden yerel sysroot hazırlandı; sistem paketleri değiştirilmedi. Namespace ve Seccomp-BPF sandbox açık doğrulandı. Güvenliği kapatan bayraklar reddedilir.
- Taste upstream layout ve tam consistency denetimi çalıştı. Baseline 17 layout bulgusu; full consistency 44 FAIL/10 WARN: örnek sayfa tasarım onayı almadı. Dört viewport görsel smoke ve negatif taşma kontrolü geçti. Ekran görüntüleri Git dışındaki artifacts'ta.
- Impeccable'ın yerel skill kopyasındaki scripts/bin bağlantısı doğrulanmış mevcut motora bağlandı. IMPECCABLE_BIN olmadan probe/static ve yerel browser detect geçti (browser 3 bulgu). Upstream kaynak değişmedi.
- img2threejs resmî conformance spec'inden, strict kapılar gevşetilmeden blockout model üretildi. Three.js0.187.0/TS7.0.2/esbuild0.28.2 ile tip kontrolü, derleme, WebGL2 render ve root dönüş durdur/başlat testi geçti. Görsel benzerlik/karakter rig'i doğrulanmadı. İlk timing testi başarısız olarak korundu.
- coordinate.py begin/run/check/finish kapılarını uygular; hafızayı okur, tek görev kilidi alır, kaynak/kapsam çatışmalarını denetler, Bubblewrap salt okunur root+araç alanları/ağsız işçi çalıştırır, regresyon olmadan finish'e izin vermez. İşçi hafıza yazamaz; koordinatör başarılı bitişte hafıza/changelog'u günceller. Diğer araç/ortak canary yazma ve ağ kaçışı engellendi. Dört araç sıralı smoke akışında çalıştı.
- setup.py varsayılan offline, idempotent ve checksum kontrollü. Mevcut kaynaklar/bağımlılıklar yeniden kurulmadı. Temiz geçici dizinde yerel kilitli cache'lerden restore ve 17 regresyon geçti. Taze internetten tüm restore yeniden yapılmadı.
- node_modules/cache/state/büyük ikililer/türetilmiş dağıtımlar/model/screenshot'lar ignore edildi. Kaynak/paket/browser/system-lib/model lock'ları ve dört lisans metni tutuldu. Npm audit iki bağımlılık ağacında 0 bilinen açık bildirdi.
- precommit_audit.py tüm Git adaylarını sır/binary/büyük dosya/hafıza/açık görev açısından tarar. Hook dosyası hazır ama .git config değiştirilmedi. Stage/commit/push yok. Canlı SCC Dashboard, Notion CRM, Vercel değişmedi; yeni abonelik/ücretli API harcaması yok.

- Koordinasyon 20261117T182450307777 / agency-agents / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182450307777.json

- Koordinasyon 20261117T182455166617 / taste-skill / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182455166617.json

- Koordinasyon 20261117T182459028383 / impeccable / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182459028383.json

- Koordinasyon 20261117T182502677805 / img2threejs / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182502677805.json

- Koordinasyon 20261117T182605460410 / agency-agents / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182605460410.json

- Koordinasyon 20261117T182614111621 / taste-skill / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182614111621.json

- Koordinasyon 20261117T182617985265 / impeccable / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182617985265.json

- Koordinasyon 20261117T182621685740 / img2threejs / complete: Offline registered smoke and core regressions passed; model invocation not tested. Kanıt: tools/reports/coordination/20261117T182621685740.json

- Phase 2 son kapsam doğrulaması: koordinatörün apply kapısı yalnız atanmış örnek dizinine metin önerisi uygular; yabancı araç yazması reddedildi. Uygulama önceki çalışma kanıtını siler. Test sonrası dosya değiştirildiğinde eski hash ile finish reddedildi; yeniden run/check zorunluluğu geçti. Üç güncel skill ayrıca yalıtılmış Codex skills/list üzerinden model çağrısı olmadan denetlendi. Son test/denetim kanıtları tools/reports/phase2 altında; hiçbir gerçek ajan başarısı iddia edilmez.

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
