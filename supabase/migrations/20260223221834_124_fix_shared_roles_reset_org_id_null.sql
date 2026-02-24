/*
  # Fix cross-organization role contamination

  ## Problem
  When org_id was added to the roles table, some existing roles got assigned to
  specific organizations even though users from OTHER organizations were already
  using those same role records. This caused users in one org to appear with role
  display names that were customized for a different org.

  Affected roles and the cross-org contamination found:
  - branch_manager ("Zonal Commander") → owned by Saracen, but 80 Centenary users use it
  - regional_sales_supervisor ("Regional Commander") → owned by Saracen, but 7 Centenary users use it
  - field_supervisor → owned by Centenary, but 31 Saracen users use it
  - regional_manager → owned by Centenary, but 5 Saracen users use it
  - hq → owned by Centenary, but 10 Saracen users use it

  ## Fix
  Reset org_id to NULL for all roles that are referenced by users from multiple
  organizations. These roles must remain system-wide (shared) since multiple orgs
  depend on them. Only roles exclusively used by one org AND explicitly created for
  that org should have an org_id.

  ## Result
  All roles that span multiple organizations become system roles (org_id = NULL).
  No user data is changed - only the roles table is updated.
*/

UPDATE roles
SET org_id = NULL
WHERE id IN (
  SELECT DISTINCT r.id
  FROM roles r
  JOIN users u ON u.role_id = r.id
  WHERE r.org_id IS NOT NULL
  GROUP BY r.id, r.org_id
  HAVING COUNT(DISTINCT u.org_id) > 1
     OR bool_or(u.org_id != r.org_id)
);
