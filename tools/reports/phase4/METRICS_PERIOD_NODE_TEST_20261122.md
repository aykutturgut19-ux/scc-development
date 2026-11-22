# SCC Phase4 KPI dönem regresyonu — 22.11.2026

- İzole kaynak dalı: `fix/phase4-metrics-completed-period-20261122`
- Kod commit: `5577311a7fa73f802ed0e0b243f518ce22d3949e`
- Test commit: `509652826d9e4465de707c10376c4474e1cd1445`
- Girdi: GitHub'dan geri okunmuş `phase4/api/metrics.js` ve `tools/tests/phase4-metrics-period-regression.cjs` UTF-8 içeriği, izole yerel dizine aktarılmıştır.
- Komut: `node --test tools/tests/phase4-metrics-period-regression.cjs` (izole yerel kopya)
- Sonuç: **2 test / 2 PASS / 0 FAIL** (107.57 ms). Tamamlanmış, geçerli ve gelecekte olmayan ziyaretler; tekilleştirme; aylık toplamlar; GET dışı 405; private no-store kontrolü.
- Kapsam sınırı: sentetik upstream mock; canlı Notion mutabakatı, iframe/SSO, Vercel preview ve 4 AI araç çağrısı doğrulanmadı. Üretim veya CRM yazımı yok. Ek ücretli işlem yok.
- Başlangıç erişim kontrolü: Notion fetch OK, GitHub main recursive tree OK (`dab60d639f151a79b1418894c6c3d8255f07f924`), Vercel get_project OK (son preview `dpl_45mc4AkU8rexXvGP9xiDA2JVwPG7`, READY yalnız deployment durumu).
- Açık işler: 74 tesis gerçek müşteri eşleştirmesi; 255 kapasite kaydının kaynak doğrulaması; takvim kaynak ID eşleştirmesi; gerçek KPI semantiği; Agency Agents/Taste/Impeccable/img2threejs ürün çağrıları; korumalı preview tarayıcı testleri. Yerel Codex/Codespaces erişimi doğrulanmadı.
