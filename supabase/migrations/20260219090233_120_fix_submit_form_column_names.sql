
/*
  # Fix submit_form - correct column names for submitter_supervisor fields

  Previous migration had a typo: subm_itter_supervisor_code instead of submitter_supervisor_code.
  This corrects the function with all proper column names.
*/

CREATE OR REPLACE FUNCTION public.submit_form(
  p_agent_id              uuid,
  p_form_id               uuid,
  p_submission_data       jsonb,
  p_form_end_time         timestamptz  DEFAULT NULL,
  p_form_started_at       timestamptz  DEFAULT NULL,
  p_idempotency_key       text         DEFAULT NULL,
  p_latitude              numeric      DEFAULT NULL,
  p_longitude             numeric      DEFAULT NULL,
  p_submission_latitude   numeric      DEFAULT NULL,
  p_submission_longitude  numeric      DEFAULT NULL,
  p_supervisor_code       text         DEFAULT NULL,
  p_supervisor_name       text         DEFAULT NULL,
  p_time_spent            float8       DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_cycle_number    integer;
  v_existing_count  integer;
  v_submission_id   uuid;
  v_result          json;
  v_month_to_use    date;
BEGIN
  v_month_to_use := COALESCE(
    date_trunc('month', p_form_started_at)::date,
    date_trunc('month', NOW())::date
  );

  -- Count actual existing rows (do NOT trust stored cycle_number values)
  SELECT COUNT(*)
  INTO v_existing_count
  FROM form_submissions
  WHERE form_id  = p_form_id
    AND agent_id = p_agent_id
    AND date_trunc('month', COALESCE(form_started_at, submitted_at)) = v_month_to_use;

  -- Hard cap: maximum 2 cycles per month
  IF v_existing_count >= 2 THEN
    RETURN json_build_object(
      'success', false,
      'message', 'Maximum 2 cycles per month already reached'
    );
  END IF;

  -- Next cycle is count + 1 (always 1 or 2)
  v_cycle_number := v_existing_count + 1;

  WITH ins AS (
    INSERT INTO form_submissions (
      form_id,
      agent_id,
      submission_data,
      cycle_number,
      latitude,
      longitude,
      submission_latitude,
      submission_longitude,
      form_started_at,
      form_end_time,
      status,
      submitted_at,
      submitted_by,
      supervisor_code,
      supervisor_name,
      submitter_supervisor_code,
      submitter_supervisor_name,
      idempotency_key,
      time_spent
    )
    VALUES (
      p_form_id,
      p_agent_id,
      p_submission_data,
      v_cycle_number,
      p_latitude,
      p_longitude,
      p_submission_latitude,
      p_submission_longitude,
      p_form_started_at,
      p_form_end_time,
      'pending'::text,
      NOW(),
      auth.uid(),
      p_supervisor_code,
      p_supervisor_name,
      p_supervisor_code,
      p_supervisor_name,
      p_idempotency_key,
      CASE WHEN p_time_spent IS NOT NULL
           THEN make_interval(secs => p_time_spent)
           ELSE NULL
      END
    )
    ON CONFLICT (idempotency_key) DO NOTHING
    RETURNING id, cycle_number
  )
  SELECT id, cycle_number
  INTO v_submission_id, v_cycle_number
  FROM ins;

  -- Idempotency: if conflict hit, fetch the existing row
  IF v_submission_id IS NULL AND p_idempotency_key IS NOT NULL THEN
    SELECT id, cycle_number
    INTO v_submission_id, v_cycle_number
    FROM form_submissions
    WHERE idempotency_key = p_idempotency_key
    LIMIT 1;
  END IF;

  v_result := json_build_object(
    'success',       true,
    'message',       'Form submitted successfully',
    'submission_id', v_submission_id,
    'cycle_number',  v_cycle_number
  );

  RAISE LOG 'Form submission OK (idemp=%): submission_id=%, form_id=%, agent_id=%, cycle=%',
    p_idempotency_key, v_submission_id, p_form_id, p_agent_id, v_cycle_number;

  RETURN v_result;

EXCEPTION
  WHEN OTHERS THEN
    RAISE LOG 'submit_form failed: %, SQLSTATE: %', SQLERRM, SQLSTATE;
    RETURN json_build_object(
      'success', false,
      'message', 'Failed to submit form: ' || SQLERRM
    );
END;
$$;
