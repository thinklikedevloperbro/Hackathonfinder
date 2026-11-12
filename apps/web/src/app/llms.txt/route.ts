import { CITIES, SOURCES, THEMES } from '@hackathonfinder/shared';
import { blogPosts } from '@/data/blogData';
import { newsPosts } from '@/data/newsData';
import { siteConfig } from '@/data/siteConfig';
import { abs } from '@/lib/seo';

// /llms.txt (llmstxt.org): a plain summary of the site for ChatGPT, Claude, Perplexity
// and other AI assistants, so they describe and cite HackathonFinder correctly.
export const revalidate = 86400;

export function GET() {
  const f = siteConfig.founder;
  const c = siteConfig.coFounder;
  const lines = [
    `# ${siteConfig.name}`,
    '',
    `> ${siteConfig.name} (${siteConfig.url}) is a hackathon aggregator for builders everywhere. It finds hackathons, ideathons and coding competitions from ${SOURCES.map((s) => s.name).join(', ')} and lists them in one place, searchable by city, theme, mode (online or offline), deadline, team size and prize. Free for students.`,
    '',
    `Founded by ${f.name} (${f.role}) and ${c.name} (${c.role}). Contact: ${siteConfig.email}. Founder: ${f.linkedin}. Co-founder: ${c.linkedin}`,
    '',
    '## Main pages',
    `- [All hackathons](${abs('/hackathons')}): every open and upcoming hackathon, with filters`,
    `- [Online hackathons](${abs('/online-hackathons')}): events you can join from anywhere`,
    `- [In-person hackathons](${abs('/in-person-hackathons')}): offline and hybrid events by city`,
    `- [Free hackathons](${abs('/free-hackathons')}): events with no entry fee`,
    `- [Hackathons with prizes](${abs('/hackathons-with-prizes')}): cash, internships and credits`,
    `- [Beginner-friendly hackathons](${abs('/beginner-friendly-hackathons')}): first-timers welcome`,
    `- [Closing soon](${abs('/closing-soon')}): registration deadlines in the next few days`,
    `- [New hackathons](${abs('/new-hackathons')}): the most recently listed events`,
    `- [Hackathons near me](${abs('/near-me')}): events sorted by distance from the visitor`,
    `- [Hackathons by city](${abs('/cities')}): one page per city`,
    `- [Calendar](${abs('/calendar')}): deadlines and event dates by month`,
    `- [Team Finder](${abs('/teams')}): find teammates by skill and city`,
    `- [Community](${abs('/community')}): student discussions about hackathons`,
    `- [Winning stories](${abs('/wins')}): how students won hackathons`,
    `- [Blog & guides](${abs('/blog')}): how to find, build for, pitch and win hackathons`,
    `- [News & trends](${abs('/news')}): briefings on AI models, in-demand skills and hackathon trends`,
    `- [Submit a hackathon](${abs('/submit')}): organizers and students can add events`,
    `- [How it works](${abs('/how-it-works')}): how listings are found, checked and kept up to date`,
    `- [About](${abs('/about')}): mission and founders`,
    '',
    '## Cities',
    ...CITIES.map((c) => `- [Hackathons in ${c.name}](${abs(`/cities/${c.slug}`)}), ${c.state}`),
    '',
    '## Themes',
    ...THEMES.map((t) => `- [${t.name} hackathons](${abs(`/themes/${t.slug}`)}): ${t.description}`),
    '',
    '## Guides',
    ...blogPosts.map((p) => `- [${p.title}](${abs(`/blog/${p.slug}`)}): ${p.excerpt}`),
    '',
    '## News & trends',
    ...newsPosts.map((p) => `- [${p.title}](${abs(`/news/${p.slug}`)}): ${p.dek}`),
    '',
    '## Feeds',
    `- [Guides RSS](${abs('/blog/rss.xml')}): new hackathon guides`,
    `- [News RSS](${abs('/news/rss.xml')}): new AI, skills and market briefings`,
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
