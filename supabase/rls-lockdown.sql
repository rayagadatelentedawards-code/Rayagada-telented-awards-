-- Rayagada Talented Awards — Tight Supabase Row Level Security (RLS) Lockdown
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query
--
-- WHY: Your website's Express backend connects using SUPABASE_SERVICE_ROLE_KEY (which bypasses RLS safely on the server).
-- Enabling RLS with NO public anon/authenticated policies blocks anyone from querying or modifying your Postgres tables
-- directly through browser DevTools using SUPABASE_ANON_KEY.

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'seasons',
    'categories',
    'participants',
    'voters',
    'votes',
    'season_winners',
    'gallery_images',
    'otp_codes',
    'sessions',
    'contact_messages',
    'seat_sections',
    'seat_bookings',
    'seats'
  ]
  LOOP
    EXECUTE format('ALTER TABLE IF EXISTS public.%I ENABLE ROW LEVEL SECURITY;', t);
  END LOOP;
END $$;

-- Revoke direct anonymous/client REST access to sensitive tables
REVOKE ALL ON TABLE
  public.participants,
  public.voters,
  public.votes,
  public.otp_codes,
  public.sessions,
  public.contact_messages,
  public.seat_bookings
FROM anon, authenticated;

-- Ensure server-side service_role retains full access
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
