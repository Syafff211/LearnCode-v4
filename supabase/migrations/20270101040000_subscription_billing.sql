-- Subscription entitlements, server-owned payment records, and server-enforced WebKu limits.
alter table public.webku_sites add column if not exists analytics_enabled boolean not null default false;
alter table public.webku_sites add column if not exists watermark_enabled boolean not null default true;

create table if not exists public.subscription_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_key text not null check (plan_key in ('essential', 'advanced')),
  duration_months integer not null check (duration_months in (1, 3)),
  invoice_id text unique,
  order_id text not null unique check (char_length(order_id) between 1 and 64),
  amount integer not null check (amount >= 100),
  total_amount integer check (total_amount >= amount),
  status text not null default 'pending' check (status in ('creating', 'pending', 'paid', 'expired', 'cancelled', 'failed')),
  environment text not null check (environment in ('production', 'sandbox')),
  qr_svg text,
  qr_image_url text,
  checkout_url text,
  expires_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists subscription_orders_user_created_idx
  on public.subscription_orders(user_id, created_at desc);
create index if not exists subscription_orders_status_expiry_idx
  on public.subscription_orders(status, expires_at);
create trigger subscription_orders_set_updated_at
before update on public.subscription_orders
for each row execute function public.set_updated_at();

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id text not null unique references public.subscription_orders(order_id) on delete restrict,
  plan_key text not null check (plan_key in ('essential', 'advanced')),
  duration_months integer not null check (duration_months in (1, 3)),
  status text not null default 'active' check (status in ('active', 'expired', 'cancelled')),
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint subscriptions_validity check (expires_at > starts_at)
);
create index if not exists subscriptions_user_active_idx
  on public.subscriptions(user_id, starts_at desc, expires_at desc)
  where status = 'active';

-- Project snapshots move from an editable browser-only cache to server-owned rows.
create table if not exists public.webku_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  site_id uuid not null references public.webku_sites(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  title text not null check (char_length(title) between 1 and 80),
  files jsonb not null check (jsonb_typeof(files) = 'object' and octet_length(files::text) <= 2500000),
  created_at timestamptz not null default now()
);
create index if not exists webku_versions_site_created_idx
  on public.webku_versions(site_id, created_at desc);

-- Daily aggregates intentionally store counts only (no IP, cookie, or visitor profile).
create table if not exists public.webku_daily_stats (
  site_id uuid not null references public.webku_sites(id) on delete cascade,
  visit_date date not null default current_date,
  page_views bigint not null default 0 check (page_views >= 0),
  primary key (site_id, visit_date)
);

alter table public.subscription_orders enable row level security;
alter table public.subscriptions enable row level security;
alter table public.webku_versions enable row level security;
alter table public.webku_daily_stats enable row level security;
revoke all on public.subscription_orders, public.subscriptions, public.webku_versions, public.webku_daily_stats from anon, authenticated;
grant all on public.subscription_orders, public.subscriptions, public.webku_versions, public.webku_daily_stats to service_role;

