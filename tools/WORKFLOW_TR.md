# SCC Phase 2 yerel çalışma akışı

Canlı SCC Dashboard, Notion CRM ve Vercel bu akışın dışındadır. Araçlar Linux x86_64 üzerinde test edilmiştir.

## Kurulumu koru / yeniden hazırla

```bash
python3 tools/setup.py
python3 tools/verify.py
python3 tools/audit_codex_roles.py
python3 tools/audit_skills.py
```

setup varsayılan olarak çevrimdışıdır; mevcut sabit kaynakları ve başarılı kurulumları tekrar indirmez. Eksik dosyada durur. Yeni bir checkout'ta yalnız açıkça ağ erişimi istendiğinde `python3 tools/setup.py --download` kullanılır. Normal araç/onay mekanizması geçerlidir. Kaynak commitleri, motor ve kütüphane checksum'ları uyuşmazsa betik mevcut dosyayı ezmez. npm lifecycle betikleri çalıştırılmaz; global npm, Codex veya apt kurulumu yapılmaz.

```bash
python3 tools/test_restore.py
```

Bu test temiz geçici dizinde, mevcut doğrulanmış Git/npm/tarayıcı önbelleklerini kullanarak türetilmiş profilleri ve modeli yeniden kurar. Yeni internet indirmesinin gelecekte erişilebilirliğini kanıtlamaz.

## Altı rol

`tools/roles/manifest.json`: scc_architect, scc_frontend, scc_security, scc_qa, scc_data ve scc_memory. Tanımlar upstream Agency Agents rollerinden SCC sınırlarına uyarlanmıştır. Hepsi read-only inceleme rolüdür; değişiklik önerisini patch olarak verir, dosya uygulamasını koordine edilen kapsam yapar.

`python3 tools/audit_codex_roles.py` yerel keşfi model kullanmadan doğrular. `python3 tools/run_codex_roles.py` yalnız ayrılmış Codex home içinde mevcut ChatGPT oturumu varsa interaktif salt okunur oturum açar; API anahtarı/provider ortamı varsa reddeder. Şu an kimlik doğrulama yoktur; gerçek ajan çalışması doğrulanmamıştır. Kimlik bilgileri genel hesaptan kopyalanmaz. Yeni abonelik/API satın alınmaz. Yeniden giriş kullanıcı hesabı üzerinden ayrıca yapılmalıdır; betik bunu otomatik yapmaz.

## Zorunlu görev kapıları

```bash
python3 tools/coordinate.py begin taste-skill --task "Yerel örnek için metin regresyonu"
python3 tools/coordinate.py run
python3 tools/coordinate.py check
python3 tools/coordinate.py finish --summary "Yerel testler geçti; kalan görsel sınırlar raporda"
```

İnceleme rolünün dosya önerisi `{"files":[{"path":"tools/examples/taste/notes.txt","content":"Yerel not\n"}]}` biçiminde tools/state altında bir JSON dosyasına yazılabilir. `python3 tools/coordinate.py apply --proposal tools/state/proposal.json` yalnız seçilen örnek kapsamına uygular. Tüm yollar ilk yazmadan önce doğrulanır; dependency/config/build dizinlerine, symlink'e veya başka araca yazma reddedilir. Her apply eski run/check kanıtını geçersiz kılar. Çalışma ve regresyon kanıtları seçili dosyaların hash'ine bağlanır; sonradan değişiklik varsa yeniden test gerekir.

Araç seçimleri: agency-agents, taste-skill, impeccable, img2threejs. Komut registry'si sırasıyla altı rol doğrulaması, temiz copy-lint, temiz statik detect ve örnek TypeScript tip kontrolünü çalıştırır. Arbitrary shell/model komutu kabul etmez. UI/render değişiklikleri için ayrıca aşağıdaki tarayıcı testleri gerekir; tek smoke testi tüm ürün kalitesini kanıtlamaz.

`begin`, üç hafıza dosyasının tamamını okur; son regresyonları, kaynak sürümlerini ve açık görev çakışmasını denetler. `run` Bubblewrap kullanıcı/PID/ağ namespace'leriyle sistemi salt okunur yapar, ortam değişkenlerini temizler, hesap dizinlerini gizler. Sadece seçili örnek (`tools/examples/taste` gibi), kendi artifact/work alanı ve gerekiyorsa Impeccable state alanı yazılabilir. Diğer kaynaklar, profiller, raporlar ve hafıza işçiye salt okunurdur. Paylaşılan `tools/tests` girdileri de salt okunurdur. Bubblewrap kurulamazsa yalıtımsız çalışmaya dönmez.

