/*
  # Add Reverse Form Submission Function

  ## Purpose
  Allows client_admin users to reverse a previously approved or rejected form submission,
  resetting it back to 'pending' so it can be reviewed again.

  ## New Function
  - `reverse_form_submission(p_submission_id, p_reviewer_id)` — resets a submission to 'pending'
    by clearing all review fields. Only callable by authenticated users; caller must be a
    client_admin in the same organization as the form.

  ## Security
  - SECURITY DEFINER so the function runs with elevated privileges
  - Validates that the submission exists and belongs to the caller's org
  - Validates the caller has the client_admin role via JWT app_metadata
*/

CREATE OR REPLACE FUNCTION public.reverse_form_submission(
  p_submission_id uuid,
  p_reviewer_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
  v_submission record;
  v_caller_role text;
  v_caller_org_id uuid;
  v_form_org_id uuid;
BEGIN
  -- Get caller role and org from JWT
  v_caller_role := (auth.jwt() -> 'app_metadata' ->> 'role')::text;
  v_caller_org_id := (auth.jwt() -> 'app_metadata' ->> 'org_id')::uuid;

  -- Only client_admin may reverse decisions
  IF v_caller_role NOT IN ('client_admin', 'super_admin') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Only client admins can reverse submission decisions');
  END IF;

  -- Fetch submission
  SELECT fs.*, f.org_id AS form_org_id
  INTO v_submission
  FROM form_submissions fs
  JOIN forms f ON fs.form_id = f.id
  WHERE fs.id = p_submission_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Submission not found');
  END IF;

  -- Ensure submission belongs to caller's org
  IF v_submission.form_org_id != v_caller_org_id AND v_caller_role != 'super_admin' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Access denied');
  END IF;

  -- Must be approved or rejected to reverse
  IF v_submission.status = 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Submission is already pending review');
  END IF;

  -- Reset to pending
  UPDATE form_submissions SET
    status = 'pending',
    approved_by = NULL,
    approved_at = NULL,
    rejected_by = NULL,
    rejected_at = NULL,
    rejection_reason = NULL,
    review_notes = NULL,
    reviewed_by = NULL,
    reviewed_at = NULL,
    updated_at = now()
  WHERE id = p_submission_id;

  RETURN jsonb_build_object('success', true);
END;
$function$;

GRANT EXECUTE ON FUNCTION public.reverse_form_submission(uuid, uuid) TO authenticated;
