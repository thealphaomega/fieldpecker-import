/*
  # Add Daily Activity Stats Function

  1. Purpose
    - Provides daily activity statistics for the last 7 days including today
    - Returns form submissions and issues counts per day
    - Optimized query for dashboard performance

  2. Function
    - `get_daily_activity_stats_7_days` - Returns daily form submissions and issues counts for last 7 days
      - Parameters: `p_org_id` (uuid)
      - Returns: date, day_name, forms_count, issues_count
      - Includes all 7 days even if no activity (returns 0 counts)
*/

CREATE OR REPLACE FUNCTION get_daily_activity_stats_7_days(p_org_id uuid)
RETURNS TABLE(
  activity_date date,
  day_name text,
  forms_count bigint,
  issues_count bigint
)
LANGUAGE sql STABLE SECURITY DEFINER
AS $$
  WITH dates AS (
    SELECT 
      (CURRENT_DATE - (n || ' days')::interval)::date AS d,
      TO_CHAR((CURRENT_DATE - (n || ' days')::interval)::date, 'Dy') AS day_name
    FROM generate_series(0, 6) AS n
  ),
  form_counts AS (
    SELECT 
      fs.submitted_at::date AS d, 
      COUNT(*) AS cnt
    FROM form_submissions fs
    JOIN forms f ON f.id = fs.form_id
    WHERE f.org_id = p_org_id
      AND fs.submitted_at >= CURRENT_DATE - interval '6 days'
      AND fs.submitted_at < CURRENT_DATE + interval '1 day'
    GROUP BY fs.submitted_at::date
  ),
  issue_counts AS (
    SELECT 
      created_at::date AS d, 
      COUNT(*) AS cnt
    FROM issues
    WHERE org_id = p_org_id
      AND created_at >= CURRENT_DATE - interval '6 days'
      AND created_at < CURRENT_DATE + interval '1 day'
    GROUP BY created_at::date
  )
  SELECT
    dates.d AS activity_date,
    dates.day_name,
    COALESCE(fc.cnt, 0) AS forms_count,
    COALESCE(ic.cnt, 0) AS issues_count
  FROM dates
  LEFT JOIN form_counts fc ON fc.d = dates.d
  LEFT JOIN issue_counts ic ON ic.d = dates.d
  ORDER BY dates.d ASC;
$$;