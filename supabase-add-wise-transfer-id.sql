-- Add Wise transfer ID to applier_earnings so payout history can use Wise as source of truth.
-- Run this in Supabase SQL editor if the column does not exist yet.

ALTER TABLE applier_earnings
ADD COLUMN IF NOT EXISTS wise_transfer_id text;

COMMENT ON COLUMN applier_earnings.wise_transfer_id IS 'Wise transfer ID when this row was synced from Wise; payout history shows only rows with this set.';
