# Deployment notes

## Hostinger Node.js web app

The site runs as one long-running Node server (`next start`). Unlike Vercel there is no
per-request CPU allowance to run out of, and the server keeps its own timers:

| What | When (IST) | How |
|---|---|---|
| Discovery scrape | 02:00, 08:00, 14:00, 20:00 | in-process timer (`apps/agents/src/launch.ts`), 40-minute budget, catches up a slot missed while the server was down |
| Deadline reminders | 09:00, 15:00, 21:00 | the server calls its own `/api/cron/reminders` (`apps/agents/src/jobs.ts`) |
| Onboarding mail | 09:00 | `/api/cron/mail` |
| Weekly digest | Monday 09:00 | `/api/cron/digest` |

No hPanel cron jobs are needed. `apps/web/vercel.json` is ignored on Hostinger.

### 1. MongoDB Atlas

Atlas → **Network Access** → add the Hostinger server IP **`145.79.212.23`**. Without it every
page fails with `MongooseServerSelectionError`. Remove `0.0.0.0/0` afterwards if it was only
there for Vercel.

### 2. Create the web app (hPanel → Websites → Add website → Node.js app)

Connect the GitHub repository (or upload a zip without `node_modules`, `.next` and `.env`).

| Setting | Value |
|---|---|
| Framework | Next.js |
| Node.js version | **22.x** (20.x also works; the repo needs ≥ 20.19) |
| Root directory | `/` (the repo root: it is a pnpm workspace) |
| Package manager | **pnpm** |
| Install command | `pnpm install --frozen-lockfile` |
| Build command | `pnpm build` |
| Start command | `pnpm start` |
| Output directory | `apps/web/.next` (only if hPanel asks) |

`pnpm start` runs `next start` in `apps/web`; it listens on the `PORT` Hostinger provides.

### 3. Environment variables (hPanel → the app → Environment variables)

Security settings (client-IP header, alerts) are listed in `docs/security-hardening.md`.

Copy every value from your production `.env` / Vercel project. Changes from Vercel:

- `NEXTAUTH_URL=https://www.hackathonfinder.in` (the canonical domain in `siteConfig.url`, never localhost).
- `CRON_SECRET` **must** be set: without it reminders, mail and the digest don't run.
- Leave `SCRAPE_SCHEDULER` and `JOB_SCHEDULER` empty (both default to on in production).
- Set `SERPER_API_KEY` (Google results) and/or `YOU_API_KEY` (You.com) for web, Instagram,
  LinkedIn and Facebook discovery. With both, Serper goes first and a run moves to You.com as
  soon as Serper refuses the key or runs out of credits. Without one those sources only read sitemaps and seed pages and
  show as **degraded**; the platform sources (Unstop, Devfolio, Devpost, Hack2skill, Luma, GDG, MLH,
  HackerEarth, Hack Club, lablab, KnowAFest) need no key.
- `ANTHROPIC_API_KEY` is optional: the summary writer and extractor fall back to rules without it.

Redeploy after changing variables.

### 4. Sign-in providers

- Google Cloud → Credentials → OAuth client → Authorised redirect URI:
  `https://www.hackathonfinder.in/api/auth/callback/google`
- GitHub → OAuth App → Authorization callback URL: `https://www.hackathonfinder.in/api/auth/callback/github`

These stay the same if the domain stays the same; add the temporary
`https://palevioletred-mandrill-148842.hostingersite.com/...` URLs only to test before switching DNS.

### 5. Domain

hPanel → the app → Domains → connect `www.hackathonfinder.in` and `hackathonfinder.in`, point DNS (A record to the server or
Hostinger nameservers), and enable SSL. Keep the existing MX/SPF/DKIM/DMARC records for mail.

### 6. Check after deploy

1. `https://<domain>/api/health` answers 200.
2. hPanel → the app → **Logs** shows, shortly after start:
   - `[scrape] scheduled scrapes at 02:00, 08:00, 14:00 and 20:00 Asia/Kolkata`
   - `[jobs] scheduled reminders (0 9,15,21 * * *), mail (0 9 * * *), digest (0 9 * * 1) Asia/Kolkata`
   - between 09:00 and 22:00 IST, a minute later: `[jobs] catch-up reminders: 200 …` and
     `catch-up mail: 200 …`. A `401` means `CRON_SECRET` differs from what the server reads.
3. Admin → Scraper → **Scrape now**: every platform source should finish **ok**.
4. Admin → Mail → send to self.

### Switching back off Vercel

Once the Hostinger site is live, disconnect or pause the Vercel project, or its cron jobs keep
calling the routes too. Running both is harmless (each scrape slot runs once; mail jobs only send
what is due), but it wastes Vercel's allowance.

## Vercel Hobby + GitHub

- Keep `Rohit94r/HackathonFinder.in` **public**. Hobby does not support collaboration
  on private repositories, so a private repo can block deployments with:
  `commit author did not have contributing access`.
- Commits must be authored by an account with access on Vercel (`rohit@hackathonfinder.in`).
  Local git identity for this checkout:
  ```bash
  git config user.name "Rohit Jadhav"
  git config user.email rohit@hackathonfinder.in
  ```
- After changing repository visibility or environment variables, push a new commit (or use
  Vercel → Deployments → Redeploy) so a fresh build picks up the change.

## Mail on Hostinger

- `SMTP_USER` is the single mailbox used for SMTP auth. All outgoing mail uses it; OTP/digest
  and daily alerts differ only by sender display name (`HackathonFinder` /
  `HackathonFinder Alerts`).
- Hostinger does not let external SMTP clients send as aliases — do not set separate
  `noreply@` / `alerts@` From addresses.
- MX, SPF, DKIM and DMARC must be verified in hPanel before testing delivery.
- Test after deploy: **Admin → Mail → send to self**, then sign in with each admin email
  (`rohit@`, `yash@`, `suresh@hackathonfinder.in`) and confirm the 6-digit OTP.
- Keep `SMTP_PASS` in the host's environment variables only (hPanel or Vercel). Never commit or paste it in chat.

## Onboarding mail automation

- A welcome mail goes out immediately after a successful sign-in. Five more follow daily at
  09:00 IST, then three at three-day gaps (day 8, 11 and 14). The sequence is nine emails and
  stops by itself.
- Existing accounts join on their next sign-in. **Admin → Mail → Automatic onboarding** can
  queue existing accounts (200 at a time), run anything due, test any step to the admin's inbox,
  restart the admin's own sequence, resume paused enrollments, and pause the whole automation.
- Delivery failures retry after six hours; after three failures the enrollment pauses and the
  admin panel shows the count so it can be resumed after mail settings are fixed.
- `/api/cron/mail` runs at 09:00 IST (the server's own timer on Hostinger; Vercel Cron at `03:30 UTC` on Vercel). It uses the same `CRON_SECRET` as the
  other cron routes; without it the route refuses to run.
- Every automated email includes one stop link. `GET /api/mail/stop?token=...` shows a
  confirmation page and the form posts back; this avoids mail scanners stopping a sequence just
  by opening the link. Manual admin mail is unchanged.

