## 24 Kasım 2026 — Onaylı birleşik SCC mimarisi

Şema 1: SCC Ana Yönetici → GitHub görev kuyruğu → Open SWE → OpenHands → Pullfrog → Playwright ve GitHub Actions → Vercel izole önizleme → Notion ortak hafıza. Araçlar görevlerine göre koordineli kullanılacak; gereksiz tekrar yok.

Şema 2: Gemini, Groq, OpenRouter, Cerebras, Mistral, NVIDIA, Cloudflare, HuggingFace ve diğer modeller → FreeLLMAPI ortak model havuzu ve kota geçişi → Open SWE, OpenHands, Codex/Aider, Pullfrog, SCC AI Analist, SCC AI Agent. Sağlayıcıların ücretsizliği, güvenliği ve uyumluluğu doğrulanmadan etkinleştirilmez.

İki şema tek mimaridir; mevcut 20 araç kapsamı korunur. İlk gerçek ürün görevi fabrika kartlarında son ziyaret, deneme, numune, tedarikçi, dozaj ve kapasite eşleştirmesi. Plus bağımsızlığı, sıfır ek maliyet, gizlilik, izole dal ve önizleme zorunlu.

Kanıt: [OpenRouter sıfır maliyet API testi](https://github.com/aykutturgut19-ux/scc-development/actions/runs/45412709707); [Pullfrog ücretsiz model pilotu](https://github.com/aykutturgut19-ux/scc-development/actions/runs/45416932980). Gerçek kaynak kodu değişikliği, ortak router ve uçtan uca koordinasyon henüz doğrulanmadı.