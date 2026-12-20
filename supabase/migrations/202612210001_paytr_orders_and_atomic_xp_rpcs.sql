-- PayTR idempotency & amount verification table + Atomic XP/Streak RPCs
-- Safe & idempotent: uses IF NOT EXISTS and CREATE OR REPLACE.

CREATE TABLE IF NOT EXISTS public.paytr_orders (
  merchant_oid text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  plan_id text NOT NULL,
  expected_amount_kurus integer NOT NULL CHECK (expected_amount_kurus > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);

ALTER TABLE public.paytr_orders ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'paytr_orders' AND policyname = 'Users can read own paytr orders'
  ) THEN
    CREATE POLICY "Users can read own paytr orders"
      ON public.paytr_orders FOR SELECT
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- Atomic daily streak updater (prevents TOCTOU double-XP awards)
CREATE OR REPLACE FUNCTION public.track_daily_streak_atomic(
  p_user_id uuid,
  p_today date,
  p_yesterday date,
  p_bonus_points integer DEFAULT 10
)
RETURNS TABLE(streak_count integer, total_points integer, awarded boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_last_active date;
  v_streak integer;
  v_points integer;
  v_new_streak integer;
BEGIN
  SELECT last_active_date, COALESCE(streak_days, 0), COALESCE(users.total_points, 0)
    INTO v_last_active, v_streak, v_points
  FROM public.users
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_last_active = p_today AND v_streak > 0 THEN
    RETURN QUERY SELECT v_streak, v_points, false;
    RETURN;
  END IF;

  IF v_last_active = p_yesterday THEN
    v_new_streak := v_streak + 1;
  ELSE
    v_new_streak := 1;
  END IF;

  UPDATE public.users
     SET last_active_date = p_today,
         streak_days = v_new_streak,
         total_points = v_points + GREATEST(0, p_bonus_points)
   WHERE id = p_user_id
   RETURNING streak_days, users.total_points INTO v_streak, v_points;

  RETURN QUERY SELECT v_streak, v_points, true;
END;
$$;

REVOKE ALL ON FUNCTION public.track_daily_streak_atomic(uuid, date, date, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_daily_streak_atomic(uuid, date, date, integer) TO service_role;

-- Atomic Pomodoro XP awarder (enforces 20-min cooldown & 6/day cap inside a row lock)
CREATE OR REPLACE FUNCTION public.complete_pomodoro_award(
  p_user_id uuid,
  p_points integer DEFAULT 50,
  p_daily_cap integer DEFAULT 6,
  p_cooldown_minutes integer DEFAULT 20
)
RETURNS TABLE(awarded boolean, reason text, total_points integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_points integer;
  v_today_count integer;
  v_last_event timestamptz;
BEGIN
  SELECT COALESCE(users.total_points, 0)
    INTO v_points
  FROM public.users
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'user_not_found'::text, 0;
    RETURN;
  END IF;

  SELECT count(*), max(created_at)
    INTO v_today_count, v_last_event
  FROM public.learning_events
  WHERE user_id = p_user_id
    AND action_type = 'pomodoro_completed'
    AND created_at >= date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul';

  IF v_today_count >= p_daily_cap THEN
    RETURN QUERY SELECT false, 'daily_cap'::text, v_points;
    RETURN;
  END IF;

  IF v_last_event IS NOT NULL AND v_last_event > now() - make_interval(mins => p_cooldown_minutes) THEN
    RETURN QUERY SELECT false, 'cooldown'::text, v_points;
    RETURN;
  END IF;

  INSERT INTO public.learning_events (user_id, action_type, points_awarded, target_id)
  VALUES (p_user_id, 'pomodoro_completed', GREATEST(0, p_points), gen_random_uuid());

  UPDATE public.users
     SET total_points = v_points + GREATEST(0, p_points)
   WHERE id = p_user_id
   RETURNING users.total_points INTO v_points;

  RETURN QUERY SELECT true, 'awarded'::text, v_points;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_pomodoro_award(uuid, integer, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_pomodoro_award(uuid, integer, integer, integer) TO service_role;
