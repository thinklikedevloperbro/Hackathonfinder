# Security hardening (December 2026 incident)

Bots were creating accounts (HF943 B, HFTpl, HFAlpha, OTP Probe, QA Probe, HFMARK7f3a, …) with
throwaway inboxes (guerrillamailblock.com, mailinator.com), probing the OTP flow and submitting HTML and
template-injection payloads. This document covers what changed, how to deploy it, and how to roll back.

## What changed

| Area | Before | Now |
|---|---|---|
| Sign-up | User + public profile created at once, before the email was confirmed | `PendingRegistration` only (24 h TTL). The User is created when the emailed code is entered |
| Codes | 4 digits, in-memory limits | 6 digits from `crypto.randomInt`, HMAC-stored, 10 min, single use, 5 attempts counted atomically, 60 s resend cooldown, 5 sends per sign-up, 4/h and 10/day per mailbox, old code invalidated on resend |
| Enumeration | `409 account exists`, different OTP errors | Identical answers; existing owners get a "you already have an account" email (1 per 6 h) |
| Disposable email | Not checked | 11,099-domain list (subdomains too) + `DISPOSABLE_EMAIL_BLOCKLIST` / `DISPOSABLE_EMAIL_ALLOWLIST` |
| Bot check | None | No "I'm human" click. An invisible trap field on the sign-up form: bots that fill it get a normal-looking answer, but nothing is created or emailed (logged as `honeypot`) |
| Device signal | None | FingerprintJS (open source, MIT, no calls to fingerprint.com) on the auth forms; per-device limits, risk score, device blocks. Stored only as a keyed hash |
| Rate limits | In-process memory (reset on restart, per process) | MongoDB `RateLimitBucket`, atomic and shared by every process; per IP, /24 network, account, email and device; sliding window; lockouts. Sign-in counts only wrong passwords, so students sharing a college or mobile IP never block each other |
| Client IP | Left-most `X-Forwarded-For` (typed by the client) as a fallback | `TRUST_PROXY_HEADER` / `TRUSTED_PROXY_COUNT`; never the left-most entry |
| CSRF | Admin routes only | Every POST/PATCH/PUT/DELETE refuses cross-site requests |
| Input | Length limits only | Names: letters/marks/digits and `. ' ’ -`. Profile, titles and record entries refuse HTML, template syntax (`{{ }}`, `${ }`, `<% %>`, …), script URLs and NoSQL operators. Long posts may contain code (rendered as escaped text), but new and high-risk accounts can't post such payloads or links. Profile links must be on github.com / linkedin.com |
| Email templates | `{{name}}` then `{{handle}}` substituted in two passes, so a name could inject placeholders | One pass; names that aren't plain names fall back to the handle; HTML escaping covers `> '` too |
| Content | Anyone signed in, any account age | Confirmed email required; daily caps per kind, much lower for accounts under 3 days old or high-risk; Team Finder needs a real profile, not just `onboarded: true` |
| Sessions | Banned/deleted checked every 60 s | 30 s, plus immediate checks on writes; admin "sign out everywhere"; quarantine ends all sessions |
| Monitoring | None | `SecurityEvent` log (180-day TTL, masked emails, IP prefixes, hashes), Admin → Security, hourly aggregated alert email |
| Dependencies | mongoose 9.11.3 / mongodb 7.7 (1 critical, 4 high), nodemailer 7 (4 high) | mongoose 9.13.4 / mongodb 7.9.1, nodemailer 10.6.7. Remaining: 3 moderate (`css-what` via the scraper's `cheerio`, not user-reachable) |
| Misc | `/api/health` showed config and counts to anyone; `/go/[slug]` clicks unlimited | Health shows only `{ ok, db }` to the public; one counted click per IP per listing per 30 min |

## Configuration (set these in hPanel → Environment variables)

Required for full protection:

1. **Client IP header**: open Admin → Security → Overview and look at "Proxy headers on this request".
   - Your own network appears in `x-real-ip`: leave `TRUST_PROXY_HEADER` empty (the default).
   - The site is behind Cloudflare: `TRUST_PROXY_HEADER=cf-connecting-ip`.
   - Only `x-forwarded-for` carries it: `TRUST_PROXY_HEADER=x-forwarded-for` and `TRUSTED_PROXY_COUNT=<number of proxies>`.
   - If this is wrong, all visitors share one IP (false rate limits) or IP limits can be spoofed.
2. `NEXTAUTH_SECRET` must be set (it already is; it now also keys the security hashes).

Optional: `SECURITY_ALERT_EMAILS`, `SECURITY_ALERT_THRESHOLD` (default 20/hour), `SECURITY_ALERTS=off`,
`SECURITY_HASH_SECRET`, `DISPOSABLE_EMAIL_BLOCKLIST`, `DISPOSABLE_EMAIL_ALLOWLIST`.

## Deploy

1. **Back up the database**: Atlas → cluster → Backup → take a snapshot (or `mongodump`).
2. Set the environment variables above.
3. Upload the zip (it has no `node_modules`, `.next` or `.env`), then install `pnpm install --frozen-lockfile`, build `pnpm build`, start `pnpm start` as before.
4. New collections (`ratelimitbuckets`, `pendingregistrations`, `securityevents`, `securityblocks`) and their indexes, including TTL indexes, are created automatically on first use. Nothing is migrated or deleted.
5. Check:
   - `https://www.hackathonfinder.in/api/health` → `{"ok":true,"db":"connected"}`
   - Sign up in a private window with a real address: a 6-digit code arrives, you land on onboarding.
   - Sign up with `x@mailinator.com` → "Please use a permanent email address".
   - Admin → Security loads; set `TRUST_PROXY_HEADER` from the proxy panel if needed.
