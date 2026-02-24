/*
  # Unique Customer Coverage Stats

  ## Changes
  - Updates get_cycle_stats to count distinct active customers covered per cycle (not total submissions)
  - Adds new get_monthly_unique_coverage function returning unique customers covered for a month
  - Coverage now represents how many unique active customers received at least one form submission
*/

CREATE OR REPLACE FUNCTION public.get_cycle_stats(
  p_org_id uuid,
  p_start_date timestamp with time zone,
  p_end_date timestamp with time zone
)
RETURNS TABLE(cycle_number integer, count bigint)
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    fs.cycle_number,
    COUNT(DISTINCT fs.agent_id) AS count
  FROM form_submissions fs
  JOIN forms f ON fs.form_id = f.id
  JOIN customers c ON fs.agent_id = c.id
  WHERE f.org_id = p_org_id
    AND fs.submitted_at >= p_start_date
    AND fs.submitted_at <= p_end_date
    AND fs.cycle_number IS NOT NULL
    AND c.active_type = 'active'
  GROUP BY fs.cycle_number
  ORDER BY fs.cycle_number;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_monthly_unique_coverage(
  p_org_id uuid,
  p_start_date timestamp with time zone,
  p_end_date timestamp with time zone
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
AS $function$
DECLARE
  v_count bigint;
BEGIN
  SELECT COUNT(DISTINCT fs.agent_id)
  INTO v_count
  FROM form_submissions fs
  JOIN forms f ON fs.form_id = f.id
  JOIN customers c ON fs.agent_id = c.id
  WHERE f.org_id = p_org_id
    AND fs.submitted_at >= p_start_date
    AND fs.submitted_at <= p_end_date
    AND c.active_type = 'active';

  RETURN v_count;
END;
$function$;
