/*
  # Grant Permissions for Cycle Stats Function

  1. Security
    - Grant EXECUTE permission on get_cycle_stats function to authenticated users
    - This allows the frontend to call the RPC function
*/

GRANT EXECUTE ON FUNCTION get_cycle_stats(uuid, timestamptz, timestamptz) TO authenticated;
