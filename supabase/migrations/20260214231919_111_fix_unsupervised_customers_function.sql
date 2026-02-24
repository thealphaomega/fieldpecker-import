/*
  # Fix Unsupervised Customers Function

  1. Changes
    - Drop and recreate function without territory references
    - Customers table doesn't have territory_id, only region_id and branch_id
    - Map customer_telephone to phone and operator_telephone to email
*/

DROP FUNCTION IF EXISTS get_unsupervised_customers_by_cycle(uuid, int, timestamptz, timestamptz);

CREATE OR REPLACE FUNCTION get_unsupervised_customers_by_cycle(
  p_org_id uuid,
  p_cycle_number int,
  p_start_date timestamptz,
  p_end_date timestamptz
)
RETURNS TABLE (
  id uuid,
  customer_code text,
  customer_name text,
  phone text,
  email text,
  region_id uuid,
  region_name text,
  branch_id uuid,
  branch_name text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.id,
    c.customer_code,
    c.customer_name,
    c.customer_telephone as phone,
    c.operator_telephone as email,
    c.region_id,
    r.name as region_name,
    c.branch_id,
    b.name as branch_name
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
      WHERE fs.customer_id = c.id
        AND fs.cycle_number = p_cycle_number
        AND f.org_id = p_org_id
        AND fs.submitted_at >= p_start_date
        AND fs.submitted_at <= p_end_date
    )
  ORDER BY c.customer_code;
END;
$$;

GRANT EXECUTE ON FUNCTION get_unsupervised_customers_by_cycle(uuid, int, timestamptz, timestamptz) TO authenticated;
