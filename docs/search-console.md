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

The app's middleware used to count `Google-InspectionTool`, `ChatGPT-User`, `Claude-User` and `Perplexity-User` as anonymous visitors and could redirect them after five hackathon detail pages. It now exempts all of them, so URL Inspection and AI answer engines see the real page.

## 4. Run the deploy check

```bash
node scripts/seo-check.mjs
# or against a preview URL
node scripts/seo-check.mjs https://your-preview.vercel.app
```

It verifies the canonical, robots meta, verification tags (including the DNS TXT record), sitemap contents, the new landing pages, the www redirect, and that the homepage has no parameterised internal links.

## 5. Bing and DuckDuckGo show no results either

A `site:hackathonfinder.in` search on DuckDuckGo returns nothing, and DuckDuckGo is fed by Bing. That is a second, independent signal that the site is still waiting to be indexed, not that the markup is blocked.

1. Add `https://www.hackathonfinder.in/` to **Bing Webmaster Tools** (you can import the site from Google Search Console).
2. Submit `https://www.hackathonfinder.in/sitemap.xml` there too.
3. IndexNow is **not configured yet** (the `api/cron/indexnow` and `api/indexnow-key` folders are empty). Until it is, Bing discovers new listings through the sitemap and internal links on its normal crawl schedule.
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
