# SCC araç durum raporu

Güncel Phase 2 sonuçları: [PHASE2_REPORT_TR.md](PHASE2_REPORT_TR.md). Aşağıdaki ilk aşama kayıtları tarihsel kanıt olarak korunmuştur.

## Ayrı kurulum denetimi — 2026-11-17

Bu bölüm önceki kurulum özeti için güncel doğrulama ve sınırlandırmadır. Ek ücret/API/model çağrısı oluşturulmadı; canlı SCC, Notion ve Vercel sistemlerine erişilmedi.

| Araç | Doğrulanan sürüm | Yeniden çalışma testi | Codex entegrasyonu | SCC için fiilî hazırlık |
|---|---|---|---|---|
| Agency Agents | Commit 8ae6164602c9; MIT | 283 TOML dosyası geçerli; kaynak commit eşleşiyor ve temiz | .codex/agents bağlantısı mevcut; gerçek custom-agent keşfi/çağrısı doğrulanmadı. skills/list bu tip ajanı ölçmez. Yerel prompt dökümünde seçili rol adları görülmedi; bu tek başına keşif başarısızlığı kanıtı değildir. | Manuel rol referansı olarak kullanılabilir; otomatik ajan entegrasyonunu hazır saymıyoruz. |
| Taste Skill | 2.5.1, f6b76575f949; MIT | Temiz örnek çıkış 0, hatalı örnek çıkış 1; YAML geçerli | Yalıtılmış yerel Codex skills/list içinde etkin ve errors boş | Yerel metin denetimi hazır. Tam tasarım/checker/gate akışı tarayıcı bulunmadığı için doğrulanmadı. |
| Impeccable | Skill 4.9.2; motor 0.1.25, d41d9860b009; Apache-2.0 | SHA-256 ve engine-probe geçti; temiz detect 0, resmî pozitif fixture 2 | Skill keşfi geçti. Varsayılan launcher için motor/PATH/cache bulunmuyor; ağsız probe 127. IMPECCABLE_BIN açıkça verildiğinde aynı launcher probe 0. | Doğrudan yerel statik detect hazır; Codex içinden motor kullanımı ortam değişkeniyle koşullu. Varsayılan entegrasyon tamamlanmış değildir. |
| img2threejs | Skill 2.0.1; installer 0.2.0, 0c0c49bc168e; Apache-2.0 | 23 workflow state + 6 kamera güvenliği testi geçti; YAML geçerli | Yalıtılmış yerel Codex skills/list içinde etkin ve errors boş | Python iş akışı yardımcıları hazır. Referans görsel → Three.js render/model/animasyon zinciri doğrulanmadı. |

Codex keşfi model çağrısı olmadan app-server initialize + skills/list ile yapıldı. Mevcut yönetilen Codex home salt okunur olduğundan sunucu orada başlatılamadı. Yeni geçici CODEX_HOME ile yalnızca yerel dosya keşfi test edildi; mevcut ayarlar veya güvenlik kısıtlamaları değiştirilmedi. Dolayısıyla bu sonuç mevcut yönetilen sohbetin bu skill'leri yüklediğini veya ajanların çıktı kalitesini doğrulamaz. Hiçbir thread/turn/model isteği gönderilmedi.

Impeccable için mevcut skill başlatıcısının indirilen motora yönlendirilmesi kendiliğinden yapılmamıştır. Kurulum değiştirilmedi; doğrulanan manuel yol şöyledir:

```bash
IMPECCABLE_BIN=/workspaces/scc-development/tools/profiles/impeccable/runtime/impeccable \
IMPECCABLE_HOME=/workspaces/scc-development/tools/profiles/impeccable/state \
sh tools/profiles/impeccable/.agents/skills/impeccable/scripts/impeccable engine-probe
```

Codex'i bu motorla kullanmak için aynı IMPECCABLE_BIN ve IMPECCABLE_HOME değerleri yeni profil oturumuna aktarılmalıdır. Bu şekilde model destekli kullanım ayrıca test edilmedi.

Hafıza denetimi: AGENTS.md, DEVELOPMENT_MEMORY.md ve CHANGELOG.md mevcut ve dolu; kaynak/lisans/sürüm kayıtları mevcut klonlarla tutarlı. Önceki 17/17 kontrol yalnızca tanımlı yerel kontrolleri kapsıyordu; Codex keşfi veya varsayılan Impeccable launcher testi içermiyordu. Bu eksik kapsam bu denetimde ortaya çıkarıldı ve kayıtlar buna göre güncellendi. İlk hatalı Impeccable test beklentisi tests.json içinde değiştirilmeden saklandı.

Kanıtlar: [installation-audit.json](reports/installation-audit.json), [codex-discovery.json](reports/codex-discovery.json), [impeccable-integration-audit.json](reports/impeccable-integration-audit.json), [agency-codex-audit.json](reports/agency-codex-audit.json), [verification.json](reports/verification.json). Yeniden yerel doğrulama 17/17 geçti; tam uçtan uca hazır etiketi hiçbir araca verilmedi.

