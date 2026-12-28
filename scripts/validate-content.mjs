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

  for (const activity of content.activities ?? []) {
    if (!activity.prompt_tr?.trim()) fail(`activity ${activity.id ?? "(unknown)"} has no Turkish prompt.`);
    if (["multiple_choice", "two_choice"].includes(activity.type)) {
      if (!Array.isArray(activity.options) || activity.options.length < 2) fail(`activity ${activity.id} needs at least two options.`);
      if (!activity.options?.includes(activity.answer_key)) fail(`activity ${activity.id} answer_key must match one option.`);
    }
    if (["short_response", "description", "real_life_task", "recall", "classification", "tap_and_say"].includes(activity.type)) {
      if (!Array.isArray(activity.rubric) && !activity.expected_response) fail(`open response activity ${activity.id} needs a rubric or expected_response.`);
    }
    if (activity.type === "listening_script" && activity.audio_status !== "recording_required") {
      fail(`listening activity ${activity.id} must state its recording status.`);
    }
    if (activity.type === "image_identification" && !activity.asset_required) {
      fail(`image activity ${activity.id} must declare its required asset.`);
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
