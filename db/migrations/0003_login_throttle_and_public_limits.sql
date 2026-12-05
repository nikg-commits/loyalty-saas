-- 0003: per-account login throttling and a rate limit for the public card endpoint
-- (SECURITY.md G3, residual risks 2 and 7).
--
-- Keys are HMACs computed by the server (e-mail or IP address + secret). The database
-- never sees the e-mail address or IP in clear, and the key format is validated so that
-- callers cannot create arbitrary rate-limit buckets.

create function app.require_rate_key(p_key text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_key is null or p_key !~ '^[A-Za-z0-9_-]{22,64}$' then
    raise exception 'INVALID_INPUT';
  end if;
end
$$;

-- Login: at most 10 failed attempts per account in a fixed 15-minute window,
-- independent of the client IP (protects against distributed guessing and IP spoofing).
-- Unknown e-mail addresses are throttled exactly like existing ones (no account enumeration).
create function app.login_throttle_blocked(p_account_key text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_hits integer;
begin
  perform app.require_rate_key(p_account_key);
  select r.hits into v_hits from app.rate_limits r
  where r.bucket = 'login-fail:' || p_account_key
    and r.window_start = to_timestamp(floor(extract(epoch from now()) / 900) * 900);
  return coalesce(v_hits, 0) >= 10;
end
$$;

create function app.login_throttle_fail(p_account_key text) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.require_rate_key(p_account_key);
  perform app.rate_limit_hit('login-fail:' || p_account_key, 2147483647, 900);
end
$$;

-- Public card view: 300 requests per minute and IP key. A card page polls every 5 s
-- (12/min), so this leaves room for a shared café Wi-Fi while capping scripted load.
create function app.public_card_rate_ok(p_ip_key text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.require_rate_key(p_ip_key);
  return app.rate_limit_hit('card:' || p_ip_key, 300, 60);
end
$$;

-- New functions are executable by PUBLIC by default: revoke, then grant explicitly.
revoke execute on function
  app.require_rate_key(text),
  app.login_throttle_blocked(text),
  app.login_throttle_fail(text),
  app.public_card_rate_ok(text)
from public;

grant execute on function
  app.login_throttle_blocked(text),
  app.login_throttle_fail(text),
  app.public_card_rate_ok(text)
to app_runtime;