İnceleme: 17 Kasım 2026 UTC. Yerel kurulum dosyaları hazırdır; Codex oturumunda yüklenme ve görsel uçtan uca davranış ayrıca doğrulanmalıdır.

| Araç / resmî kaynak | Lisans / sürüm | Kurulum ve kanıt | Açık kalan doğrulama |
|---|---|---|---|
| [Agency Agents](https://github.com/msitarzewski/agency-agents) | MIT / 8ae6164 | Ayrı profilde 283 TOML; tümü ayrıştırıldı | Codex custom agent keşfi ve çağırma |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill) | MIT / 2.5.1 / f6b7657 | design-taste-frontend bağlantısı; YAML, UTF-8, temiz/hatalı copy-lint geçti | Chrome tabanlı checker ve finish gate; Claude Stop hook Codex eşdeğeri doğrulanmadı |
| [Impeccable](https://github.com/pbakaus/impeccable) | Apache-2.0 / skill 4.9.2 / d41d986 | Skill bağlantısı; motor 0.1.25 SHA-256 eşleşti; probe ve pozitif/negatif statik tarama geçti | Codex yükleme, canlı tarayıcı, Pro özellikleri |
| [img2threejs](https://github.com/img2threejs/img2threejs) | Apache-2.0 / skill 2.0.1 / 0c0c49b | Tam kaynak bağlantısı; 23 workflow + 6 kamera güvenliği testi geçti | Referans görsel, Three.js render, model kalitesi, animasyon, dışa aktarım |

Tam commitler ve kaynak adresleri: [sources.lock.json](reports/sources.lock.json). Ham komutlar, dönüş kodları ve beklentiler: [tests.json](reports/tests.json). İki tasarım aracı birbirinden ve diğer araçlardan ayrı profillerde tutulur.

## Güvenlik incelemesi

İnceleme kurulum yüzeyi, skill girişleri, kaynak aramaları ve çalıştırılan bileşenlere odaklandı; tüm deponun veya yayın ikilisinin bağımsız güvenlik denetimi değildir. Kaynak örüntü kayıtları reports/security-patterns.txt ve reports/browser-security-patterns.txt altındadır. Bir örüntü eşleşmesi tek başına açık anlamına gelmez.

- Agency: scripts/convert.sh ve lib.sh okundu. Dönüştürücü çıktısını temizleyebildiğinden sadece yeni profil generated dizinine yönlendirildi. install.sh varsayılan olarak kullanıcı konfigürasyonlarına yazar; çalıştırılmadı. Üretilen rol talimatları topluca çalıştırılmadı; 283 rolün anlamsal güvenliği bütünüyle onaylanmış değildir.
- Taste: install.sh kullanıcı .claude/.codex alanlarına bağlantı oluşturur ve kaldırma yolları içerir; çalıştırılmadı. Skill içindeki Claude Stop hook otomatik Codex hook desteğinin kanıtı sayılmadı. start/photos betikleri dosya ve geçmiş yazabilir, resim/font servislerine ağ isteği yapabilir ve ffmpeg çağırabilir. Testler salt yerel copy-lint ve metin kontrolüyle sınırlandı. Üçüncü taraf fotoğraf/font lisansları proje MIT lisansından ayrıdır; kullanımda atıf koşulları ayrıca kontrol edilmelidir.
- Impeccable: launcher kaynakları incelendi; ilk çalıştırmada motor indirebilir, kullanıcı cache/PATH ikililerini kullanabilir. İncelenen release motoru doğrudan indirildi ve sabit kaynak manifestindeki f48aca43294a9ba1ea3eb7b1d0a0b2d595c480e8c65003e410247b9884820ddd SHA-256 değeriyle doğrulandı. Bu, yayıncının manifestine göre bütünlük kontrolüdür; bağımsız imza veya yeniden üretilebilir build doğrulaması değildir. crates/browser/src/lib.rs, CI doluyken --no-sandbox/--disable-setuid-sandbox ekler; bu yol çalıştırılmadı. Hesap girişi sonrası scan/health yükleme kodu ve ücretli Pro yolları vardır; login, health, roll veya Pro kullanılmadı. Statik yerel detect ücretsiz motor yolunda test edildi.
- img2threejs: bin/img2threejs.mjs git alt süreçleri, en son release çözümleme, kullanıcı cache ve sembolik bağlantı yönetimi içerir. Çalıştırılmadı; sabit klondan manuel profil bağlantısı kullanıldı. forge/requirements.txt standard library dışında Python bağımlılığı istemez. Çıktı üretimi dosya yazar; render/derleme için Node/Three.js ve tarayıcı gerekebilir. Ayrı domain/harness/plugin yüklemeleri bu kurulum kapsamında değildir.

Lisans metinleri sources/<araç>/LICENSE altında tutulur. Dağıtımda MIT telif/izin metinleri ve Apache-2.0 lisans/varsa NOTICE koşulları korunmalıdır. Hiçbir güvenlik kısıtlaması kapatılmadı. SCC, Notion ve Vercel projelerinde değişiklik yapılmadı; yeni abonelik veya API satın alınmadı.

## Kullanım

Çalışma alanı kökünden, yalnızca seçilen profil için yeni Codex oturumu başlatın:

```bash
codex -C tools/profiles/taste-skill
codex -C tools/profiles/impeccable
codex -C tools/profiles/img2threejs
codex -C tools/profiles/agency-agents
```

Bu komutlar alternatiflerdir; tek seferde birini seçin. Profillerde sadece test veya yeni örnek dosyaları üretin. Mevcut SCC projelerine taşıma yapılmadı. Skill dosyaları sonraki yeni oturumda keşfedilmeye hazırdır; bu mevcut oturumda yüklendikleri iddia edilmez. Model kullanılan oturum mevcut hesabın kullanım kotasını tüketebilir; burada böyle bir test başlatılmadı.

Yerel ve API gerektirmeyen örnekler:

```bash
node tools/profiles/taste-skill/.agents/skills/design-taste-frontend/scripts/copy-lint.mjs tools/tests/copy-clean.html --json
tools/profiles/impeccable/runtime/impeccable detect tools/tests/copy-clean.html --json --no-config
python3 tools/profiles/img2threejs/.agents/skills/img2threejs/forge/state.py init --help
python3 tools/verify.py
```

## Alternatif entegrasyonlar ve eksikler

Dördünün de upstream kaynakları Codex formatını destekler; tamamen Codex uyumsuz bir araç bulunmadı. Ancak bu ortamda bazı özellikler eksiktir:

- Custom agent keşfi desteklenmeyen Codex sürümünde Agency Markdown rollerinden birini açıkça bağlam olarak okutun; otomatik delegasyon başlatmayın.
- Skill otomatik keşfi çalışmazsa ilgili profil altındaki SKILL.md dosyasını açıkça referans verin ve betikleri manuel çağırın. Genel kullanıcı konfigürasyonunu değiştirmeniz gerekmez.
- Taste için Claude Stop hook yerine copy-lint manuel çalışır; gerçek gate/checker tarayıcısız geçerli sayılmaz. Sandbox destekli Chrome bulunan ayrı bir yerel ortamda test edilebilir; --no-sandbox kullanmayın.
- Impeccable tarayıcı/CI yolu yerine yerel dosya detect entegrasyonu kullanılabilir. CI doluyken upstream tarayıcı davranışı kullanıcı kuralına aykırıdır; bu yol etkinleştirilmedi.
- img2threejs generic/character Python iş akışı bağımsız kullanılabilir. Tam görsel test için sentetik referans, ayrı Three.js örneği ve sandbox açık tarayıcı gerekir; eksik domain pluginleri yerine generic sessizce ikame edilmemelidir.

## Test sonucu yorumu

reports/tests.json içindeki ilk impeccable-static kontrolü başarısızdır: Taste metin örneğinin Impeccable tarafından da yakalanacağı varsayımı yanlıştı. Kayıt korunmuştur. Resmî typography-should-flag.html ile impeccable-positive çıkış 2 ve bulgular; temiz HTML ile impeccable-clean çıkış 0 ve boş sonuç doğrulandı. Bu yeni kontroller ilk kaydı başarılıya çevirmemiştir.

## Yeniden hazırlama ve güncelleme

Mevcut kurulum kaynak klonlarına bağlıdır. tools/sources ve tools/profiles dizinlerini birlikte koruyun. Kaynakları yeniden edinmek için sources.lock.json içindeki tam URL ve commitleri kullanın; önce yeni ayrı dizinde git clone, ardından git checkout --detach <tam-commit> yapın. Agency dönüşümü: bash tools/sources/agency-agents/scripts/convert.sh --tool codex --out <yeni-profil>/generated. Diğer üç profil .agents/skills altında ilgili sources dizinlerine göreli symlink içerir. İmpeccable motor adresi https://github.com/pbakaus/impeccable/releases/download/engine-v0.1.25/impeccable-linux-x64; çalıştırmadan önce kaydedilen SHA-256 ile karşılaştırın. İndirmede ağ izni gerekiyorsa normal onay mekanizmasını kullanın. Güncelleme sonrası inceleme ve testleri yenileyin; bu rapor yeni sürümler için geçerli değildir.

Codex format dayanakları: [skills](https://developers.openai.com/codex/skills/) ve [subagents](https://developers.openai.com/codex/subagents/); ayrıca her resmî klonun README/SKILL ve entegrasyon dosyaları incelendi.

Son tekrar doğrulama: `python3 tools/verify.py` çıkış 0; 17 kontrol geçti. Ayrıntılar reports/verification.json içinde. İlk denemenin başarısız beklentisi reports/tests.json içinde korunur. Yeniden doğrulama tarayıcı veya Codex ajan oturumu başlatmaz. Kaynak klonları, indirilen motor ve motor durum dizini tools/.gitignore ile sürüm kontrolü dışında tutulur; yalnız Git checkout aktarıldığında bu yerel dosyalar yeniden edinilmelidir.
