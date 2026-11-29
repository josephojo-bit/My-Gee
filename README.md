# My Gee

A mobile-first Progressive Web App (PWA) for **My Gee**, helping members of a Gee Circle regularly connect with one another over WhatsApp, calls, voice/video messages, and in-person meetups.

## Stack

- React + TypeScript + Vite + Tailwind CSS
- React Router (`BrowserRouter` with deep-link support such as `/join/:code`)
- `@supabase/supabase-js` (browser client calling Supabase RPCs only — no server or database migrations in this repo)

## Configuration

Only public Supabase values are used in the frontend. **Never** put a `service_role` or secret key anywhere in this project.

You can provide the public Supabase URL and anon/publishable key via environment variables:

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
```

The client (`src/lib/supabase.ts`) reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` first and falls back to `src/supabaseConfig.ts`.

## Running Locally

```bash
npm install
npm run dev
```

Build and type-check for production:

```bash
npm run lint
npm run build
```

## Deployment & PWA

Ready-to-use deployment files are included for:

- **Netlify**: `netlify.toml` (plus `public/_redirects` and `public/_headers`)
- **Vercel**: `vercel.json`
- **Cloudflare Pages**: `public/_redirects` and `public/_headers` (build command `npm run build`, output directory `dist`)
- **AI Studio Publish**: uses `npm run build` and serves `dist/`

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your hosting provider's environment variables. All platforms are configured with an SPA fallback to `/index.html` so direct invite links like `/join/ABCD2345` open properly, along with security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, and `Content-Security-Policy`).

The PWA manifest (`public/manifest.webmanifest`) includes `192x192`, `512x512`, and `512x512` maskable icons, `display: "standalone"`, and a static-assets-only service worker (`public/sw.js`) that never caches API or Supabase responses.

## Supabase Backend Functions Used

All data access uses `supabase.rpc('function_name', { ... })`:

### Profile & Reminders
- `save_profile` (`p_name`, `p_whatsapp`, `p_consent`)
- `set_reminder_preference` (`p_enabled`)
- `my_reminders` (`p_limit`)
- `mark_reminders_read` (`p_ids` optional)
- `unread_reminder_count`

### Circles & Membership
- `list_my_circles`
- `create_circle` (`p_name`, `p_type`, `p_cycle`, `p_gees_per_cycle`, `p_accepted_types`, `p_verification_method`)
- `join_circle` (`p_invite_code`)
- `get_invite_code` (`p_circle_id`)
- `regenerate_invite_code` (`p_circle_id`)
- `update_circle` (`p_circle_id`, `p_name`, `p_type`, `p_cycle`, `p_gees_per_cycle`, `p_accepted_types`, `p_verification_method`)
- `start_cycle_now` (`p_circle_id`)
- `circle_dashboard` (`p_circle_id`)
- `circle_members_list` (`p_circle_id`)
- `set_member_role` (`p_circle_id`, `p_user_id`, `p_role`)
- `set_member_status` (`p_circle_id`, `p_user_id`, `p_status`)
- `remove_member` (`p_circle_id`, `p_user_id`)
- `leave_circle` (`p_circle_id`)

### Gees & Verification
- `my_gees` (`p_circle_id`)
- `my_streak` (`p_circle_id`)
- `start_gee` (`p_assignment_id`)
- `complete_gee` (`p_assignment_id`, `p_interaction_type`)
- `verify_gee_code` (`p_assignment_id`, `p_code`)
- `confirm_gee` (`p_assignment_id`)
- `deny_gee` (`p_assignment_id`)
- `get_gee_code` (`p_assignment_id`)
