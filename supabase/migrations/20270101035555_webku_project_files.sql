-- Allow bounded Vercel-compatible project source manifests while keeping the
-- existing per-user table and RLS model unchanged.
alter table public.webku_sites drop constraint if exists webku_files_limit;
alter table public.webku_sites add constraint webku_files_limit
  check (octet_length(files::text) <= 12000000);
