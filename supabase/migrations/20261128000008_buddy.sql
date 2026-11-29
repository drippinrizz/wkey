-- The pivot: the product is the AI buddy. Buddies live in browser_sources as kind='avatar'
-- (they are OBS browser sources like everything before them). Old kinds stay valid so
-- existing rows don't violate the constraint; their surfaces are gone from the app.

alter table public.browser_sources drop constraint browser_sources_kind_check;
alter table public.browser_sources add constraint browser_sources_kind_check
  check (kind in ('widget', 'overlay', 'screen', 'avatar'));

-- one buddy per account (ensureBuddy upserts against this)
create unique index browser_sources_one_buddy_idx on public.browser_sources (user_id) where kind = 'avatar';
