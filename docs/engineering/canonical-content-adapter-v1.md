# Canonical activity adapter v1

## Scope

`src/lib/canonical-content-adapter.ts` is a loss-aware projection from a
canonical v1 activity to the existing `ExerciseItem` shape.

It is intentionally **not**:
- a JSON Schema validator;
- a raw JSON parser;
- a migration of existing pilot JSON files;
- an integration with `LessonPlayer`;
- proof that every activity type is runnable.

Callers must validate raw input against
`docs/content/schema/ogrengo-content-unit-v1.schema.json` before calling the
adapter. The function accepts a typed canonical object and does not establish
that an untrusted object conforms to the complete JSON Schema.

## No silent data loss

The return value contains both:
- `exercise`: the legacy renderer projection;
- `source`: the original canonical activity, retained in full.

Canonical-only fields such as all accepted answers, media status and URI,
weighted rubric, scoring method, and privacy note remain available in
`source`. Do not persist or pass only `exercise` when canonical fidelity is
required.

The projection maps:
- bilingual prompt and explanation to the current English/Turkish fields;
- pair objects to `MatchPair` objects;
- ordered words, options, display text, reading passage and audio transcript;
- the answer key, or the first accepted answer as a compatibility fallback.

The first accepted answer is only a legacy projection. It does not mean the
current renderer supports all accepted answers.

## Explicit runtime limitations

The adapter returns issue codes for known gaps:
- free-text `fill_blank` activities cannot currently be answered through the
  existing selected-option path;
- multiple accepted answers are not evaluated by the current renderer;
- media that is not `verified` is not treated as production-ready;
- weighted rubrics and canonical scoring methods are retained but not consumed
  by the current renderer;
- runtime UI compatibility has not been confirmed.

For safety, `renderableByCurrentLessonPlayer` remains false while the adapter
has not been exercised in runtime contract tests. Do not use this flag as a
publication approval.

## Next gates

1. Add JSON Schema Draft 2020-12 validation using a deliberately selected and
   locked validator dependency.
2. Add tests for all 12 activity types and malformed/type-specific cases.
3. Extend the app exercise/evaluation contract so accepted answers and rubric
   semantics are consumed, not merely retained.
4. Add renderer integration tests for each activity type.
5. Only then consider a controlled single-pilot migration.

No content is published by this adapter. No database, deployment, or production
content changes are included.
