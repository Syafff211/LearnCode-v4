-- WebKu: student-owned static websites and provider connections.
create table if not exists public.webku_sites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subdomain text not null unique,
  title text not null,
  files jsonb not null default '{"html":"<!doctype html>\n<html lang=\"id\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>WebKu</title>\n</head>\n<body>\n  <h1>Halo, WebKu!</h1>\n</body>\n</html>","css":"body { font-family: system-ui, sans-serif; padding: 2rem; }","js":"console.log(\"WebKu siap!\");"}'::jsonb,
  status text not null default 'draft' check (status in ('draft','deploying','published','disabled','error')),
  vercel_project_id text,
  deployment_id text,
  deployment_url text,
  cloudflare_record_ids jsonb not null default '[]'::jsonb,
  last_error text,
  published_at timestamptz,
  disabled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint webku_subdomain_format check (subdomain ~ '^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$'),
  constraint webku_title_length check (char_length(title) between 1 and 80),
  constraint webku_files_limit check (octet_length(files::text) <= 100000)
);
create index if not exists webku_sites_user_created_idx on public.webku_sites(user_id, created_at desc);
create index if not exists webku_sites_status_idx on public.webku_sites(status);
create trigger webku_sites_set_updated_at before update on public.webku_sites
for each row execute function public.set_updated_at();

create table if not exists public.webku_vercel_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  encrypted_access_token text not null,
  team_id text,
  vercel_user_id text,
  vercel_username text,
  installation_id text,
  token_expires_at timestamptz,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.webku_reports (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.webku_sites(id) on delete cascade,
  reporter_user_id uuid references auth.users(id) on delete set null,
  reason text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open','reviewed','disabled','dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  constraint webku_report_reason_length check (char_length(reason) between 1 and 80),
  constraint webku_report_details_length check (char_length(details) <= 1000)
);
create index if not exists webku_reports_open_idx on public.webku_reports(status, created_at desc);

alter table public.webku_sites enable row level security;
alter table public.webku_vercel_connections enable row level security;
alter table public.webku_reports enable row level security;
-- No direct client access; routes authenticate with Supabase and use narrowly scoped service-role queries.
revoke all on public.webku_sites, public.webku_vercel_connections, public.webku_reports from anon, authenticated;
grant all on public.webku_sites, public.webku_vercel_connections, public.webku_reports to service_role;

create or replace function public.webku_create_site(p_user_id uuid, p_subdomain text, p_title text)
returns public.webku_sites
language plpgsql
security definer
set search_path = ''
as $$
declare created public.webku_sites;
begin
  perform 1 from public.profiles where id = p_user_id for update;
  if not found then raise exception 'profile_missing'; end if;
  if (select count(*) from public.webku_sites where user_id = p_user_id) >= 3 then
    raise exception 'site_limit';
  end if;
  insert into public.webku_sites(user_id, subdomain, title)
  values (p_user_id, p_subdomain, p_title) returning * into created;
  return created;
end;
$$;
revoke all on function public.webku_create_site(uuid,text,text) from public, anon, authenticated;
grant execute on function public.webku_create_site(uuid,text,text) to service_role;
