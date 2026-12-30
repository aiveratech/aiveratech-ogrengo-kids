# ÖğrenGo İçerik Standardı — v1

## Amaç
ÖğrenGo içeriği; dil, seviye, hedef kitle, öğrenme kazanımı, kurs, ünite, ders ve etkinlik katmanlarıyla yönetilir. Yaş grubu ile CEFR seviyesi birbirinin yerine kullanılmaz: CEFR dil yeterliğini, hedef yaş bandı ise anlatım ve etkinlik tasarımını belirler.

## İlk pilot
- Dil: İngilizce (öğretim dili/açıklama: Türkçe)
- Seviye: Pre-A1 çekirdek; A1'e geçiş için isteğe bağlı genişletme
- Ünite: Colors / Renkler
- Durum: draft; insan editör onayı olmadan yayımlanamaz.
- Hedef yaş bantları: 3–5, 6–8, 9–12, 13–17, 18+ (18+ içinde yetişkin ve ileri yaş kullanıcılar için erişilebilir sunum).

## İçerik ilkeleri
1. Her ders ölçülebilir öğrenme kazanımlarıyla başlar.
2. Her kelime kaydı İngilizce biçim, Türkçe anlam, IPA telaffuzu, seçilmiş İngilizce varyantı (en-US/en-GB) ve bağlam örneği taşır.
3. Pre-A1'de tek kelime/kalıp, tekrar, görsel destek ve tanıdık bağlam önceliklidir. Daha uzun cümle üretimi A1'e geçiş etkinliği olarak etiketlenir.
4. Aynı kazanım farklı yaş bantlarında farklı görsel, metin uzunluğu, yönerge ve bağlamla sunulur; yaş bandı CEFR seviyesini otomatik değiştirmez.
5. Dinleme etkinliklerinde ses dosyası yoksa metin yalnızca kayıt senaryosudur; gerçek ses varmış gibi gösterilmez.
6. Renk temelli etkinliklerde renk tek başına doğru cevabı kodlamaz; metin etiketi, şekil/desen veya ses gibi renk dışı ipuçları da sağlanır. Görsel varlıklar alternatif metin gerektirir.
7. Her kapalı uçlu sorunun tek doğrulanabilir cevabı bulunur. Açık uçlu konuşma/yazma görevleri rubrikle değerlendirilir.
8. İçerik taslağı otomatik olarak yayımlanmaz. Dil, pedagojik uygunluk, yaş uygunluğu, cevap anahtarı ve kaynak kontrolleri tamamlanır.
9. Öğrenci ilerlemesiyle ilişkili kayıtlar silinmez; içerik kaldırma işlemi arşivleme/yeni sürüm mantığıyla yapılır.

## Zorunlu içerik alanları
- content_id, language_code, cefr_level, audience_band, pronunciation_variant, accessibility
- title, summary, learning_objectives
- vocabulary (term, translation, pronunciation, example)
- lesson_steps (stage, instruction, learner_action, feedback)
- activities (type, prompt, options, answer_key veya rubric, explanation)
- assessment (mastery_criteria, retry_guidance)
- provenance (framework_reference, editorial_status, revision)

## Yayın kapıları
- Dil doğruluğu: pass
- CEFR ve kazanım uyumu: pass
- Yaş uygunluğu ve erişilebilirlik: pass
- Cevap anahtarı/rubrik doğruluğu: pass
- Kaynak/lisans kontrolü: pass
- Editör onayı: required

## Referans çerçevesi
CEFR, müfredat ve ölçme materyali tasarlamak için ortak bir referans çerçevesidir; belirli bir öğretim yöntemini zorunlu kılmaz. Pre-A1 tanımlayıcıları çok sınırlı kelime ve temel ifadelerle basit bilgi verme düzeyini kapsar. Renkleri tanıma ve basit renk sorularını yanıtlama, CEFR A1 tanımlayıcılarında açıkça yer alır. Bu nedenle pilot, renk kelimelerini görsel destekle tanıma/ayırt etme hedefini Pre-A1 çekirdeğine; “What color is it? — It is red.” gibi tam soru-cevap kalıbını A1'e geçiş hedefi olarak ayırır.

Kaynaklar:
- Council of Europe, CEFR descriptors search: https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors-search
- Council of Europe, CEFR framework (non-prescriptive): https://www.coe.int/en/web/common-european-framework-reference-languages/introduction-and-context
- Council of Europe, CEFR Companion Volume (2020): https://rm.coe.int/cefr-companion-volume-with-new-descriptors-2020/16809ea0d4

## Sürüm notu
v1 — İlk pilot standardı. Bu doküman mimari taslaktır; mevcut canlı veritabanı şemasına uygulanmış bir migration değildir.
