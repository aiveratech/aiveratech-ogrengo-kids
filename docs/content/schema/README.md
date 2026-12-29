# ÖğrenGo Canonical Content Contract v1

## Status
- Contract version: `1.0.0`
- Status: proposed / draft
- Canonical authoring format: JSON with `snake_case` keys
- Runtime integration: not implemented
- Approval/publication: not approved

Normative schema: `docs/content/schema/ogrengo-content-unit-v1.schema.json`

## Design decisions
1. Pilot content is authored and reviewed against this versioned JSON Schema. Runtime TypeScript is reached only through a validated adapter.
2. Raw JSON must not be cast directly to `ExerciseItem`. Parse, validate, transform, and report structured errors.
3. `age_band` (3–5, 6–8, 9–12, 13–17, 18+) is pedagogical targeting. The app's broad `AgeGroup` is separate; do not collapse one into the other.
4. Asset intent is not asset existence. `required` or `planned` does not mean a file exists. Only `verified` with reachable URI and checksum may pass the production media gate.
5. Separate TTS from recorded audio. Audio has locale, transcript, asset status and explicit TTS fallback policy.
6. Accepted answers, answer keys, pair structures and weighted rubrics must survive import and be used by runtime evaluation.
7. `transcript_word_match` is not phoneme/acoustic assessment. Use `acoustic_provider` only with a connected and validated provider.
8. Child activities must not request real addresses, precise locations, private family details, photos or personal contact data. Use fictional scenes and characters.

## Canonical activity shapes
| Activity type | Required type-specific fields |
|---|---|
| multiple_choice | `options`, `answer_key` |
| word_matching | `pairs: [{left, right}]` |
| sentence_ordering | `words_to_order`, `answer_key` |
| fill_blank | `options + answer_key` or `accepted_answers` |
| listening | `audio`, `options`, `answer_key` |
| image_vocab | `image`, `options`, `answer_key` |
| translation | `accepted_answers` |
| spelling | `accepted_answers` |
| pronunciation | `display_text`, `scoring_method` |
| reading | `reading_passage`, `options`, `answer_key` |
| writing | `rubric`, `scoring_method` |
| speaking | `rubric`, `scoring_method` |

All activities also require a stable ID, bilingual prompt and explanation, and difficulty.

## Adapter mapping to current application types
| Canonical field | Current app field / handling |
|---|---|
| `id` | `ExerciseItem.id` |
| `type` | `ExerciseItem.type` after enum validation |
| `prompt.en` / `prompt.tr` | `promptEn` / `promptTr` |
| `explanation.en` / `explanation.tr` | `explanationEn` / `explanationTr` |
| `answer_key` | `answerKey` |
| `words_to_order` | `wordsToOrder` |
| `pairs` | `pairs: MatchPair[]`; object pairs only |
| `display_text` | `displayText` |
| `reading_passage` | `readingPassage` |
| `audio.transcript` | `audioText` only for explicit TTS fallback; not a recorded audio URI |
| `options` | `options` |
| `accepted_answers` | Requires evaluator extension or validated compatibility rule; never silently drop alternatives |
| `rubric` | Requires structured evaluator support; current `assessmentCriteria` string is insufficient for weighted rubrics |
| `image` | Requires asset-aware renderer support; current emoji-only special case is not a general asset renderer |
| `age_band` | Keep in content targeting metadata; do not map lossily to `AgeGroup` |

This is a target mapping, not proof that an adapter exists.

## Validation gates before runtime use
- Validate schema version and required fields.
- Reject duplicate content, objective, vocabulary, lesson-step and activity IDs within their scopes.
- Verify lesson-step activity references exist.
- Validate answer keys against options and matching pairs.
- Validate normalized accepted answers without mutating authored content.
- Verify referenced assets exist, are reachable, licensed and checksum-matched before marking `verified`.
- Validate audio locale against course pronunciation variant.
- Confirm age adaptation coverage and age-appropriate reading load/instructions.
- Run contract fixtures for all 12 activity types and negative cases.
- Require language, pedagogy and child-safeguarding editorial approval before publication.

## Known limitations / next implementation work
This PR adds the contract and design documentation only. It does not add a TypeScript adapter, runtime validator, media assets, renderer changes, database migrations, or content publication. It does not claim existing pilots validate against v1. A separate migration/compatibility report is required before converting pilots.

Next:
1. Add a runtime validator (Zod or JSON Schema validator) matching this exact contract.
2. Add typed adapter output and explicit error reporting.
3. Add fixtures for all activity types, including pair arrays, free-text fill_blank, accepted answers and media placeholders.
4. Add tests for age-band preservation and asset-status gates.
5. Run typecheck/build/CI and record actual results.
6. Migrate one pilot as a controlled proof before batch migration.
