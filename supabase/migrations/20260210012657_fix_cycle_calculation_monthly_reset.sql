/*
  # Fix Cycle Calculation to Reset Monthly

  1. Problem
    - Cycle numbers were being calculated across ALL time for a customer+form combination
    - January forms got cycles 1, 2, 3...
    - February forms continued from where January left off (3, 4, 5...)
    - Expected: Cycles should reset to 1 at the start of each month

  2. Solution
    - Update submit_form function to only count submissions from the current month
    - Cycle 1 = first submission in a month for that customer+form
    - Cycle 2 = second submission in same month, etc.

  3. Impact
    - New submissions will get correct monthly cycle numbers
    - Existing submissions remain unchanged (historical data preserved)
*/

CREATE OR REPLACE FUNCTION submit_form(
  p_agent_id uuid,
  p_form_id uuid,
  p_form_started_at timestamptz DEFAULT NULL,
  p_form_end_time timestamptz DEFAULT NULL,
  p_latitude double precision DEFAULT NULL,
  p_longitude double precision DEFAULT NULL,
  p_submission_data jsonb DEFAULT '{}'::jsonb,
  p_supervisor_code text DEFAULT NULL,
  p_supervisor_name text DEFAULT NULL,
  p_time_spent integer DEFAULT NULL,
  p_submitted_by uuid DEFAULT NULL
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

  -- Calculate cycle number for THIS MONTH ONLY
  SELECT COALESCE(MAX(cycle_number), 0) + 1
  INTO v_cycle_number
  FROM form_submissions
  WHERE form_id = p_form_id
    AND agent_id = p_agent_id
    AND date_trunc('month', submitted_at)::date = v_current_month;

  INSERT INTO form_submissions (
    form_id,
    agent_id,
    submission_data,
    cycle_number,
    latitude,
    longitude,
    form_started_at,
    form_end_time,
    status,
    submitted_at,
    submitted_by,
    supervisor_name,
    supervisor_code,
    time_spent
  )
  VALUES (
    p_form_id,
    p_agent_id,
    p_submission_data,
    v_cycle_number,
    p_latitude,
    p_longitude,
    p_form_started_at,
    p_form_end_time,
    'pending',
    NOW(),
    COALESCE(p_submitted_by, auth.uid()),
    p_supervisor_name,
    p_supervisor_code,
    make_interval(secs => p_time_spent)
  )
  RETURNING id INTO v_submission_id;

  v_result := json_build_object(
    'success', true,
    'message', 'Form submitted successfully',
    'submission_id', v_submission_id,
    'cycle_number', v_cycle_number
  );

  RETURN v_result;

EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object(
      'success', false,
      'message', 'Failed to submit form: ' || SQLERRM
    );
END;
$$;