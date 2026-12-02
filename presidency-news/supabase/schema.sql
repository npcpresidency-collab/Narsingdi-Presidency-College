-- =====================================================================
-- Presidency News  |  Supabase schema
-- Run this whole file once in: Supabase Dashboard > SQL Editor > New query
-- =====================================================================

create extension if not exists pgcrypto;

-- 1) Who may use the admin panel -------------------------------------------
create table if not exists public.admins (
  email text primary key
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

-- 2) Categories -------------------------------------------------------------
create table if not exists public.categories (
  slug text primary key,
  name text not null,
  sort integer not null default 0
);

insert into public.categories (slug, name, sort) values
  ('college-news', 'কলেজ সংবাদ', 0),
  ('notice', 'নোটিশ', 1),
  ('admission', 'ভর্তি', 2),
  ('results', 'ফলাফল', 3),
  ('education', 'শিক্ষা', 4),
  ('sports', 'ক্রীড়া', 5),
  ('culture', 'সাংস্কৃতিক', 6),
  ('campus', 'ক্যাম্পাস', 7),
  ('achievement', 'অর্জন', 8),
  ('memories', 'স্মৃতির পাতা', 9)
on conflict (slug) do nothing;

-- 3) Articles ---------------------------------------------------------------
create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null default '',
  body text not null default '',
  image_url text,
  image_caption text not null default '',
  category text references public.categories (slug) on update cascade on delete set null,
  author text not null default 'নিউজ ডেস্ক',
  status text not null default 'draft' check (status in ('draft', 'published')),
  is_featured boolean not null default false,
  is_breaking boolean not null default false,
  views integer not null default 0,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists articles_published_idx on public.articles (status, published_at desc);
create index if not exists articles_category_idx on public.articles (category, published_at desc);
create index if not exists articles_views_idx on public.articles (views desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists articles_touch on public.articles;
create trigger articles_touch before update on public.articles
for each row execute function public.touch_updated_at();

-- 4) Page-view counter (callable by visitors, changes nothing else) -----------
create or replace function public.increment_views(p_id uuid)
returns void
language sql security definer set search_path = public
as $$
  update public.articles set views = views + 1 where id = p_id and status = 'published';
$$;
grant execute on function public.increment_views(uuid) to anon, authenticated;

-- 5) Row Level Security -----------------------------------------------------
alter table public.admins     enable row level security;
alter table public.categories enable row level security;
alter table public.articles   enable row level security;

drop policy if exists "admins read self" on public.admins;
create policy "admins read self" on public.admins
  for select to authenticated using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists "categories public read" on public.categories;
create policy "categories public read" on public.categories
  for select to anon, authenticated using (true);

drop policy if exists "categories admin write" on public.categories;
create policy "categories admin write" on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "articles public read" on public.articles;
create policy "articles public read" on public.articles
  for select to anon, authenticated using (status = 'published' and published_at <= now());

drop policy if exists "articles admin all" on public.articles;
create policy "articles admin all" on public.articles
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- 6) Image storage -------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('news-images', 'news-images', true)
on conflict (id) do nothing;

drop policy if exists "news images public read" on storage.objects;
create policy "news images public read" on storage.objects
  for select using (bucket_id = 'news-images');

drop policy if exists "news images admin insert" on storage.objects;
create policy "news images admin insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'news-images' and public.is_admin());

drop policy if exists "news images admin update" on storage.objects;
create policy "news images admin update" on storage.objects
  for update to authenticated using (bucket_id = 'news-images' and public.is_admin());

drop policy if exists "news images admin delete" on storage.objects;
create policy "news images admin delete" on storage.objects
  for delete to authenticated using (bucket_id = 'news-images' and public.is_admin());

-- 7) Make yourself an admin (replace the email, then run) -------------------------
-- First create this user in: Authentication > Users > Add user (Create new user)
-- insert into public.admins (email) values ('your-email@example.com');
