# ÖğrenGo içerik paketi → uygulama alıştırma eşlemesi

## Kural
İçerik paketindeki `activities[].type` alanı, uygulamanın `ExerciseType` union'ındaki desteklenen değerlerden biri olmalıdır. Pedagojik etkinlik türü ayrıca `activity_pattern` alanında saklanabilir; bu alan yeni bir uygulama alıştırma türü icat etmek için kullanılamaz.

Uygulama tarafından tanımlanan türler:
- `multiple_choice`
- `word_matching`
- `sentence_ordering`
- `fill_blank`
- `listening`
- `image_vocab`
- `translation`
- `spelling`
- `pronunciation`
- `reading`
- `writing`
- `speaking`

## Alan eşlemesi

| İçerik JSON alanı | Uygulama alanı | Not |
|---|---|---|
| `id` | `id` | Sabit ve benzersiz kimlik |
| `type` | `type` | Yalnızca desteklenen ExerciseType |
| `prompt_en` | `promptEn` | İngilizce yönerge |
| `prompt_tr` | `promptTr` | Türkçe destek yönergesi |
| `audio_text_en` | `audioText` | Ses kaydı için senaryo; kayıt yoksa dinleme yayımlanmaz |
| `reading_passage` | `readingPassage` | Okuma metni |
| `options` | `options` | Çoktan seçmeli seçenekler |
| `pairs` | `pairs` | Kelime eşleştirme çiftleri |
| `words_to_order` | `wordsToOrder` | Sıralama öğeleri |
| `answer_key` | `answerKey` | Doğru cevap veya rubrik işareti |
| `explanation_en` | `explanationEn` | İngilizce geribildirim |
| `explanation_tr` | `explanationTr` | Türkçe geribildirim |
| `assessment_criteria` | `assessmentCriteria` | Açık uçlu görev ölçütü |
| `difficulty` | `difficulty` | 1–3 |

## Medya ve yayın kapıları
- `listening`: `audio_text_en` kayıt senaryosudur. Gerçek ses dosyası eklenmeden öğrenciye dinleme kaydı varmış gibi sunulamaz.
- `image_vocab`: `asset_required` ve `asset_alt_text_tr` zorunludur. Asset dosyası gerçekten teslim edilip kontrol edilene kadar yayın engellenir.
- `writing`, `speaking`, `pronunciation`: `assessment_criteria` zorunludur.
- `multiple_choice`: `answer_key`, `options` içinde bulunmalıdır.
- `word_matching`: En az iki çift gerekir.
- `sentence_ordering`: `words_to_order` gerekir.
- Tüm etkinlikler İngilizce ve Türkçe yönerge/geribildirim, cevap anahtarı veya değerlendirme ölçütü ve 1–3 zorluk değeri taşır.

## Mevcut pilotlar
- `en-pre-a1-colors-v1`
- `en-pre-a1-numbers-v1`

Bu eşleme, veri tasarımı ve kalite kontrolü içindir. Öğrenci uygulamasında Supabase'den içerik okuma entegrasyonu henüz yapılmış değildir. İçeriklerin canlı sisteme alınması ayrı bir API/adapter geliştirmesi ve editör onayı gerektirir.
