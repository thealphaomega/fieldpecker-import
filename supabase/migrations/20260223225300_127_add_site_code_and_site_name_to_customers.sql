/*
  # Add site_code and site_name to customers table

  ## Summary
  Adds two new optional fields to the customers table:
  - `site_code` (text, nullable) - A unique site identifier code for the customer's location
  - `site_name` (text, nullable) - The name of the site/location

  These fields allow organizations to track site-specific information for each customer,
  useful for banking and field operations where customers are associated with specific
  physical sites or branches.

  ## Changes
  - `customers` table: adds `site_code` and `site_name` columns (both nullable text)

  ## Notes
  - No RLS changes required (existing policies cover these new columns)
  - Both fields are optional to maintain backwards compatibility
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'customers' AND column_name = 'site_code'
  ) THEN
    ALTER TABLE customers ADD COLUMN site_code text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'customers' AND column_name = 'site_name'
  ) THEN
    ALTER TABLE customers ADD COLUMN site_name text;
  END IF;
END $$;
