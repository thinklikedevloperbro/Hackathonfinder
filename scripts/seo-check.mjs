#!/usr/bin/env node
// Checks the live site for the things Search Console and AI crawlers depend on.
// Usage: node scripts/seo-check.mjs [base-url]
// Exits non-zero when a hard requirement fails, so it can run in CI after a deploy.

const base = (process.argv[2] ?? 'https://www.hackathonfinder.in').replace(/\/+$/, '');
const checks = [];

function pass(name, detail = '') {
  checks.push({ ok: true, name, detail });
}
function fail(name, detail = '') {
  checks.push({ ok: false, name, detail });
}
function optional(name, detail = '') {
  checks.push({ ok: false, optional: true, name, detail });
}

/** Search Console Domain properties are verified with a TXT record, not a meta tag. */
async function hasDnsVerification(host) {
  try {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${host}&type=TXT`, {
      headers: { accept: 'application/dns-json' },
    });
    const data = await res.json();
    return (data.Answer ?? []).some((a) => /google-site-verification=/i.test(a.data ?? ''));
  } catch {
    return false;
  }
}

async function get(path, init) {
  const url = `${base}${path}`;
  const res = await fetch(url, { redirect: 'manual', headers: { 'user-agent': 'HackathonFinderSeoCheck/1.0' }, ...init });
  const body = await res.text();
  return { res, body, url };
}

function head(html) {
  const end = html.indexOf('</head>');
  return end === -1 ? html : html.slice(0, end);
}

function tag(html, re) {
  return head(html).match(re)?.[0] ?? '';
}

async function main() {
  // 1. Homepage: indexable, canonical, title, verification.
  const home = await get('/');
  const homeHead = head(home.body);
  const title = homeHead.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const canonical = tag(home.body, /<link[^>]+rel=["']canonical["'][^>]*>/i);
  const robots = tag(home.body, /<meta[^>]+name=["']robots["'][^>]*>/i);
  const google = tag(home.body, /<meta[^>]+name=["']google-site-verification["'][^>]*>/i);
  const bing = tag(home.body, /<meta[^>]+name=["']msvalidate\.01["'][^>]*>/i);
  const apexHost = (canonical.match(/https?:\/\/([^/"]+)/)?.[1] ?? new URL(base).hostname).replace(/^www\./, '');
  const dnsVerified = await hasDnsVerification(apexHost);

  home.res.status === 200 ? pass('Homepage returns 200') : fail('Homepage returns 200', `got ${home.res.status}`);
  title ? pass('Title present', title) : fail('Title present');
  /https:\/\/www\.hackathonfinder\.in\/?["']/.test(canonical)
    ? pass('Canonical points at the www URL')
    : fail('Canonical points at the www URL', canonical || 'missing');
  /index/i.test(robots) && !/noindex/i.test(robots)
    ? pass('Robots meta is indexable')
    : fail('Robots meta is indexable', robots || 'missing');
  google
    ? pass('Google verification present', 'HTML meta tag')
    : dnsVerified
      ? pass('Google verification present', `DNS TXT record on ${apexHost} (Domain property)`)
      : fail(
          'Google verification present',
          'neither the HTML meta tag nor a DNS TXT record was found. Set GOOGLE_SITE_VERIFICATION in Vercel and redeploy, or add the DNS record.'
        );
  bing ? pass('Bing verification present') : optional('Bing verification present', 'not set — optional');

  // 2. Crawler entry points.
  for (const path of ['/robots.txt', '/sitemap.xml', '/llms.txt', '/manifest.webmanifest', '/apple-icon.png', '/brand/icon-512.png']) {
    const r = await get(path);
    r.res.status === 200 ? pass(`${path} returns 200`) : fail(`${path} returns 200`, `got ${r.res.status}`);
  }

  // 3. Sitemap must actually list the new landing pages.
  const sitemap = await get('/sitemap.xml');
  for (const path of [
    '/online-hackathons',
    '/in-person-hackathons',
    '/free-hackathons',
    '/hackathons-with-prizes',
    '/beginner-friendly-hackathons',
    '/closing-soon',
    '/new-hackathons',
  ]) {
    sitemap.body.includes(`<loc>${base}${path}</loc>`) || sitemap.body.includes(`<loc>https://www.hackathonfinder.in${path}</loc>`)
      ? pass(`Sitemap includes ${path}`)
      : fail(`Sitemap includes ${path}`);
  }

  // 4. Every landing page is reachable and has one H1.
  for (const path of [
    '/online-hackathons',
    '/in-person-hackathons',
    '/free-hackathons',
    '/hackathons-with-prizes',
    '/beginner-friendly-hackathons',
    '/closing-soon',
    '/new-hackathons',
    '/near-me',
  ]) {
    const r = await get(path);
    if (r.res.status !== 200) {
      fail(`${path} returns 200`, `got ${r.res.status}`);
      continue;
    }
    const h1s = (r.body.match(/<h1[\s>]/g) ?? []).length;
    h1s === 1 ? pass(`${path} has exactly one H1`) : fail(`${path} has exactly one H1`, `found ${h1s}`);
  }

  // 5. www / non-www redirect.
  try {
    const apex = await fetch('https://hackathonfinder.in/', { redirect: 'manual' });
    const location = apex.headers.get('location') ?? '';
    [301, 308].includes(apex.status) && /www\.hackathonfinder\.in/.test(location)
      ? pass('Apex redirects to www', `${apex.status} -> ${location}`)
      : fail('Apex redirects to www', `${apex.status} ${location}`);
  } catch (error) {
    fail('Apex redirects to www', String(error));
  }

  // 6. The homepage should not link to parameterised internal page URLs. Next appends
  //    a cache-busting query to icons and assets, so ignore anything with a file extension.
  const paramLinks = [...home.body.matchAll(/href="(\/[^"?#]*\?[^"]*)"/g)]
    .map((m) => m[1])
    .filter((href) => !href.startsWith('/api/') && !href.startsWith('/go/'))
    .filter((href) => !/^\/(_next|apple-icon|icon|opengraph-image|twitter-image|favicon)/.test(href))
    .filter((href) => !/\.(svg|png|jpe?g|webp|avif|gif|ico|css|js|mjs|json|xml|txt|woff2?)(\?|$)/i.test(href));
  paramLinks.length === 0
    ? pass('No internal links with query parameters on the homepage')
    : fail('No internal links with query parameters on the homepage', [...new Set(paramLinks)].slice(0, 10).join(', '));

  // 7. Dynamic pages must put title, description and canonical in the initial <head>.
  //    Next streams them after </head> unless htmlLimitedBots matches the request.
  const dynamic = await get('/hackathons');
  const dynamicHead = head(dynamic.body);
  const dynamicTitle = dynamicHead.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const dynamicDescription = dynamicHead.match(/<meta[^>]+name=["']description["'][^>]*>/i)?.[0];
  const dynamicCanonical = dynamicHead.match(/<link[^>]+rel=["']canonical["'][^>]*>/i)?.[0];
  dynamicTitle ? pass('Dynamic page title is in <head>', dynamicTitle) : fail('Dynamic page title is in <head>', 'missing before </head>');
  dynamicDescription
    ? pass('Dynamic page description is in <head>')
    : fail('Dynamic page description is in <head>', 'missing before </head>');
  dynamicCanonical
    ? pass('Dynamic page canonical is in <head>')
    : fail('Dynamic page canonical is in <head>', 'missing before </head>');

  // 8. Host is a Yandex-only directive that takes a bare hostname; a full URL is invalid.
  const robotsTxt = await get('/robots.txt');
  /^Host:/im.test(robotsTxt.body)
    ? fail('robots.txt has no Host directive', 'remove it; the Sitemap line is enough')
    : pass('robots.txt has no Host directive');

  // 9. A sample of detail pages should not repeat the same meta description. Scraped
  //    listings often share a summary, so the template must add the title and date.
  const detailPaths = [...sitemap.body.matchAll(/<loc>https:\/\/www\.hackathonfinder\.in(\/hackathons\/[^<]+)<\/loc>/g)]
    .map((m) => m[1])
    .slice(0, 12);
  const descriptions = new Map();
  for (const path of detailPaths) {
    const r = await get(path);
    if (r.res.status !== 200) continue;
    const description = head(r.body).match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1] ?? '';
    if (description) descriptions.set(description, [...(descriptions.get(description) ?? []), path]);
  }
  const duplicates = [...descriptions.entries()].filter(([, paths]) => paths.length > 1);
  duplicates.length === 0
    ? pass('Sampled detail descriptions are unique', `${descriptions.size} pages`)
    : fail('Sampled detail descriptions are unique', duplicates.map(([, paths]) => paths.join(', ')).join(' | '));

  // 10. The old anonymous five-page limit redirected visitors to /login. A cookie
  //     already at the limit must still open detail pages.
  const blocked = [];
  for (const path of detailPaths.slice(0, 6)) {
    const res = await fetch(`${base}${path}`, {
      redirect: 'manual',
      headers: { 'user-agent': 'HackathonFinderSeoCheck/1.0', cookie: 'hf_free_hackathon_pages=5' },
    });
    if (res.status !== 200) blocked.push(`${path} -> ${res.status}`);
  }
  blocked.length === 0
    ? pass('Anonymous detail pages are not paywalled', `${Math.min(6, detailPaths.length)} pages`)
    : fail('Anonymous detail pages are not paywalled', blocked.join(', '));

  for (const c of checks) console.log(`${c.ok ? 'PASS' : c.optional ? 'WARN' : 'FAIL'}  ${c.name}${c.detail ? `\n      ${c.detail}` : ''}`);
  const failed = checks.filter((c) => !c.ok && !c.optional).length;
  console.log(`\n${checks.filter((c) => c.ok).length}/${checks.filter((c) => !c.optional).length} checks passed.`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
