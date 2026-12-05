-- Festival offer: owner switch + list of FREE ITEMS customers can choose from (Msimamizi -> Tovuti).
-- Run once in the Supabase SQL editor. Safe to run again.
alter table public.site_flags add column if not exists festival_offer_on boolean not null default false;
alter table public.site_flags add column if not exists festival_offer_text text;
alter table public.site_flags add column if not exists festival_free_items jsonb not null default '[]'::jsonb;
