create table if not exists public.copilot_rate_limits (
  bucket_key text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  window_started_at timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.copilot_rate_limits enable row level security;
revoke all on public.copilot_rate_limits from public, anon, authenticated;
create function public.reserve_copilot_request()
returns table (allowed boolean, retry_after_seconds integer, reason text)
language plpgsql security definer set search_path = pg_catalog, public
as $$
declare
  current_user_id uuid := auth.uid(); now_at timestamptz := clock_timestamp();
  minute_start timestamptz := date_trunc('minute', now_at); day_start timestamptz := date_trunc('day', now_at);
  user_minute_key text; user_day_key text; global_minute_key text := 'global:minute:' || to_char(minute_start, 'YYYYMMDDHH24MI');
  user_minute_count integer := 0; user_day_count integer := 0; global_minute_count integer := 0; retry_seconds integer;
begin
  if current_user_id is null then raise exception using errcode = '28000', message = 'authenticated user required'; end if;
  user_minute_key := 'user:minute:' || current_user_id::text || ':' || to_char(minute_start, 'YYYYMMDDHH24MI');
  user_day_key := 'user:day:' || current_user_id::text || ':' || to_char(day_start, 'YYYYMMDD');
  perform pg_advisory_xact_lock(hashtextextended(user_minute_key, 41001));
  perform pg_advisory_xact_lock(hashtextextended(user_day_key, 41002));
  perform pg_advisory_xact_lock(hashtextextended(global_minute_key, 41003));
  select coalesce(request_count, 0) into user_minute_count from public.copilot_rate_limits where bucket_key = user_minute_key;
  select coalesce(request_count, 0) into user_day_count from public.copilot_rate_limits where bucket_key = user_day_key;
  select coalesce(request_count, 0) into global_minute_count from public.copilot_rate_limits where bucket_key = global_minute_key;
  if user_minute_count >= 5 then retry_seconds := greatest(1, ceil(extract(epoch from (minute_start + interval '1 minute' - now_at)))::integer); return query select false, retry_seconds, 'USER_MINUTE_LIMIT'; return; end if;
  if user_day_count >= 50 then retry_seconds := greatest(1, ceil(extract(epoch from (day_start + interval '1 day' - now_at)))::integer); return query select false, retry_seconds, 'USER_DAILY_LIMIT'; return; end if;
  if global_minute_count >= 100 then retry_seconds := greatest(1, ceil(extract(epoch from (minute_start + interval '1 minute' - now_at)))::integer); return query select false, retry_seconds, 'GLOBAL_MINUTE_LIMIT'; return; end if;
  insert into public.copilot_rate_limits(bucket_key, user_id, window_started_at, request_count)
  values (user_minute_key, current_user_id, minute_start, 1), (user_day_key, current_user_id, day_start, 1), (global_minute_key, null, minute_start, 1)
  on conflict (bucket_key) do update set request_count = public.copilot_rate_limits.request_count + 1, updated_at = now_at;
  return query select true, 0, 'ALLOWED';
end;
$$;
revoke execute on function public.reserve_copilot_request() from public, anon;
grant execute on function public.reserve_copilot_request() to authenticated;
