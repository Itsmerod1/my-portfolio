# Portfolio website with Admin Dashboard

Plain HTML, CSS and JavaScript on the front end. Supabase provides the login, database, file storage and security (Row Level Security). There is no build step.

## What you get

- Public site (`index.html`): hero with typing animation, About, Skills, Projects (search, category filter, sort, featured, load more), Certificates, Contact form, Footer, dark/light mode.
- Project page (`pages/project-details.html?slug=...`): full description, technologies, links, screenshot gallery.
- Admin (`/admin/login`): Dashboard, Projects, Certificates, Skills, Messages, Profile, Settings. All of them read and write real Supabase data.

## Folder structure

```
index.html
pages/project-details.html
admin/            login, dashboard, projects, certificates, skills, messages, profile, settings (.html)
assets/css/       theme.css (design system), public.css, admin.css
assets/js/shared/ ui.js (toasts, modals, icons, theme), storage.js (validated uploads)
assets/js/public/ main.js, project-details.js, common.js
assets/js/admin/  one module per admin page + shell.js (login guard + layout)
config/supabase.js   <- your Supabase URL + anon key go here
supabase/schema.sql  <- tables, indexes, RLS policies, storage buckets
vercel.json / netlify.toml
```

## Setup and deployment (follow in order)

### 1. Create a Supabase project
supabase.com > New project. Save the database password somewhere safe.

### 2. Create tables, security and storage buckets
Supabase > SQL Editor > New query > paste all of `supabase/schema.sql` > Run.
This creates the 8 tables, indexes, validation rules, RLS policies, the four buckets (`profile-images`, `project-images`, `certificates`, `documents`) and their upload policies, and your starting profile.

Check it worked:
```sql
select tablename, rowsecurity from pg_tables where schemaname = 'public' order by 1;  -- every row true
select id, public, file_size_limit from storage.buckets;                               -- 4 buckets
```

### 3. Configure authentication
- Authentication > Providers > Email: keep Email enabled.
- Turn OFF "Allow new users to sign up" (so nobody can register).
- Authentication > URL Configuration: set Site URL to your deployed site (step 8), e.g. `https://yourname.vercel.app`. Add `http://localhost:3000` under Redirect URLs for local testing.

### 4. Create the initial administrator securely
1. Authentication > Users > Add user > Create new user. Enter your email and a strong password, tick Auto Confirm User.
2. Copy the new user's UID, then run in the SQL Editor:
```sql
insert into public.admins (user_id) values ('PASTE-THE-UID-HERE');
```
Only users listed in `admins` can pass the dashboard guard and the database policies.

### 5. Add your Supabase keys
Project Settings > API. Copy the Project URL and the `anon` / publishable key into `config/supabase.js`.
The anon key is designed to be public: RLS decides what it can do. Never use the `service_role` key anywhere in this project. `.env.example` just documents the two values because this site has no build step.

### 6. Test locally
```
npx serve .
```
Open http://localhost:3000 (the site) and http://localhost:3000/admin/login. Use `npx serve` or VS Code Live Server. Opening the files by double-click will not work because the pages use root paths and ES modules.

### 7. Put the code on GitHub
```
git init
git add .
git commit -m "Portfolio website"
git branch -M main
git remote add origin https://github.com/itsmerod1/portfolio.git
git push -u origin main
```
The anon key in `config/supabase.js` is safe to commit. Never commit the service_role key or your database password.

### 8. Deploy the frontend
Vercel: Add New > Project > import the repo. Framework preset "Other", no build command, output directory left empty (root). Deploy.
Netlify: Add new site > Import from Git > build command empty, publish directory `.`.
Both configs (`vercel.json`, `netlify.toml`) are included. `/admin/login` works as a clean URL.

### 9. Configure production URLs
Go back to Supabase > Authentication > URL Configuration and set the Site URL to your real domain. Add custom domains to Redirect URLs if you use one.

### 10. Test the deployed website
- Open `/admin/login`, sign in with the admin account.
- Profile: upload a picture and a PDF CV, fill in About and Contact details, save.
- Settings: add social links, change the accent color, save.
- Skills: add a few. Certificates: add one with an image.
- Projects > Add project: fill the form, upload a thumbnail and 2+ screenshots, tick Published, create.
- Open the public site in a private window: the project appears immediately. Click View Details and check the gallery.
- Untick Published (or press Unpublish): it disappears from the public site but stays in the dashboard.
- Send a message through the contact form: it shows in Admin > Messages with an unread badge.
- Delete a project: its files disappear from Storage > project-images.

### 11. Security checks (optional but recommended)
In a private window (not logged in), open the browser console on your site and try:
```js
// should return only published projects
await (await fetch(SUPABASE_URL + '/rest/v1/projects?select=title,is_published', {headers:{apikey: ANON_KEY}})).json()
// should return [] (visitors cannot read messages)
await (await fetch(SUPABASE_URL + '/rest/v1/messages?select=*', {headers:{apikey: ANON_KEY}})).json()
```

## How the security works
- Visitors (anon key) can read the profile, settings, skills, certificates and published projects only, and can insert contact messages (always unread).
- Writes to every table and every storage bucket require `public.is_admin()`, which checks the `admins` table.
- Sign-ups are disabled, and even a stray account cannot manage anything unless you add it to `admins`.
- User text is escaped before rendering and database URLs are limited to http(s).

## Notes
- File limits: images 2 MB (profile) or 5 MB (projects, certificates) as JPG/PNG/WebP; CV as PDF up to 10 MB. Enforced in the browser and by the bucket settings.
- Deleting a project deletes its rows and its uploaded files. Replacing a thumbnail, picture, certificate image or CV removes the old file.
- The contact form has a hidden honeypot field and a 30 second cooldown. Supabase does not rate limit inserts by default; if you get spam, add a CAPTCHA or an Edge Function later.
- Supabase free projects pause after a period of inactivity. Open the dashboard now and then, or upgrade, so the site stays online.
