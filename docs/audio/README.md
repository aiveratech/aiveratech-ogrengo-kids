# ÖğrenGo Kids — Listening Audio Production v1

## Current verified state

- Four listening exercises were found in the connected Kids Supabase project.
- All four currently contain transcript text only; none has a verified audio object, Storage URI, or SHA-256 checksum.
- The project currently has no Storage bucket and no Storage object policies for curriculum audio.
- This document is a production plan. It does not claim that any audio file exists or has been approved.

## First-batch editorial inventory

The machine-readable source of truth is [listening-assets-v1.json](./listening-assets-v1.json).

| Exercise | Level | Approved / planned script | Production status |
|---|---|---|---|
| Hello & Everyday Words | Pre-A1 | Hello! This is my book. | Planned |
| Spelling & Vowel Sounds | A1 | Sound. | Script aligned for word recognition; recording and audio QA pending |
| Rooms & Furniture | A1 | There is a chair by the desk. | Planned |
| Finding Your Way | A1 | Go straight for two blocks and turn left. | Planned |

### A1 “sound” editorial decision

The content owner selected **spoken-word recognition**, not spelling, for this activity. The approved content direction is:

- Instruction: “Listen and choose the word you hear.” / “Dinle ve duyduğun kelimeyi seç.”
- Recording transcript: “Sound.”
- Correct answer: “sound”
- Distractors: “round” and “sand”

The previous transcript “Please spell the word sound.” has been removed because it revealed the answer and conflicted with the task. The three short options provide useful contrasts: “round” shares the final /aʊnd/ sound but begins with /r/; “sand” shares the initial /s/ but has a different vowel. The script is aligned for recording review; final language/pedagogy sign-off, recording, and audio QA are still pending. The corresponding Supabase update is staged in migration `005_align_a1_sound_word_recognition.sql` and has **not** been applied to the connected database.

## Recording direction

- Use one consistent adult native-English narrator profile for this first batch: warm, clear, child-friendly, neutral US English.
- Do not imitate a child voice. Avoid exaggerated character acting, cartoon effects, background music, and sound effects.
- Preserve natural connected speech. Do not insert pauses between every word.
- The teacher persona selected in the app is separate from this fixed assessment recording. Do not imply the selected teacher is speaking unless the asset is actually recorded in that teacher's approved voice.
- Keep the transcript byte-for-byte aligned with the approved canonical transcript, including punctuation and contractions.

## Master and delivery files

- Preserve an archival master: WAV, PCM 24-bit, 48 kHz, mono.
- Deliver the app asset: MP3, 128 kbps CBR, 44.1 kHz, mono.
- Target integrated loudness: -16 LUFS; true peak no higher than -1 dBTP.
- Leave a short, clean lead-in and tail (approximately 150–250 ms and 250–400 ms respectively).
- No clipping, hiss, clicks, abrupt cuts, or excessive silence.
- Store a SHA-256 checksum for the exact delivered MP3 bytes, not for the WAV master.

## Release gate — all must pass

1. Language editor approves transcript, grammar, vocabulary, accent, and pronunciation.
2. Pedagogy reviewer confirms the stimulus actually measures the stated listening objective and does not reveal the answer.
3. Audio reviewer listens to the final MP3 on headphones and a phone speaker; confirms clarity, level, pacing, and clean boundaries.
4. Technical pipeline verifies HTTP success, audio MIME type, byte length, and SHA-256 against the delivered file.
5. Canonical content stores `status: "verified"`, the final HTTPS URI, locale, transcript, and 64-character SHA-256 checksum.
6. Student UI reports “Verified audio recording” only after playback ends successfully. If the file fails, TTS is used only when `tts_fallback: true`.
7. Android playback is tested for first play, replay, interruption, screen/navigation changes, and network failure.

## Storage proposal — not yet provisioned

Proposed bucket ID: `ogrengo-learning-audio`.

Curriculum recordings are non-personalized learning assets. A public-read bucket can be appropriate if every object in it is intended for every learner. Do not put student recordings, personal data, or unpublished/private material in this bucket. Upload, list, overwrite, and delete operations must remain restricted to trusted content-publishing roles. Do not add broad client-side listing or upload policies.

No bucket, policy, upload, database change, or production deployment is part of this PR. Provisioning should be a separately reviewed change after the audio release workflow and access model are agreed.
