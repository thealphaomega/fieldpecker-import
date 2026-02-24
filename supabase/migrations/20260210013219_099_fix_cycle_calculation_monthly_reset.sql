/*
  # Fix Cycle Calculation to Reset Monthly

  1. Problem
    - Cycle numbers were being calculated across ALL time for a customer+form combination
    - January forms got cycles 1, 2
    - February forms continued from where January left off (3, 4, 5...)
    - Expected: Cycles should reset to 1 at the start of each month

  2. Solution
    - Update submit_form function to only count submissions from the current month
    - Recalculate all February 2026 submissions to have correct monthly cycle numbers
    - Cycle 1 = first submission in a month for that customer+form
    - Cycle 2 = second submission in same month, etc.

  3. Impact
    - New submissions will get correct monthly cycle numbers
    - Existing February submissions will be renumbered correctly
*/

-- Step 1: Fix the submit_form function to calculate cycles PER MONTH
CREATE OR REPLACE FUNCTION public.submit_form(
  p_agent_id uuid, 
  p_form_id uuid, 
  p_form_started_at timestamp with time zone DEFAULT NULL::timestamp with time zone, 
  p_form_end_time timestamp with time zone DEFAULT NULL::timestamp with time zone, 
  p_latitude double precision DEFAULT NULL::double precision, 
  p_longitude double precision DEFAULT NULL::double precision, 
  p_submission_data jsonb DEFAULT '{}'::jsonb, 
  p_supervisor_code text DEFAULT NULL::text, 
  p_supervisor_name text DEFAULT NULL::text, 
  p_time_spent integer DEFAULT NULL::integer, 
  p_idempotency_key text DEFAULT NULL::text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_cycle_number INTEGER;
  v_submission_id UUID;
  v_result JSON;
  v_current_month DATE;
BEGIN
  -- Get the current month (first day of month)
  v_current_month := date_trunc('month', NOW())::date;

  -- Compute next cycle number for this form/agent FOR THIS MONTH ONLY
  SELECT COALESCE(MAX(cycle_number), 0) + 1
  INTO v_cycle_number
  FROM form_submissions
  WHERE form_id = p_form_id
    AND agent_id = p_agent_id
    AND date_trunc('month', submitted_at)::date = v_current_month;

  -- Attempt insert, but do nothing if the same idempotency_key already exists
  WITH ins AS (
    INSERT INTO form_submissions (
      form_id,
      agent_id,
      submission_data,
      cycle_number,
      latitude,
      longitude,
      location_timestamp,
      duration_seconds,
      form_started_at,
      form_end_time,
      status,
      submitted_at,
      idempotency_key
    )
    VALUES (
      p_form_id,
      p_agent_id,
      p_submission_data,
      v_cycle_number,
      p_latitude,
      p_longitude,
      p_form_started_at,
      p_time_spent,
      p_form_started_at,
      p_form_end_time,
      'submitted',
      NOW(),
      p_idempotency_key
    )
    ON CONFLICT (idempotency_key) DO NOTHING
    RETURNING id, cycle_number
  )
  SELECT id, cycle_number
  INTO v_submission_id, v_cycle_number
  FROM ins;

  -- If nothing inserted due to idempotency, fetch existing row
  IF v_submission_id IS NULL AND p_idempotency_key IS NOT NULL THEN
    SELECT id, cycle_number
    INTO v_submission_id, v_cycle_number
    FROM form_submissions
    WHERE idempotency_key = p_idempotency_key
    LIMIT 1;
  END IF;

  -- Build success response
  v_result := json_build_object(
    'success', true,
    'message', 'Form submitted successfully',
    'submission_id', v_submission_id,
    'cycle_number', v_cycle_number
  );

  RAISE LOG 'Form submission success (idemp=%): submission_id=%, form_id=%, agent_id=%, cycle=%',
    p_idempotency_key, v_submission_id, p_form_id, p_agent_id, v_cycle_number;

  RETURN v_result;

EXCEPTION
  WHEN OTHERS THEN
    RAISE LOG 'Form submission failed: %, SQLSTATE: %', SQLERRM, SQLSTATE;
    RETURN json_build_object(
      'success', false,
      'message', 'Failed to submit form: ' || SQLERRM
    );
END;
$$;

-- Step 2: Recalculate cycle numbers for all February 2026 submissions
-- This assigns correct cycle numbers based on submission order within the month
WITH february_submissions AS (
  SELECT 
    id,
    form_id,
    agent_id,
    submitted_at,
    ROW_NUMBER() OVER (
      PARTITION BY form_id, agent_id, DATE_TRUNC('month', submitted_at)
      ORDER BY submitted_at
    ) as correct_cycle
  FROM form_submissions
  WHERE DATE_TRUNC('month', submitted_at)::date = '2026-02-01'
)
UPDATE form_submissions fs
SET cycle_number = feb.correct_cycle
FROM february_submissions feb
WHERE fs.id = feb.id
  AND fs.cycle_number != feb.correct_cycle;