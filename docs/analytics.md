# Google Analytics through Google Tag Manager

The site uses the container **GTM-KQSD8NWJ**. The code side is done; the remaining steps are
inside Google Tag Manager and Google Analytics, once per property.

## What the code already does

| Where | What it does |
| --- | --- |
| `apps/web/src/app/layout.tsx` | Mounts the GTM loader first in `<head>` and the `<noscript>` iframe first in `<body>`, so every public page gets the container exactly once. The consent banner sits at the end of `<body>`. |
| `src/components/analytics/GoogleTagManager.tsx` | The loader (Google's own snippet, with the container id and Consent Mode defaults), and `GtmPageViews`, which pushes a `page_view` event on the first load and on every App Router navigation. |
| `src/components/consent/ConsentBanner.tsx` | Asks once for analytics consent; “Cookie settings” in the footer reopens it. |
| `src/lib/analytics.ts` | `GTM_ID`, `track(event, params)` and `pageView(path)` helpers. The id falls back to `GTM-KQSD8NWJ` when `NEXT_PUBLIC_GTM_ID` is empty. |
| `src/lib/consent.ts` | Stores the choice in `localStorage` (`hf_consent`), sends Consent Mode updates, and deletes `_ga*` cookies on withdrawal. |

Deliberately **not** loaded:

- before the visitor chooses **Accept analytics** (no Google script, no `_ga` cookie);
- on `/admin` (the admin panel is not measured, same as the first-party `Tracker`);
- when the browser sends **Do Not Track** or **Global Privacy Control**;
- more than once per document — a single container, single loader.

The container id is public, so it lives in code. To point a preview or another environment at a
different container, set `NEXT_PUBLIC_GTM_ID` (for example in Vercel → Settings → Environment
Variables) and redeploy.

## Consent

The head script pushes Consent Mode v2 defaults (`analytics_storage`, `ad_storage`,
`ad_user_data`, `ad_personalization`) as **denied**, reads the stored `hf_consent` choice, and
only then injects `gtm.js` when the answer is “granted”. Accepting in the banner updates
`analytics_storage` to granted; declining (or withdrawing later) updates it to denied and removes
Google Analytics cookies. Advertising signals stay denied — the container only runs analytics.

In GTM Preview you will see nothing until you accept the banner. To test again, run
`localStorage.removeItem('hf_consent')` in the console and reload.

## 1. Create the GA4 property

1. analytics.google.com → **Admin** → **Create** → **Property**.
2. Add a **Web** data stream for `https://www.hackathonfinder.in` (and `www`).
3. Copy the **Measurement ID** (`G-XXXXXXXXXX`).

## 2. Add the Google tag in GTM (one per page)

1. GTM → **Tags** → **New** → **Google tag**.
2. Tag ID: the `G-XXXXXXXXXX` from step 1.
3. Trigger: **All Pages**.
4. **Turn off “Send a page view event when this configuration loads.”** The site sends its own
   `page_view` (next step), and leaving this on counts every page twice.
5. Save.

## 3. Send page views for App Router navigations

Next.js changes pages with `history.pushState`, so the browser never reloads and GTM would
otherwise only see the landing page. `GtmPageViews` pushes this on every route:

```js
{ event: 'page_view', page_path: '/hackathons', page_location: 'https://…', page_title: '…', page_referrer: '…' }
```

1. GTM → **Variables** → **New** → **Data Layer Variable**, one for `page_location` and one for
   `page_title` (names in GTM: `DLV - page_location`, `DLV - page_title`).
2. GTM → **Tags** → **New** → **Google Analytics: GA4 Event**.
3. Event name: `page_view`.
4. Parameters: `page_location` = `{{DLV - page_location}}`, `page_title` = `{{DLV - page_title}}`.
5. Trigger: **Custom Event**, event name `page_view`.
6. Save.

## 4. Stop GA4 from counting history changes itself

GA4’s enhanced measurement also listens to browser history by default, which would duplicate the
events from step 3.

GA4 → **Admin** → **Data streams** → the web stream → **Enhanced measurement** → gear icon →
turn **off** “Page changes based on browser history events”. Keep the other measurements on.

## 5. Preview, then publish

1. GTM → **Preview** → enter `https://www.hackathonfinder.in` (or the dev URL).
2. In Tag Assistant, click around the site: a `page_view` should appear for each navigation, and
   the **Google tag** should fire once.
3. GA4 → **Reports** → **Realtime** should show the page views within a minute.
4. GTM → **Submit** → **Publish**.

If you would rather use GTM’s own **History Change** trigger for page views, remove
`<GtmPageViews />` from `app/layout.tsx` and let the container do it. Do not use both.

## 6. Custom events (optional)

Anything meaningful can be pushed with the typed helper:

```ts
import { track } from '@/lib/analytics';

track('hackathon_saved', { hackathon: 'ethindia-2026', source: 'card' });
track('sign_up', { method: 'google' });
```

In GTM, create a **Custom Event** trigger with the same event name, then a **GA4 Event** tag with
the same name and the parameters you want to keep. `track` does nothing unless the container is
actually loaded (admin pages and Do Not Track visitors are skipped), so calls are always safe.

## 7. Verify from the terminal

```sh
curl -s https://www.hackathonfinder.in/ | grep -o 'googletagmanager.com/gtm.js?id=GTM-KQSD8NWJ'
curl -s https://www.hackathonfinder.in/ | grep -o 'googletagmanager.com/ns.html?id=GTM-KQSD8NWJ'
```

Both should print a match: the loader in `<head>` and the `<noscript>` fallback in `<body>`.

## Privacy

The privacy policy (`src/data/legalData.ts`, section 1 and the Google entry in section 6) describes
Google Analytics, its `_ga` / `_ga_*` cookies, the consent banner, and that it is not loaded for Do
Not Track or Global Privacy Control visitors. Update that text if you add more Google products
(Ads, Signals) to the container — and revisit `src/lib/consent.ts`, where advertising storage is
kept denied on purpose.

# PostHog

PostHog runs alongside GTM on the public site. It uses the same consent choice (`hf_consent`):
the SDK is not even loaded, and no request, cookie, localStorage entry, event or replay is created
until the visitor accepts; declining wipes the PostHog storage and stops replay. Autocapture
covers clicks and page views, and **session replay is enabled**: it records the pages, clicks and
movement on screen, with every form input masked. Add `data-ph-mask` to rendered text that must be
hidden and `data-ph-block` to whole elements that must not be recorded. Project-side replay
settings (sampling, linked flags and triggers) are respected — replay is not forced on.

| Where | What it does |
| --- | --- |
| `src/instrumentation-client.ts` | Next.js 15.3+ client instrumentation: initialises PostHog before React hydrates, but only for a visitor who already accepted (`hf_consent`). |
| `src/lib/posthog.ts` | Config (including replay), consent opt-in/out, `$pageview`, custom events, identity, `/admin` replay stop/resume, storage cleanup. |
| `src/components/analytics/PostHog.tsx` | One `$pageview` per App Router route, stops/resumes replay when navigating across `/admin`, identifies signed-in visitors by account id (never email). Mounted once in `Providers.tsx`. |
| `src/lib/analytics.ts` | `track(event, params)` now forwards custom events to both GTM and PostHog (`page_view` stays a single `$pageview`). |
| `src/lib/consent.ts` | Applies the choice to GTM and PostHog together. |
| `src/lib/visitor.ts` | Shared "not on /admin, not for DNT/GPC" rules. |
| `src/components/consent/ConsentBanner.tsx` | Tells visitors that accepting also enables masked session replay. |
| `src/data/legalData.ts` | Privacy policy describes replay and the masking rules. |

## Environment

Set in the repo-root `.env` (local), in Vercel → Settings → Environment Variables (all
environments), and documented in `.env.example`:

```sh
NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN=phc_uYXpsAbqAtE2NCc8FeGyJvniPYyU8HKAdTH8uTva8fHb
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
```

Both are public values consumed by the browser SDK; without the token the module is a no-op.
Changing either one requires a rebuild/redeploy because `NEXT_PUBLIC_*` values are inlined at
build time. `.env.vercel` is a local copy of the production values, not the source of truth for
the Vercel dashboard. Replay also loads the recorder from PostHog's `us-assets.i.posthog.com`
asset host; make sure ad blockers or a strict CSP do not block it.

## Why replay was not working

The previous config disabled all three prerequisites in `src/lib/posthog.ts`:

| Setting | Why it blocked replay |
| --- | --- |
| `disable_session_recording: true` | Turned recording off outright. |
| `advanced_disable_flags: true` | Skipped the remote config request that carries the replay settings. |
| `disable_external_dependency_loading: true` | Refused to load the lazily loaded rrweb recorder script. |

All three are now false. Feature flags, surveys, conversations and product tours remain off, so
the only new requests are the remote config (`/array/<token>/config`), the recorder script and
the replay snapshots. Declining stops replay and clears storage; the replay config is only kept
in memory so re-accepting can restart without a reload. Navigating into `/admin` stops replay and
coming back resumes it.

## Verify

1. `pnpm dev`, open the site, and check that no request to `us.i.posthog.com` or
   `us-assets.i.posthog.com` is made and no `ph_*` cookie / localStorage key exists before
   accepting the banner.
2. Click **Accept analytics**. You should see, in order:
   `GET https://us-assets.i.posthog.com/array/<token>/config` (remote config), a request for
   `posthog-recorder.js` (or `recorder.js`, depending on remote config), then
   `POST https://us.i.posthog.com/i/v0/e/` with `$pageview` and `POST https://us.i.posthog.com/s/`
   with `$snapshot` events.
3. Click around, type in a form and navigate between pages. PostHog → Activity should show
   `$pageview` (plus `$autocapture`), and PostHog → Replay should show a recording after a short
   delay. Form values must appear masked in playback.
4. Open `/admin`: replay stops (no further `$snapshot` requests). Return to a public page: replay
   resumes. Browsers with DNT/GPC send nothing; decline from "Cookie settings" stops replay,
   discards buffered snapshots and clears PostHog cookies and local storage.
5. Use a normal browser profile for this check: PostHog drops events whose user agent looks like a
   bot, so headless/automated browsers may fetch the recorder but send no snapshots.
6. To test again: `localStorage.removeItem('hf_consent')` in the console and reload.

## Server-side events (optional)

This integration captures from the browser only. To capture from API routes or server actions,
install `posthog-node` and create a client per request with the same token/host, calling
`await posthog.shutdown()` before the request completes. Do not send email addresses or message
content as event properties, and update the privacy policy if you start doing so.