-- Atomically apply tier-specific quota while preserving the existing current_date reset.
create or replace function public.consume_ai_message_with_limit(p_user_id uuid, p_daily_limit integer)
returns table (message_count integer, usage_date date, allowed boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if p_daily_limit < 1 or p_daily_limit > 10000 then raise exception 'invalid_ai_limit'; end if;
  return query
    insert into public.ai_usage (user_id, usage_date, message_count)
    values (p_user_id, current_date, 1)
    on conflict (user_id, usage_date) do update
      set message_count = public.ai_usage.message_count + 1, updated_at = now()
      where public.ai_usage.message_count < p_daily_limit
    returning public.ai_usage.message_count, public.ai_usage.usage_date, true;
  if found then return; end if;
  return query
    select u.message_count, u.usage_date, false
    from public.ai_usage u where u.user_id = p_user_id and u.usage_date = current_date;
end;
$$;
revoke all on function public.consume_ai_message_with_limit(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_ai_message_with_limit(uuid, integer) to service_role;

-- Only trusted server code can call these functions. Limits arrive from the one
-- application package configuration, never from a browser-supplied limit.
drop function if exists public.webku_create_site(uuid, text, text);
create or replace function public.webku_create_site(
  p_user_id uuid, p_subdomain text, p_title text, p_max_sites integer
) returns public.webku_sites
language plpgsql security definer set search_path = '' as $$
declare created public.webku_sites;
begin
  if p_max_sites < 1 or p_max_sites > 100 then raise exception 'invalid_site_limit'; end if;
  perform 1 from public.profiles where id = p_user_id for update;
  if not found then raise exception 'profile_missing'; end if;
  if (select count(*) from public.webku_sites where user_id = p_user_id) >= p_max_sites then
    raise exception 'site_limit';
  end if;
  insert into public.webku_sites(user_id, subdomain, title)
  values (p_user_id, p_subdomain, p_title) returning * into created;
  return created;
end;
$$;
revoke all on function public.webku_create_site(uuid, text, text, integer) from public, anon, authenticated;
grant execute on function public.webku_create_site(uuid, text, text, integer) to service_role;

create or replace function public.webku_record_version(
  p_user_id uuid, p_site_id uuid, p_label text, p_title text, p_files jsonb, p_max_versions integer
) returns public.webku_versions
language plpgsql security definer set search_path = '' as $$
declare saved public.webku_versions;
begin
  if p_max_versions < 1 or p_max_versions > 100 then raise exception 'invalid_version_limit'; end if;
  if jsonb_typeof(p_files) <> 'object' or octet_length(p_files::text) > 2500000 then raise exception 'invalid_version_files'; end if;
  perform 1 from public.webku_sites where id = p_site_id and user_id = p_user_id for update;
  if not found then raise exception 'site_not_found'; end if;
  delete from public.webku_versions
  where id in (
    select id from public.webku_versions
    where site_id = p_site_id and user_id = p_user_id
    order by created_at desc, id desc
    offset p_max_versions - 1
  );
  insert into public.webku_versions(user_id, site_id, label, title, files)
  values (p_user_id, p_site_id, p_label, p_title, p_files)
  returning * into saved;
  return saved;
end;
$$;
revoke all on function public.webku_record_version(uuid, uuid, text, text, jsonb, integer) from public, anon, authenticated;
grant execute on function public.webku_record_version(uuid, uuid, text, text, jsonb, integer) to service_role;

create or replace function public.subscription_apply_payment(
  p_order_id text,
  p_invoice_id text,
  p_amount integer,
  p_total_amount integer,
  p_environment text
) returns table (result text, subscription_id uuid, starts_at timestamptz, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  o public.subscription_orders%rowtype;
  current_expiry timestamptz;
  start_time timestamptz;
  end_time timestamptz;
  new_subscription_id uuid;
begin
  select * into o from public.subscription_orders where order_id = p_order_id for update;
  if not found then raise exception 'order_not_found'; end if;
  if o.status = 'paid' then
    return query select 'already_processed'::text, s.id, s.starts_at, s.expires_at
      from public.subscriptions s where s.order_id = o.order_id;
    return;
  end if;
  if o.status <> 'pending' then raise exception 'order_not_pending'; end if;
  if o.invoice_id is distinct from p_invoice_id
    or o.amount <> p_amount
    or o.total_amount is distinct from p_total_amount
    or o.environment <> p_environment
  then raise exception 'payment_mismatch'; end if;
  if p_environment not in ('production', 'sandbox') then raise exception 'invalid_environment'; end if;

  perform 1 from public.profiles where id = o.user_id for update;
  if not found then raise exception 'profile_missing'; end if;
  select max(s.expires_at) into current_expiry
    from public.subscriptions s
    where s.user_id = o.user_id and s.status = 'active' and s.expires_at > now();
  start_time := greatest(now(), coalesce(current_expiry, now()));
  end_time := start_time + make_interval(months => o.duration_months);

  update public.subscription_orders set status = 'paid', paid_at = now() where id = o.id;
  insert into public.subscriptions(user_id, order_id, plan_key, duration_months, status, starts_at, expires_at)
  values (o.user_id, o.order_id, o.plan_key, o.duration_months, 'active', start_time, end_time)
  returning id into new_subscription_id;
  return query select 'activated'::text, new_subscription_id, start_time, end_time;
end;
$$;
revoke all on function public.subscription_apply_payment(text, text, integer, integer, text) from public, anon, authenticated;
grant execute on function public.subscription_apply_payment(text, text, integer, integer, text) to service_role;

create or replace function public.webku_record_page_view(p_site_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.webku_sites where id = p_site_id and status = 'published') then
    return;
  end if;
  insert into public.webku_daily_stats(site_id, visit_date, page_views)
  values (p_site_id, current_date, 1)
  on conflict (site_id, visit_date) do update
    set page_views = public.webku_daily_stats.page_views + 1;
end;
$$;
revoke all on function public.webku_record_page_view(uuid) from public, anon, authenticated;
grant execute on function public.webku_record_page_view(uuid) to service_role;
