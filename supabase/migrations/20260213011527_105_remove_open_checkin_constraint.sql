/*
  # Remove Open Check-in Constraint

  1. Changes
    - Drop the `uniq_checkins_open_user_org` unique index
    - This constraint prevents multiple open check-ins per user per org
    - No longer needed since `uniq_checkins_user_org_eat_day` already ensures one check-in per EAT day
  
  2. Reason
    - The `uniq_checkins_user_org_eat_day` constraint is sufficient for business requirements
    - Removing redundant constraint to prevent unnecessary conflicts
    - Users can have multiple check-ins on different EAT days without issues
*/

-- Drop the unique index that prevents multiple open check-ins
DROP INDEX IF EXISTS uniq_checkins_open_user_org;
