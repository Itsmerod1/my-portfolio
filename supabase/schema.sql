-- =====================================================================
-- PORTFOLIO + ADMIN DASHBOARD | Schema, RLS, Storage
-- Run once in Supabase Dashboard > SQL Editor on a fresh project.
-- =====================================================================
create extension if not exists "pgcrypto";

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

-- ---------- Admins ----------
create table public.admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- Profile (single row) ----------
create table public.profiles (
  id int primary key default 1 check (id = 1),
  full_name text not null,
  nickname text,
  title text,
  typing_roles text[] not null default '{}',
  intro text,
  about text,
  education text,
  school text,
  specialization text,
  interests text,
  goals text,
  email text,
  phone text,
  location text,
  profile_image_url text,
  profile_image_path text,
  cv_url text,
  cv_path text,
  github_url text,
  linkedin_url text,
  facebook_url text,
  twitter_url text,
  instagram_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Projects ----------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 150),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  short_description text not null check (char_length(short_description) <= 300),
  description text,
  category text not null check (category in (
    'Web Development','Desktop Applications','Mobile Applications',
    'Database Systems','Academic Projects','Other Projects')),
  tech_stack text[] not null default '{}',
  status text not null default 'Completed' check (status in ('Completed','In Progress','Planned','On Hold')),
  github_url text check (github_url is null or github_url ~* '^https?://'),
  demo_url text check (demo_url is null or demo_url ~* '^https?://'),
  thumbnail_url text,
  thumbnail_path text,
  is_featured boolean not null default false,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_published_created_idx on public.projects (is_published, created_at desc);
create index projects_category_idx on public.projects (category);
create index projects_featured_idx on public.projects (is_featured) where is_featured;
create index projects_tech_gin_idx on public.projects using gin (tech_stack);

create table public.project_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  image_url text not null,
  image_path text not null,
  caption text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index project_images_project_idx on public.project_images (project_id, sort_order);

-- ---------- Skills ----------
create table public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  category text not null check (category in (
    'Programming Languages','Frontend Development','Backend Development',
    'Database Management','Development Tools','Other Technical Skills')),
  level int not null default 50 check (level between 0 and 100),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (category, name)
);
create index skills_category_idx on public.skills (category, sort_order);

-- ---------- Certificates ----------
create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 150),
  organization text not null,
  date_issued date,
  description text,
  image_url text,
  image_path text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index certificates_order_idx on public.certificates (sort_order, date_issued desc);

-- ---------- Messages ----------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 100),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  subject text not null check (char_length(subject) between 2 and 150),
  message text not null check (char_length(message) between 5 and 5000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index messages_created_idx on public.messages (created_at desc);
create index messages_unread_idx on public.messages (is_read) where not is_read;

-- ---------- Site settings (single row) ----------
create table public.site_settings (
  id int primary key default 1 check (id = 1),
  site_title text not null default 'Portfolio',
  meta_description text,
  og_image_url text,
  accent_color text not null default '#ec4899' check (accent_color ~* '^#[0-9a-f]{6}$'),
  footer_text text,
  show_about boolean not null default true,
  show_skills boolean not null default true,
  show_projects boolean not null default true,
  show_certificates boolean not null default true,
  show_contact boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger trg_projects_updated before update on public.projects for each row execute function public.set_updated_at();
create trigger trg_skills_updated before update on public.skills for each row execute function public.set_updated_at();
create trigger trg_certificates_updated before update on public.certificates for each row execute function public.set_updated_at();
create trigger trg_settings_updated before update on public.site_settings for each row execute function public.set_updated_at();

-- ---------- Seed (only information provided by the owner) ----------
insert into public.profiles (id, full_name, nickname, title, typing_roles, education, school, specialization, github_url)
values (1, 'Roderick N. Sarmiento', 'rodx', 'BSIT Student',
  array['BSIT Student','Database System Technology'],
  'Bachelor of Science in Information Technology (BSIT)',
  'Nueva Ecija University of Science and Technology – San Isidro Campus',
  'Database System Technology',
  'https://github.com/itsmerod1');

insert into public.site_settings (id, site_title, footer_text)
values (1, 'Roderick N. Sarmiento | Portfolio', '© Roderick N. Sarmiento. All rights reserved.');

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
alter table public.admins enable row level security;
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_images enable row level security;
alter table public.skills enable row level security;
alter table public.certificates enable row level security;
alter table public.messages enable row level security;
alter table public.site_settings enable row level security;

create policy "admins: read own row" on public.admins for select to authenticated using (user_id = auth.uid());

create policy "profiles: public read" on public.profiles for select to anon, authenticated using (true);
create policy "profiles: admin write" on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "settings: public read" on public.site_settings for select to anon, authenticated using (true);
create policy "settings: admin write" on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "projects: public read published" on public.projects for select to anon, authenticated using (is_published = true);
create policy "projects: admin all" on public.projects for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "project_images: public read" on public.project_images for select to anon, authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.is_published));
create policy "project_images: admin all" on public.project_images for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "skills: public read" on public.skills for select to anon, authenticated using (true);
create policy "skills: admin write" on public.skills for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "certificates: public read" on public.certificates for select to anon, authenticated using (true);
create policy "certificates: admin write" on public.certificates for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "messages: public insert" on public.messages for insert to anon, authenticated with check (is_read = false);
create policy "messages: admin read" on public.messages for select to authenticated using (public.is_admin());
create policy "messages: admin update" on public.messages for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "messages: admin delete" on public.messages for delete to authenticated using (public.is_admin());

-- =====================================================================
-- STORAGE
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('profile-images','profile-images',true,2097152,array['image/jpeg','image/png','image/webp']),
  ('project-images','project-images',true,5242880,array['image/jpeg','image/png','image/webp']),
  ('certificates','certificates',true,5242880,array['image/jpeg','image/png','image/webp']),
  ('documents','documents',true,10485760,array['application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "storage: admin insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('profile-images','project-images','certificates','documents') and public.is_admin());
create policy "storage: admin update" on storage.objects for update to authenticated
  using (bucket_id in ('profile-images','project-images','certificates','documents') and public.is_admin())
  with check (bucket_id in ('profile-images','project-images','certificates','documents') and public.is_admin());
create policy "storage: admin delete" on storage.objects for delete to authenticated
  using (bucket_id in ('profile-images','project-images','certificates','documents') and public.is_admin());
create policy "storage: admin list" on storage.objects for select to authenticated
  using (bucket_id in ('profile-images','project-images','certificates','documents') and public.is_admin());
