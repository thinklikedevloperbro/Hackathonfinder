# Why Search Console shows zero — and how to fix it

A brand-new property often shows **0 clicks / 0 impressions for the first 1–3 weeks**. That alone is normal. But these four setup mistakes also produce a permanent zero, so check them in order.

## 1. Verification is already in place — via DNS

`hackathonfinder.in` has this TXT record:

```
google-site-verification=Qby92zwd33VwBTLZp2Sg1_jRKy54EttsZqY4enwXEz0
```

That verifies a **Domain property** for `hackathonfinder.in`, which covers both the apex and `www`. **You do not need the HTML meta tag.** The app's checker confirms this with a DNS lookup.

The zero is therefore not a verification problem. The usual causes are:

- you are looking at a separate **URL-prefix property** for `https://hackathonfinder.in/` (non-www), which redirects everything to `www`;
- the pages are **Discovered but not indexed** yet (normal for a new domain);
- the Performance report only shows data once a page has at least one impression.

## 2. If you ever switch to a URL-prefix property

The app already emits the tag when the variable is set:

```ts
verification: {
  google: process.env.GOOGLE_SITE_VERIFICATION,
  ...
}
```

1. In Search Console, copy the HTML-tag token (the `content="..."` value).
2. In Vercel → Project → Settings → Environment Variables, add `GOOGLE_SITE_VERIFICATION` for **Production**.
3. Redeploy.
4. Confirm with `curl -s https://www.hackathonfinder.in/ | grep google-site-verification`.
5. Click **Verify** in Search Console.

## 3. Submit the sitemap and inspect a real URL

1. Search Console → **Sitemaps** → submit `https://www.hackathonfinder.in/sitemap.xml`.
2. Search Console → **URL Inspection** → paste `https://www.hackathonfinder.in/` → **Request indexing**.
3. Repeat for the highest-value pages: `/hackathons`, `/online-hackathons`, `/free-hackathons`, `/hackathons-with-prizes`, `/beginner-friendly-hackathons`, `/closing-soon`.
4. Open **Page indexing** after 48–72 hours. A page is only eligible to earn impressions once it is *Indexed*, not merely *Discovered*.

The app no longer limits anonymous hackathon detail views. The old five-page limit redirected real visitors to `/login` mid-browse, which looked like the listing had failed to open. URL Inspection and AI answer engines now see the same public page as everyone else.

## 4. Run the deploy check

```bash
node scripts/seo-check.mjs
# or against a preview URL
node scripts/seo-check.mjs https://your-preview.vercel.app
```

It verifies the canonical, robots meta, verification tags (including the DNS TXT record), sitemap contents, the new landing pages, the www redirect, and that the homepage has no parameterised internal links.

The apex → www redirect lives in `apps/web/next.config.js` (`redirects()`), so it works on any host. On Hostinger the apex used to answer 200 with the full site; after deploying, `curl -sI https://hackathonfinder.in/` must show `301` and `location: https://www.hackathonfinder.in/`.

## 5. Bing and DuckDuckGo show no results either

A `site:hackathonfinder.in` search on DuckDuckGo returns nothing, and DuckDuckGo is fed by Bing. That is a second, independent signal that the site is still waiting to be indexed, not that the markup is blocked.

1. Add `https://www.hackathonfinder.in/` to **Bing Webmaster Tools** (you can import the site from Google Search Console).
2. Submit `https://www.hackathonfinder.in/sitemap.xml` there too.
3. **IndexNow** (Bing, Edge, DuckDuckGo, Yahoo, Ecosia, ChatGPT search, Yandex): set `INDEXNOW_KEY` in hPanel to a random string (`openssl rand -hex 16`) and restart. The key is served at `/indexnow-key.txt`; every six hours (03:00, 09:00, 15:00, 21:00 IST, an hour after each scrape) `/api/cron/indexnow` submits the listings changed in the last seven hours plus the hub and city pages they appear on. Check it with `curl https://www.hackathonfinder.in/indexnow-key.txt` (should print the key) and look for `[jobs] indexnow: 200` in the server log. Google does not use IndexNow; it reads the sitemap.
4. Verify the Bing meta tag by setting `BING_SITE_VERIFICATION` in Vercel, or verify by XML file / DNS in Bing Webmaster Tools.

## 6. The off-site gap

The audit found **one backlink from one referring domain**. No amount of on-page work replaces links for competitive queries. The realistic next steps are:

- get listed in student and developer communities (college clubs, Discord servers, GitHub READMEs, MLH/Devfolio community pages);
- publish the guides and landing pages on social profiles and newsletters;
- ask organizers whose events you list to link back to their listing;
- keep the `/blog` and `/news` sections updated so there is something worth linking to.

Backlinks are the slowest lever, but they are also the one that moves a new domain out of the “Discovered – currently not indexed” state fastest after the first few links.

## Expected timeline

| Phase | What you should see |
| --- | --- |
| Day 0–3 | Property verified; sitemap “Success”; URLs discovered |
| Day 3–14 | Pages move to “Indexed”; first impressions appear |
| Week 2–6 | Impressions grow as pages rank for long-tail queries |
| Month 2+ | Clicks follow once pages hold a position |

If **Page indexing** says *Discovered – currently not indexed* for most URLs after two weeks, the usual causes are thin/duplicate pages, very few internal links, or a brand-new domain with no external links. The new landing pages, homepage answer block, internal links and `llms.txt` all target that. Backlinks are still the main off-site gap: one referring domain is not enough for competitive queries.

## 7. Other search engines

| Engine | Index it uses | What to do |
| --- | --- | --- |
| Google, Google Discover | Google | Search Console + sitemap (done) |
| Bing, **Microsoft Edge**, Copilot | Bing | Bing Webmaster Tools → *Import from Google Search Console*, submit the sitemap, set `INDEXNOW_KEY` |
| DuckDuckGo, Yahoo, Ecosia, ChatGPT search | Bing (mostly) | Covered by Bing Webmaster Tools + IndexNow |
| **Brave Search** | Brave's own index | No webmaster console or submission. It crawls the open web and follows robots.txt; keep `/robots.txt` open (it is) and earn links, which is how Brave discovers pages |
| Yandex, Seznam, Naver | Their own | IndexNow covers them |

## 8. Sitelinks (the extra links under a result)

Sitelinks, the "Log in / Find my account / Video" rows under Facebook's result, cannot be switched on. Google adds them for **brand searches** ("hackathonfinder", "hackathon finder") once it trusts the site's structure. What helps, and is in place:

- one site address (apex → www 301, canonical tags on every page);
- the WebSite and Organization structured data with the site name and alternate names;
- short, distinct titles on the main sections (Near me, Online, Free, With prizes, Calendar, Cities, Team Finder);
- the same main links in the header, footer and mobile tab bar, with plain anchor text;
- breadcrumbs on city, theme and event pages.

What moves it most is brand demand: more people searching the name and clicking the result. Mention "HackathonFinder" by name in posts, college clubs and organiser links. There is no setting in Search Console to add or remove sitelinks.
