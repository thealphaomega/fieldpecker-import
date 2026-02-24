/*
  # Add Location Change Alerts Module & RLS

  1. New Module
    - `location_alerts` module added to modules table
    - Display name: "Location Alerts"
    - Icon: map-pin

  2. Security
    - Enable RLS on `customer_location_change_alerts` table
    - Add SELECT policy for authenticated users scoped to their org
    - Add INSERT policy for authenticated users scoped to their org
*/

INSERT INTO modules (name, display_name, description, icon, is_core)
VALUES (
  'location_alerts',
  'Location Alerts',
  'Monitor customer location change alerts triggered by field agents',
  'map-pin',
  false
)
ON CONFLICT (name) DO NOTHING;

ALTER TABLE customer_location_change_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Org members can view own org location alerts"
  ON customer_location_change_alerts
  FOR SELECT
  TO authenticated
  USING (
    org_id = (
      SELECT u.org_id::text FROM users u WHERE u.id = auth.uid()
    )
  );

CREATE POLICY "Org members can insert own org location alerts"
  ON customer_location_change_alerts
  FOR INSERT
  TO authenticated
  WITH CHECK (
    org_id = (
      SELECT u.org_id::text FROM users u WHERE u.id = auth.uid()
    )
  );
