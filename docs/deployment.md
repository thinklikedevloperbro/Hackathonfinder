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
