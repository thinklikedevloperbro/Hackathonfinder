import test from 'node:test';
import assert from 'node:assert/strict';

import { blogPosts } from './blogData';
import { january2027Post as post } from './blogJanuary2027';

const EVENTS: [id: string, listing: string, official: string][] = [
  ['codex', 'codex-community-hackathon-mumbai', 'https://luma.com/bha45xoq'],
  ['dev-conf', 'dev-conf-amravati-2027', 'https://luma.com/xxu0wdn5'],
  ['techacks', 'techacks-5-0', 'https://techacks05.devfolio.co/'],
  ['safl', 'safl-ai-research-symposium-2027', 'https://luma.com/8qj4cthz'],
  ['kairos', 'kairos-2027-2', 'https://www.kairos2027.in/'],
  ['innerve', 'innerve-11-0', 'https://innerve-11.devfolio.co/'],
  ['nirmaan', 'nirmaan-27', 'https://unstop.com/hackathons/nirmaan-27-'],
];

test('blog slugs are unique and /blog/ links in articles point at real posts', () => {
  const slugs = blogPosts.map((p) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const p of blogPosts) {
    for (const [, slug] of p.contentHtml.matchAll(/href="\/blog\/([^"#]+)"/g)) assert.ok(slugs.includes(slug), `${p.slug} links to ${slug}`);
  }
});

test('January 2027 round-up covers all seven events with a section, listing and official source', () => {
  for (const [id, listing, official] of EVENTS) {
    assert.ok(post.contentHtml.includes(`<h2 id="${id}">`), `${id} section`);
    assert.ok(post.contentHtml.includes(`href="#${id}"`), `${id} table row`);
    assert.ok(post.contentHtml.includes(`href="/hackathons/${listing}"`), `${id} listing`);
    assert.ok(post.contentHtml.includes(`href="${official}`), `${id} source`);
  }
});

test('January 2027 round-up: metadata fits search results, images have alt text, FAQs match the page', () => {
  assert.ok(post.metaTitle && post.metaTitle.length <= 60);
  assert.ok(post.excerpt.length <= 158, `${post.excerpt.length}`);
  const images = post.contentHtml.match(/<img [^>]+>/g) ?? [];
  assert.equal(images.length, EVENTS.length);
  for (const img of images) assert.match(img, /alt="[^"]{20,}"/);
  for (const f of post.faqs ?? []) assert.ok(post.contentHtml.includes(`<h3>${f.q}</h3>\n<p>${f.a}</p>`), f.q);
  assert.doesNotMatch(post.contentHtml, /undefined|IMG_|\$\{/);
});
