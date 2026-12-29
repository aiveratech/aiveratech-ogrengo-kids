-- ÖğrenGo Kids: Align A1 sound listening item with spoken-word recognition.
-- Safe to apply only when the expected lesson/exercise/options are present.
-- This migration updates one existing exercise; it does not create audio files or Storage objects.

DO $$
DECLARE
  v_lesson_id UUID;
  v_exercise_id UUID;
  v_exercise_count INTEGER;
  v_option_count INTEGER;
  v_distinct_option_count INTEGER;
  v_expected_option_count INTEGER;
  v_updated_count INTEGER;
BEGIN
  SELECT id
    INTO v_lesson_id
    FROM public.lessons
   WHERE slug = 'l_a1_1_1';

  IF v_lesson_id IS NULL THEN
    RAISE EXCEPTION 'Expected lesson l_a1_1_1 was not found; refusing to update content.';
  END IF;

  SELECT COUNT(*)
    INTO v_exercise_count
    FROM public.exercises
   WHERE lesson_id = v_lesson_id
     AND exercise_order = 3
     AND exercise_type = 'listening'
     AND answer_key = 'sound';

  IF v_exercise_count <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one A1 sound listening exercise; found %.', v_exercise_count;
  END IF;

  SELECT id
    INTO v_exercise_id
    FROM public.exercises
   WHERE lesson_id = v_lesson_id
     AND exercise_order = 3
     AND exercise_type = 'listening'
     AND answer_key = 'sound';

  SELECT COUNT(*), COUNT(DISTINCT label),
         COUNT(*) FILTER (WHERE label IN ('sound', 'round', 'sand'))
    INTO v_option_count, v_distinct_option_count, v_expected_option_count
    FROM public.exercise_options
   WHERE exercise_id = v_exercise_id;

  IF v_option_count <> 3 OR v_distinct_option_count <> 3 OR v_expected_option_count <> 3 THEN
    RAISE EXCEPTION 'Expected exactly three distinct options (sound, round, sand); found % rows, % distinct labels, and % expected labels.',
      v_option_count, v_distinct_option_count, v_expected_option_count;
  END IF;

  UPDATE public.exercises
     SET prompt_en = 'Listen and choose the word you hear.',
         prompt_tr = 'Dinle ve duyduğun kelimeyi seç.',
         answer_key = 'sound',
         explanation_en = 'Listen for the /s/ sound at the beginning and the "ou" sound in the middle.',
         explanation_tr = 'Kelimenin başındaki /s/ sesine ve ortasındaki "ou" sesine dikkat et.',
         assessment_criteria = jsonb_set(
           COALESCE(assessment_criteria, '{}'::jsonb),
           '{audioText}',
           to_jsonb('Sound.'::text),
           TRUE
         ),
         updated_at = NOW()
   WHERE id = v_exercise_id
     AND exercise_type = 'listening';

  GET DIAGNOSTICS v_updated_count = ROW_COUNT;
  IF v_updated_count <> 1 THEN
    RAISE EXCEPTION 'Expected to update exactly one exercise; updated %.', v_updated_count;
  END IF;

  -- Preserve the three existing choices, but explicitly enforce the answer mapping.
  UPDATE public.exercise_options
     SET is_correct = (label = 'sound')
   WHERE exercise_id = v_exercise_id
     AND label IN ('sound', 'round', 'sand');

  IF (SELECT COUNT(*) FROM public.exercise_options
       WHERE exercise_id = v_exercise_id
         AND label IN ('sound', 'round', 'sand')
         AND is_correct) <> 1 THEN
    RAISE EXCEPTION 'Expected exactly one correct answer (sound) after update.';
  END IF;
END $$;