6. Investigate the existing accounts (from a trusted machine with `MONGODB_URI` pointing at production):
   ```sh
   pnpm --filter @hackathonfinder/web security:investigate            # dry run, writes security-evidence/*.json
   pnpm --filter @hackathonfinder/web security:investigate -- --quarantine --yes
   ```
   The dry run lists every flagged account and every admin not on `ADMIN_EMAILS` (check those!). Quarantine
   bans the account, records an evidence snapshot and ends its sessions; nothing is deleted. Then use
   Admin → Security → Suspicious accounts to hide their posts, block their device, or release false positives.
   The evidence folder is git-ignored: keep it somewhere private.

## Roll back

Everything is additive, so the previous release runs on the same database.

1. Redeploy the previous zip/commit (it restores the previous lockfile too).
2. What happens to data:
   - Quarantined accounts keep `banned: true`, which the old code honours. To release one, unban it in Admin → Users.
   - Pending sign-ups aren't visible to the old code: those people sign up again. The new collections can stay; their TTL indexes empty them.
   - Sessions keep working (extra JWT fields are ignored).
3. To remove the new collections after rolling back for good: drop `ratelimitbuckets`, `pendingregistrations`, `securityevents`, `securityblocks`. Export `securityevents` first if you need the evidence.

## Tests

```sh
pnpm test        # 75 unit + integration tests (in-memory MongoDB: rate limits, sign-up, OTP abuse, injection, sessions, devices)
pnpm typecheck
pnpm build
pnpm --filter @hackathonfinder/web security:smoke   # after a build: starts an isolated server + in-memory DB and probes it over HTTP
```

Refresh the disposable list now and then: `node scripts/update-disposable-domains.mjs`, then review and test.

## Not covered here (needs your access)

- **MongoDB Atlas**: give the app a database user with `readWrite` on the `hackathonfinder` database only, with no Atlas admin role. Allow only the Hostinger IP in Network Access and remove `0.0.0.0/0`. Turn on Atlas alerts, and check Atlas access logs for unknown IPs.
- **Rotate secrets** if `.env` has ever left your machines: MongoDB password, `NEXTAUTH_SECRET` (this signs everyone out), SMTP app password, `CRON_SECRET`, API keys.
- **Content-Security-Policy for scripts**: still not enforced, because Next.js inline scripts, GTM and PostHog would need nonces. Clickjacking, `<base>` and plugin protections are enforced.
- **Lint**: `pnpm lint` can't run because ESLint isn't installed or configured in this repo. This was true before these changes.
