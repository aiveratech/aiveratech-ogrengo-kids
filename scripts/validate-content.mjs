import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const root = join(process.cwd(), "docs", "content", "pilots");
const errors = [];
const files = (await readdir(root)).filter((name) => name.endsWith(".json")).sort();

if (files.length === 0) {
  errors.push("No content pilot JSON files found.");
}

for (const file of files) {
  const path = join(root, file);
  let content;
  try {
    content = JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    errors.push(`${file}: invalid JSON (${error.message})`);
    continue;
  }

  const fail = (message) => errors.push(`${file}: ${message}`);
  const required = ["content_id", "language_code", "cefr_level", "status", "title", "learning_objectives", "vocabulary", "lesson_steps", "audience_bands", "activities", "assessment", "provenance", "pronunciation_variant", "accessibility"];
  for (const key of required) {
    if (!(key in content)) fail(`missing required field "${key}"`);
  }

  if (content.status !== "draft") fail('pilot content must remain status "draft" until editorial approval.');
  if (!Array.isArray(content.audience_bands) || content.audience_bands.length === 0) fail("audience_bands must be a non-empty array.");
  if (!Array.isArray(content.learning_objectives) || content.learning_objectives.length === 0) fail("at least one measurable learning objective is required.");
  if (!Array.isArray(content.vocabulary) || content.vocabulary.length === 0) fail("vocabulary must be a non-empty array.");
  if (!Array.isArray(content.lesson_steps) || content.lesson_steps.length === 0) fail("lesson_steps must be a non-empty array.");
  if (!Array.isArray(content.activities) || content.activities.length < 5) fail("at least five activities are required.");

  const terms = (content.vocabulary ?? []).map((item) => item.term?.trim().toLocaleLowerCase("en"));
  if (terms.some((term) => !term)) fail("every vocabulary item must have a term.");
  if (new Set(terms).size !== terms.length) fail("duplicate vocabulary terms found.");
  for (const item of content.vocabulary ?? []) {
    if (!item.translation_tr?.trim()) fail(`vocabulary "${item.term}" has no Turkish translation.`);
    if (!item.ipa?.trim()) fail(`vocabulary "${item.term}" has no IPA pronunciation.`);
    if (!item.example_en?.trim()) fail(`vocabulary "${item.term}" has no English example.`);
  }
  if (!/^(en-US|en-GB)$/.test(content.pronunciation_variant ?? "")) {
    fail('pronunciation_variant must explicitly be "en-US" or "en-GB".');
  }
  if (content.accessibility?.color_independent_cues !== true) {
    fail("color-dependent content must provide non-color cues.");
  }
  if (content.accessibility?.asset_alt_text_required !== true) {
    fail("visual assets must require alternative text.");
  }

  const activityIds = (content.activities ?? []).map((item) => item.id);
  if (activityIds.some((id) => !id)) fail("every activity must have a stable id.");
  if (new Set(activityIds).size !== activityIds.length) fail("duplicate activity ids found.");

  const supportedExerciseTypes = new Set([
    "multiple_choice", "word_matching", "sentence_ordering", "fill_blank",
    "listening", "image_vocab", "translation", "spelling", "pronunciation",
    "reading", "writing", "speaking"
  ]);
  for (const activity of content.activities ?? []) {
    const label = activity.id ?? "(unknown)";
    if (!supportedExerciseTypes.has(activity.type)) fail(`activity ${label} uses unsupported app exercise type "${activity.type}".`);
    if (!activity.prompt_tr?.trim()) fail(`activity ${label} has no Turkish prompt.`);
    if (!activity.prompt_en?.trim()) fail(`activity ${label} has no English prompt.`);
    if (!activity.answer_key?.toString().trim()) fail(`activity ${label} has no answer_key or rubric marker.`);
    if (!activity.explanation_en?.trim() || !activity.explanation_tr?.trim()) fail(`activity ${label} needs bilingual feedback.`);
    if (![1, 2, 3].includes(activity.difficulty)) fail(`activity ${label} difficulty must be 1, 2, or 3.`);

    if (activity.type === "multiple_choice") {
      if (!Array.isArray(activity.options) || activity.options.length < 2) fail(`activity ${label} needs at least two options.`);
      if (!activity.options?.includes(activity.answer_key)) fail(`activity ${label} answer_key must match one option.`);
    }
    if (activity.type === "word_matching" && (!Array.isArray(activity.pairs) || activity.pairs.length < 2)) {
      fail(`activity ${label} needs at least two matching pairs.`);
    }
    if (activity.type === "sentence_ordering" && (!Array.isArray(activity.words_to_order) || activity.words_to_order.length < 2)) {
      fail(`activity ${label} needs words_to_order.`);
    }
    if (["writing", "speaking", "pronunciation"].includes(activity.type) && !activity.assessment_criteria?.trim()) {
      fail(`open response activity ${label} needs assessment_criteria.`);
    }
    if (activity.type === "listening" && (!activity.audio_text_en?.trim() || activity.audio_status !== "recording_required")) {
      fail(`listening activity ${label} needs audio_text_en and recording status.`);
    }
    if (activity.type === "image_vocab" && (!activity.asset_required || !activity.asset_alt_text_tr?.trim())) {
      fail(`image activity ${label} needs an asset and Turkish alternative text.`);
    }
    if (activity.type === "reading" && !activity.reading_passage?.trim()) {
      fail(`reading activity ${label} needs a reading_passage.`);
    }
  }

  if (!content.provenance?.framework_reference || !Array.isArray(content.provenance?.sources) || content.provenance.sources.length === 0) {
    fail("provenance must include a framework reference and at least one source.");
  }
  console.log(`Checked ${file}: ${content.vocabulary?.length ?? 0} vocabulary, ${content.activities?.length ?? 0} activities.`);
}

if (errors.length) {
  console.error("\nContent validation failed:");
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`\nContent validation passed for ${files.length} pilot file(s).`);
}
