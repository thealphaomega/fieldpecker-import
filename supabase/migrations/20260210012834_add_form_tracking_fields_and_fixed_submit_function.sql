/*
  # Add Form Tracking Fields and Fixed Submit Function

  1. Add Tracking Fields
    - form_started_at: When user opened the form
    - form_end_time: When user completed the form
    - supervisor_name: Name of supervisor
    - supervisor_code: Code of supervisor
    - time_spent: Duration spent on form

  2. Submit Form Function
    - Correctly calculates cycle number PER MONTH
    - Resets to 1 at the start of each new month
    - Tracks all necessary metadata
*/

-- Add tracking fields to form_submissions if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'form_submissions' AND column_name = 'form_started_at'
  ) THEN
    ALTER TABLE form_submissions ADD COLUMN form_started_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'form_submissions' AND column_name = 'form_end_time'
  ) THEN
    ALTER TABLE form_submissions ADD COLUMN form_end_time timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'form_submissions' AND column_name = 'supervisor_name'
  ) THEN
    ALTER TABLE form_submissions ADD COLUMN supervisor_name text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'form_submissions' AND column_name = 'supervisor_code'
  ) THEN
    ALTER TABLE form_submissions ADD COLUMN supervisor_code text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'form_submissions' AND column_name = 'time_spent'
  ) THEN
    ALTER TABLE form_submissions ADD COLUMN time_spent interval;
  END IF;
END $$;

-- Create submit_form function with MONTHLY cycle reset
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

-- Grant execute permission
GRANT EXECUTE ON FUNCTION submit_form TO authenticated;