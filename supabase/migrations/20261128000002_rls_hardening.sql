-- RLS hardening (security review 2026-11-28).
-- All writes go through the app server (validated, rate-limited, quota-checked). The Supabase data API
-- (anon / authenticated keys) is read-only for user-owned tables, and profile edits are limited to
-- harmless columns, so nobody can bypass server validation with the public anon key.

-- profiles: only display name / avatar / marketing preference are user-editable
drop policy if exists profiles_self_update on public.profiles;
revoke update on public.profiles from anon, authenticated;
grant update (display_name, avatar_url, marketing_opt_in) on public.profiles to authenticated;
create policy profiles_self_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- user-owned content: read own rows only; writes are server-side
drop policy if exists brand_own on public.brand_profiles;
create policy brand_own_read on public.brand_profiles for select to authenticated using (user_id = auth.uid());

drop policy if exists projects_own on public.projects;
create policy projects_own_read on public.projects for select to authenticated using (user_id = auth.uid());

drop policy if exists browser_sources_own on public.browser_sources;
create policy browser_sources_own_read on public.browser_sources for select to authenticated using (user_id = auth.uid());

drop policy if exists media_kits_own on public.media_kits;
create policy media_kits_own_read on public.media_kits for select to authenticated using (user_id = auth.uid());

revoke insert, update, delete on public.brand_profiles, public.projects, public.browser_sources, public.media_kits from anon, authenticated;

-- browser-source tokens are always server-generated 144-bit values (24+ base64url chars)
alter table public.browser_sources add constraint browser_sources_token_format check (token ~ '^[A-Za-z0-9_-]{24,}$');
