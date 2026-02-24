/*
  # Efficient Unsupervised Customers: Server-Side Pagination + JSON Export

  1. New Functions
    - `get_unsupervised_customers_paginated`: Returns a page of unsupervised customers
      with server-side search and total_count via window function.
      Accepts p_search, p_limit, p_offset parameters.
    - `get_unsupervised_customers_export`: Returns ALL unsupervised customers as a
      single JSONB array, bypassing PostgREST's 1000-row limit in one call.

  2. Changes
    - Replaces the old approach of client-side batching with efficient server-side pagination
    - Display only fetches 50 rows per page
    - Export returns everything in one DB call as JSON

  3. Security
    - Both functions are SECURITY DEFINER with org_id filtering
    - Only callable by authenticated users
*/

-- 1. Paginated display function with server-side search
CREATE OR REPLACE FUNCTION get_unsupervised_customers_paginated(
  p_org_id uuid,
  p_cycle_number int,
  p_start_date timestamptz,
  p_end_date timestamptz,
  p_search text DEFAULT '',
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  customer_code text,
  customer_name text,
  phone text,
  email text,
  region_name text,
  branch_name text,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH unsupervised AS (
    SELECT
      c.id,
      c.customer_code,
      c.customer_name,
      c.customer_telephone AS phone,
      c.operator_telephone AS email,
      r.name AS region_name,
      b.name AS branch_name
    FROM customers c
    LEFT JOIN regions r ON c.region_id = r.id
    LEFT JOIN branches b ON c.branch_id = b.id
    WHERE c.org_id = p_org_id
      AND c.is_active = true
      AND c.active_type = 'active'
      AND NOT EXISTS (
        SELECT 1
        FROM form_submissions fs
        JOIN forms f ON fs.form_id = f.id
        WHERE fs.agent_id = c.id
          AND fs.cycle_number = p_cycle_number
          AND f.org_id = p_org_id
          AND fs.submitted_at >= p_start_date
          AND fs.submitted_at <= p_end_date
      )
  ),
  filtered AS (
    SELECT u.*
    FROM unsupervised u
    WHERE p_search = '' OR (
      u.customer_name ILIKE '%' || p_search || '%'
      OR u.customer_code ILIKE '%' || p_search || '%'
      OR COALESCE(u.region_name, '') ILIKE '%' || p_search || '%'
      OR COALESCE(u.branch_name, '') ILIKE '%' || p_search || '%'
    )
  )
  SELECT
    f.id,
    f.customer_code,
    f.customer_name,
    f.phone,
    f.email,
    f.region_name,
    f.branch_name,
    count(*) OVER() AS total_count
  FROM filtered f
  ORDER BY f.customer_code
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION get_unsupervised_customers_paginated(uuid, int, timestamptz, timestamptz, text, int, int) TO authenticated;


-- 2. JSON export function - returns ALL rows as a single JSONB value (bypasses PostgREST row limit)
CREATE OR REPLACE FUNCTION get_unsupervised_customers_export(
  p_org_id uuid,
  p_cycle_number int,
  p_start_date timestamptz,
  p_end_date timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result jsonb;
BEGIN
  SELECT jsonb_agg(
    jsonb_build_object(
      'customer_code', c.customer_code,
      'customer_name', c.customer_name,
      'region_name', COALESCE(r.name, ''),
      'branch_name', COALESCE(b.name, ''),
      'phone', COALESCE(c.customer_telephone, ''),
      'email', COALESCE(c.operator_telephone, '')
    ) ORDER BY c.customer_code
  ) INTO result
  FROM customers c
  LEFT JOIN regions r ON c.region_id = r.id
  LEFT JOIN branches b ON c.branch_id = b.id
  WHERE c.org_id = p_org_id
    AND c.is_active = true
    AND c.active_type = 'active'
    AND NOT EXISTS (
      SELECT 1
      FROM form_submissions fs
      JOIN forms f ON fs.form_id = f.id
      WHERE fs.agent_id = c.id
        AND fs.cycle_number = p_cycle_number
        AND f.org_id = p_org_id
        AND fs.submitted_at >= p_start_date
        AND fs.submitted_at <= p_end_date
    );

  RETURN COALESCE(result, '[]'::jsonb);
END;
$$;

GRANT EXECUTE ON FUNCTION get_unsupervised_customers_export(uuid, int, timestamptz, timestamptz) TO authenticated;
