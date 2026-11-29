# 30-day work sheet — HackathonFinder.in

**Window:** 29 Nov 2026 → 28 Dec 2026 · **Owners:** Rohit (product/security/ops), Yash (community platforms), Suresh (marketing/content)

**Agreed decision:** mail from `hello@hackathonfinder.in` is fine for launch. OTP, alerts and admin mail use the same authenticated mailbox with different display names (`HackathonFinder` / `HackathonFinder Alerts`). Reply-To: `hello@hackathonfinder.in`. Do not re-add alias senders on Hostinger SMTP.

---

## 1. Ownership at a glance

| Owner | Owns | Primary output | Done means |
| --- | --- | --- | --- |
| **Rohit** | Mail, admin, product distribution, security, incident response | Working production system + weekly release | All 3 admins verified, mail/alerts/cron healthy, no secrets leaked, fast rollback |
| **Yash** | Instagram, LinkedIn, WhatsApp + Discord community surfaces | Three joinable groups + Discord + live links across the site | A student can find and join any group in ≤2 clicks from `/community` |
| **Suresh** | Posters, motion videos, daily posting, marketing calendar | 5 videos + 5 posters + 30 days of posts | Every account posts daily with correct deadlines and one CTA |

**Shared rules**
- Every external link gets UTM: `?utm_source=ig|li|wa|discord&utm_medium=social&utm_campaign=hf-launch`.
- Never post an unverified deadline — check `/api/hackathons` or admin listing first.
- Support/contact in captions: `hello@hackathonfinder.in`; legal/privacy: `support@hackathonfinder.in`.
- No credentials in chat, Docs, issues or commits. Rotate, don't reuse.

---

## 2. Rohit — mail, admin, distribution, security

### Week 1 — lock down the foundation
- [ ] **Revoke the previously exposed Hostinger app password** and generate a new one. Put it only in Vercel `SMTP_PASS`.
- [ ] Confirm Vercel env: `SMTP_HOST`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=hello@hackathonfinder.in`, `EMAIL_FROM`, `REPLY_TO_EMAIL`, `ADMIN_EMAILS`.
- [ ] Delete legacy vars `ALERTS_EMAIL_FROM` and `SMTP_FROM`.
- [ ] Redeploy and verify `/api/health` reports email = up.
- [ ] Send test from **Admin → Mail → test to self**; confirm envelope sender is `hello@` and Reply-To works.
- [ ] Verify OTP for `rohit@`, `yash@`, `suresh@hackathonfinder.in` and confirm all three reach `/admin`.
- [ ] Re-check PostHog: no events/replay before consent, off on `/admin`, DNT/GPC respected.

### Week 2 — distribution
- [ ] Confirm public repo + correct commit authors remain in place; no force-push surprises for teammates.
- [ ] Verify `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `opengraph-image`, social cards after deploy.
- [ ] Verify third-card login gate: popup once per browser, navigation never blocked.
- [ ] Publish a short rollback note (last known good commit + how to redeploy it).

### Week 3 — operations
- [ ] Run daily reminder cron once manually and confirm "HackathonFinder Alerts" mail arrives.
- [ ] Check digest signup → delivery path end to end.
- [ ] Clear admin moderation queue; confirm remove/restore/pin works on threads and team posts.
- [ ] Start an incident log: date, symptom, cause, fix, follow-up.

### Week 4 — harden + prepare phase 2
- [ ] Review rate limits on auth, mail, scrape and cron endpoints.
- [ ] Accessibility/performance pass on listing and admin pages (Lighthouse or equivalent).
- [ ] Write the phase-2 spec only: read-only GraphQL BFF at `/api/graphql` + `runScrape({ connectors })` discovery seam. **No implementation this month.**
- [ ] Month-end status note: what shipped, what is next, owner for each.

**Daily (10 min):** `/api/health`, failed sends/bounces, admin queue, error logs.

---

## 3. Yash — Instagram, LinkedIn, WhatsApp + Discord

### Week 1 — claim and configure
- [ ] Secure brand handles: Instagram `@hackathonfinder`, LinkedIn **company page** "HackathonFinder", WhatsApp Business/Community, Discord server.
- [ ] Define the **three WhatsApp groups** (canonical names, descriptions, rules, admin list):
  1. `HF — All Updates` (deadlines, drops, announcements)
  2. `HF — City Chapter` (local meetups, city-specific hackathons)
  3. `HF — Team Finder` (find teammates, roles, skill tags)
- [ ] Create Discord server with channels: `#announcements`, `#hackathons`, `#team-up`, `#resources`, `#feedback`; roles: Student, Organizer, Verified; verification + welcome message.
- [ ] Set one permanent invite link per group; store links in a password manager / shared doc, not in chat.

