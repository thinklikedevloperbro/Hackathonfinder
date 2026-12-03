# Deployment notes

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
  (`rohit@`, `yash@`, `suresh@hackathonfinder.in`) and confirm the 4-digit OTP.
- Keep `SMTP_PASS` in Vercel environment variables only. Never commit or paste it in chat.

## Onboarding mail automation

- A welcome mail goes out immediately after a successful sign-in. Five more follow daily at
  09:00 IST, then three at three-day gaps (day 8, 11 and 14). The sequence is nine emails and
  stops by itself.
- Existing accounts join on their next sign-in. **Admin → Mail → Automatic onboarding** can
  queue existing accounts (200 at a time), run anything due, test any step to the admin's inbox,
  restart the admin's own sequence, resume paused enrollments, and pause the whole automation.
- Delivery failures retry after six hours; after three failures the enrollment pauses and the
  admin panel shows the count so it can be resumed after mail settings are fixed.
- Vercel runs `/api/cron/mail` at `03:30 UTC` (09:00 IST). It uses the same `CRON_SECRET` as the
  other cron routes; without it the route refuses to run.
- Every automated email includes one stop link. `GET /api/mail/stop?token=...` shows a
  confirmation page and the form posts back; this avoids mail scanners stopping a sequence just
  by opening the link. Manual admin mail is unchanged.

