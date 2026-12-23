# Raju Sir's Pathshala

React + Vite frontend for the protected student notes portal, with Supabase Auth, Postgres/RLS, private Storage, and an Edge Function that renders individually watermarked page images.

## Local setup

1. Copy `.env.example` to `.env.local` and fill in the Supabase project URL and publishable key (or legacy anon key).
2. In the Supabase SQL Editor, run `supabase/schema.sql`.
   To enable teacher-side student deletion on an existing project, also run `supabase/migrations/20261223205000_delete_student_account.sql` in the SQL Editor.
   If you already ran an earlier version, rerun it to update the default portal branding, or run:

   ```sql
   update public.portal_settings
   set institute_name = 'Raju Sir''s Pathshala', teacher_name = 'Raju Sir'
   where id = 1;
   ```
3. Install packages and start the frontend:

   ```sh
   npm install
   npm run dev
   ```

4. Create the teacher account through `/register`, verify its email if email confirmation is enabled, and sign in once. For an existing project, run this updated trigger function in the Supabase SQL Editor so trusted database-owner updates can promote profiles while app users remain protected:

   ```sql
   create or replace function public.protect_profile_sensitive_columns()
   returns trigger
   language plpgsql
   security definer
   set search_path = ''
   as $$
   begin
     if session_user <> 'postgres' and not public.is_admin() then
       new.role := old.role;
       new.is_paid := old.is_paid;
       new.full_name := old.full_name;
       new.phone := old.phone;
       new.email := old.email;
       new.batch := old.batch;
     end if;
     return new;
   end;
   $$;
   ```

   Then promote the account:

   ```sql
   update public.profiles
   set role = 'admin', is_paid = true
   where email = 'teacher@example.com';
   ```

5. Deploy the rendering function:

   ```sh
   supabase functions deploy get-note-page
   ```

The function uses the Supabase-provided `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` environment values. It validates the user JWT, paid/admin status, batch, and active-device token before accessing the private `raw-notes` bucket.

## Deployment

Build with `npm run build`. Deploy the `dist` directory as a Cloudflare Pages site and configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (or `VITE_SUPABASE_ANON_KEY`) as build environment variables. Configure the Pages SPA fallback to serve `index.html` for client-side routes.

## Reader security notes

Raw PDFs remain in a private bucket and are fetched only by the Edge Function. Each requested page is rendered and watermarked server-side, then returned as three image strips for canvas assembly. The client also blocks common copy/print shortcuts, context menus, and obscures the reader when focus is lost. Browser-level controls are deterrents only; content visible on a screen can still be captured.

The renderer uses `pdfjs-dist` with `@napi-rs/canvas`. Confirm those npm packages are supported by the selected Supabase Edge Runtime version before production rollout; the function intentionally fails closed if server-side rendering fails.
