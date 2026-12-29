# Claude Local Assistant

Windows için Electron masaüstü asistanı. Yerel dosya ve klasörlerini Claude'a bağlam olarak göndererek doküman özeti, kod incelemesi, içerik karşılaştırması ve aksiyon maddeleri çıkarma gibi işler yapar.

## Özellikler

- TXT, Markdown, CSV, JSON, kaynak kodu, PDF ve DOCX dosyalarını içe aktarır.
- Ekli dosyaları Claude Sonnet veya Haiku modelleriyle analiz eder.
- Anthropic API anahtarını Electron'un işletim sistemi güvenli depolamasında saklar.
- Analizleri Markdown dosyası olarak dışa aktarır.
- Dosya başına 5 MB, dosya içeriği başına 300.000 karakter sınırı uygular.

> Dosya içeriği analiz için Anthropic API'sine gönderilir. Kullanım için Anthropic API anahtarı gerekir; API kullanımı ücretli olabilir.

## Geliştirme

Node.js kurulu bir makinede:

```bash
npm install
npm start
```

Uygulama açıldığında ayarlardan Anthropic API anahtarını ekleyin.

## Windows yükleyicisi oluşturma

```bash
npm run build
```

Yükleyici `dist/` klasörüne oluşturulur. Windows yükleyicisini Windows ortamında derlemek önerilir.