/*
  # Fix get_cycle_stats to only count active customer submissions

  ## Changes
  - Updates get_cycle_stats function to join with customers table
  - Filters submissions to only include those from customers with active_type = 'active'
  - Ensures cycle counts and coverage percentages reflect true active customers only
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
    COUNT(*) AS count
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