`check` kapsam dışı dosya değişikliklerini kontrol eder ve 17 temel regresyonu çalıştırır. `finish` başarılı run/check olmadan geçmez; DEVELOPMENT_MEMORY.md ve CHANGELOG.md dosyalarını zorunlu olarak günceller, görevi arşivler. Süreçte bir sorun varsa `abort --summary "gerekçe"` başarı iddia etmeden kaydeder. Açık görevi elle silmeyin. Yeni geliştirme bu kapılardan geçmelidir; bu mekanizma yönetici yetkili bir kullanıcının elle yaptığı her işlemi küresel olarak engellediği iddiasında değildir.

```bash
python3 tools/test_coordination.py
python3 tools/test_workflow_gates.py
```

Bu testler Bubblewrap/namespace kullanır. Yönetilen araç sandbox'ı engellerse normal izinli çalıştırma gerekir; güvenlik bayraklarını kapatmayın. Koordinasyon testleri diğer aracın test canary'sine ve ortak canary'ye yazmanın, dış ağa çıkmanın, ikinci görevi açmanın ve regresyonsuz finish'in engellendiğini doğrular.

## Tasarım ve render kontrolleri

```bash
python3 tools/browser/test-guard.py
python3 tools/browser/test-taste.py
python3 tools/browser/test-taste-full.py
node tools/browser/test-visual.mjs
python3 tools/browser/test-impeccable.py
npm run typecheck --prefix tools/examples/img2threejs
npm run build --prefix tools/examples/img2threejs
node tools/browser/test-three.mjs
```

Bunlar yalnız yerel loopback sunucuları ve sentetik sayfaları kullanır. Tarayıcı çalıştırması yönetilen ortamda izin gerektirebilir. `chrome-safe`, unsafe SwiftShader opt-in bayrağını kaldırır; no-sandbox, sertifika ve web güvenliğini kapatan bayrakları reddeder. Sabit Chromium hash'ini doğrular. Chromium'un kendi sandbox'ı açık kalır. Varsayılan Playwright chromiumSandbox=false yolunu kullanmayın.

Impeccable skill'i kendi profilindeki kopyadır; scripts/bin/linux-x64/impeccable bağlantısı doğrulanmış runtime'a gider. IMPECCABLE_BIN gerekmez. Login/Pro/roll/health kullanılmaz. CI'nin tarayıcı sandbox'ını kapatan upstream yolu güvenli wrapper tarafından reddedilir.

Taste consistency ve layout için çıkış 1, tasarım bulgusu demektir; araç arızası veya sayfanın onaylandığı anlamına gelmez. img2threejs örneği resmî conformance spec'inin varsayılan blockout geçişidir. Root dönüş animasyonu test edilir; görsel benzerlik, fotogrametri, karakter rig'i veya tüm üretim hattı doğrulanmaz.

## GitHub öncesi

```bash
python3 tools/test_precommit_audit.py
python3 tools/precommit_audit.py
```

Audit tüm tracked ve Git'e aday untracked dosyaları tarar; secret değerlerini çıktıya yazmaz. Sır dosyaları, bağımlılıklar, cache, büyük ikililer, türetilen dağıtımlar ve ekran görüntüleri ignore edilir. Paket/source lock'ları, özgün test kodu, roller ve metin kanıtları sürüm kontrolüne uygundur. Heuristik tarama güvenlik sertifikasyonu değildir.

`.githooks/pre-commit` hazırdır; bu çalışma .git ayarını değiştirmediği için kalıcı olarak etkinleştirilmemiştir. Gelecekte kullanıcı tarafından başlatılan commit'te `git -c core.hooksPath=.githooks commit` aynı kapıyı kullanabilir. Burada stage, commit veya push yapılmamıştır.

## Kalıcı commit kapısı

Kod veya lock değişikliğinden sonra `python3 tools/run_validation.py` çalıştırın. Bu paket güvenlik negatif testlerini, dört araç koordinasyonunu, izolasyonu, restore ve tarayıcı/3B regresyonlarını yeniden üretir. Kaynak ve kanıt hashleri eşleşmeden audit geçmez. Ardından `python3 tools/precommit_audit.py`, stage ve normal commit sırasını kullanın. Etkin `.githooks/pre-commit` artık `--staged` ile gerçek index bloblarını tarar, index/çalışma ağacı farkını reddeder ve dosya yazmaz. `core.hooksPath=.githooks` bu depoda etkindir; yeni checkout'ta ayrıca etkinleştirilmelidir. İçerik manifestleri değiştirilmiş bir kurulumdan otomatik yenilenmez.