### Week 2 — wire into the site
- [ ] Update `apps/web/src/data/siteConfig.ts`: real `instagram`, `linkedin`, `whatsapp`, `discord` values.
- [ ] Populate `cityGroups` with the three groups (or map city → WhatsApp group) so `/community` shows real **Join** buttons instead of "Starting soon".
- [ ] Confirm `activeSocials` exposes exactly the channels that have a live link; update Footer, SEO `sameAs`, `llms.txt`, About page.
- [ ] Refresh `/community` copy: three groups, Discord, guidelines, expected behaviour, reporting path.
- [ ] Add a small "Choose your group" hub on `/community` (cards + join buttons) if the sidebar alone is not obvious on mobile.
- [ ] Typecheck, test, build; verify every social link on desktop and mobile.

### Week 3 — join experience
- [ ] Add short tracking params to join links and record which group converts.
- [ ] Make group rules + moderation explicit (no spam, no paid-promotion without approval, respect students).
- [ ] Connect Team Finder to the `HF — Team Finder` group with a clear CTA from `/teams`.
- [ ] Make sure joining a group never requires giving site credentials; keep sign-in optional for reading.

### Week 4 — QA and hand-over
- [ ] Link checker across site, footer, About, schema, blog/news.
- [ ] Check QR codes / short links used by Suresh resolve correctly.
- [ ] Hand Suresh a one-page "where to post what" sheet + the canonical link list.
- [ ] Note next improvements (e.g., first-class membership model) in backlog — do not build this month.

---

## 4. Suresh — posters, motion videos, daily posting

### Core kit (ship by 5 Dec)
| # | Video (9:16, 20–45s) | Matching poster (1080×1350) | Type |
| --- | --- | --- | --- |
| 1 | "What is HackathonFinder?" explainer | Same hook as static card | Informative |
| 2 | "3 hackathons closing this week" template | Deadline countdown card | Announcement |
| 3 | "Find your first team in 60 seconds" | Team Finder card | Informative |
| 4 | "Beginner checklist before you register" | Checklist carousel cover | Informative |
| 5 | "Our community is live" (WhatsApp + Discord) | Join-the-community card | Announcement |

** Naming:** `HF-W{n}-{platform}-{item}-{v1}.mp4` / `.png` in `public/brand/` or the shared drive. Keep editable source files.
** Brand:** consistent logo, colours, one typeface, caption-safe area, `hackathonfinder.in` in every asset.

### Daily cadence (30 days)
| Time (IST) | Channel | Content |
| --- | --- | --- |
| 08:00 | WhatsApp groups | One line + one live deadline + join/link |
| 10:30 | Instagram feed/reel | Core-kit variant or deadline reel, 3–5 hashtags |
| 13:00 | Instagram stories | Poll / countdown / repost of a student win |
| 18:30 | LinkedIn page | Informative post or community announcement, link to site |
| 21:00 | All | Quick check: replies, joins, saves, link clicks |

**Weekly themes**
- **W1 (29 Nov–5 Dec):** Launch — who we are, community launch, first deadlines.
- **W2 (6–12 Dec):** Deadline alerts — "apply by…" and reminder culture.
- **W3 (13–19 Dec):** Teams & community — Team Finder, Discord, city groups.
- **W4 (20–26 Dec):** Wins & year-end — student results, "how to start in 2027".
- **27–28 Dec:** Recap + best-of, then hand over the calendar to Rohit/Yash for Jan.

### Tracker (fill daily)
| Day | Asset | IG | LinkedIn | WhatsApp | Link/UTM | Result |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | V1 + P1 | [ ] | [ ] | [ ] | — | — |

**Quality gate before posting:** deadline verified · link works · CTA clear · no claim without source · contact `hello@hackathonfinder.in`.

---

## 5. Dependencies and risks

| Item | Depends on | Owner | Risk / mitigation |
| --- | --- | --- | --- |
| Live join buttons | Yash creating the actual groups | Yash | If a group is not ready, keep it hidden via `activeSocials` rather than showing a dead link |
| Daily deadline posts | Admin listing data being current | Rohit → Suresh | If data is stale, post evergreen explainer instead |
| Mail trust | Rotated `SMTP_PASS` + Vercel env | Rohit | Rotate first; never paste secrets in chat |
| Admin access | OTP verification on domain emails | Rohit | Verify all three before handing admin to Yash/Suresh |
| Force-push history rewrite | Teammates' local clones | Rohit | Everyone runs `git fetch && git reset --hard origin/main` once |

---

## 6. Backlog (not this month)

- Multi-source ingestion pipeline via `runScrape({ connectors })` with separate agent/lock/cron.
- Read-only GraphQL BFF at `/api/graphql` (REST stays source of truth; no GraphOS/Hasura).
- First-class community membership model in DB (join state, roles, badges).
- Separate From addresses for OTP vs alerts (needs Resend or a second full SMTP mailbox).
