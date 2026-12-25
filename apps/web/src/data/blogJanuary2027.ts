import type { BlogPost } from './blogData';

/**
 * Event round-up for January 2027. Every fact was read from the organiser's own page on
 * 25 Dec 2026 (linked in each section). Where an organiser's pages disagree, the article
 * says so instead of picking one. Re-check the deadlines before editing the date.
 */

const CLOUDINARY = 'https://res.cloudinary.com/fzxh4chh/image/upload/f_auto,q_auto,c_limit,w_1200';

/** The organiser's own artwork, from the copy our listing already uses. */
function figure(file: string, width: number, height: number, alt: string, credit: string): string {
  return `<figure><img src="${CLOUDINARY}/${file}" width="${width}" height="${height}" alt="${alt}" loading="lazy" decoding="async" /><figcaption>${credit}</figcaption></figure>`;
}

function facts(rows: [string, string][]): string {
  return `<dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

function ext(href: string, label: string): string {
  return `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
}

const faqs = [
  {
    q: 'Which hackathons are happening in India in January 2027?',
    a: 'Five hackathons in this guide have January 2027 dates: Codex Community Hackathon in Mumbai (3 January), TecHacks 5.0 in Rajpura (15–16 January), KAIROS 2027 in Chennai (22–24 January), Innerve 11.0 in Pune (29–30 January) and Nirmaan ’27 in Mumbai (finale on 30 January). It is a selection, not a complete list.',
  },
  {
    q: 'Which January 2027 hackathons are free to enter?',
    a: 'Codex Community Hackathon, TecHacks 5.0 and Innerve 11.0 list free registration. KAIROS 2027 charges ₹400 per team for the online round and ₹400 per person for finalists. Nirmaan ’27 has a ₹300 payment set on its Unstop registration. Dev Conf Amravati and the SAFL symposium, which are not hackathons, are also free.',
  },
  {
    q: 'Can I take part without a team?',
    a: 'Yes, at two of the five hackathons. Codex Community Hackathon and Nirmaan ’27 both allow solo builders, with teams of up to three. TecHacks and Innerve need two to four people, and KAIROS needs three to five.',
  },
  {
    q: 'Are these events suitable for beginners?',
    a: 'Several are. Codex Community Hackathon opens with a guided walkthrough, TecHacks says first-timers are welcome, and Nirmaan ’27 says there is no experience bar. If you would rather listen than compete, Dev Conf Amravati is a conference with no project to submit.',
  },
  {
    q: 'Which registration deadline comes first?',
    a: 'Innerve 11.0. Its Devfolio form is set to close on 30 December 2026, although the Innerve website lists idea submission until 8 January 2027. TecHacks follows, with a Devfolio form set to close on 31 December. Treat the earlier date as the real one for both.',
  },
];

const contentHtml = `<p>January is when campus tech season gets serious. Semester exams are over for many students, fests are filling auditoriums, and a project started this month can still make it onto a summer internship application. If you’re searching for upcoming hackathons in India in January 2027, the difficulty isn’t finding one. It’s working out which are worth a train ticket, and which close before you’ve found a team.</p>
<p>So we picked seven and read the organisers’ own pages for each. Five are hackathons. Two are not: Dev Conf Amravati is a developer conference and the SAFL event is a research symposium. They’re here because some of the best things that happen to a student builder happen in a room where nobody is competing.</p>
<blockquote><strong>Act on these first.</strong> Innerve’s registration form is set to close on <strong>30 December</strong> and TecHacks’ on <strong>31 December</strong>. KAIROS closes on <strong>5 January</strong>. All details here were checked on 25 December 2026, so confirm them on the official page before you pay or book travel.</blockquote>

<h2>All seven events at a glance</h2>
<div class="table-scroll" role="region" aria-label="Comparison of the seven events" tabindex="0">
<table>
<thead><tr><th scope="col">Event</th><th scope="col">City</th><th scope="col">Date (2027)</th><th scope="col">Type</th><th scope="col">Format</th><th scope="col">Registration on 25 Dec</th></tr></thead>
<tbody>
<tr><th scope="row"><a href="#codex">Codex Community Hackathon</a></th><td>Mumbai</td><td>3 Jan</td><td>Hackathon</td><td>In person</td><td>Open, host approval needed</td></tr>
<tr><th scope="row"><a href="#dev-conf">Dev Conf Amravati 2027</a></th><td>Amravati</td><td>3 Jan</td><td>Developer conference</td><td>In person</td><td>Open</td></tr>
<tr><th scope="row"><a href="#techacks">TecHacks 5.0</a></th><td>Rajpura, Punjab</td><td>15–16 Jan</td><td>Hackathon</td><td>In person</td><td>Open, form closes 31 Dec (site says 10 Jan)</td></tr>
<tr><th scope="row"><a href="#safl">SAFL AI Research Symposium</a></th><td>Bengaluru</td><td>16 Jan</td><td>Research symposium</td><td>In person</td><td>Open, host approval needed</td></tr>
<tr><th scope="row"><a href="#kairos">KAIROS 2027</a></th><td>Chennai</td><td>22–24 Jan</td><td>Hackathon</td><td>Online round, then in person</td><td>Open until 5 Jan</td></tr>
<tr><th scope="row"><a href="#innerve">Innerve 11.0</a></th><td>Pune</td><td>29–30 Jan</td><td>Hackathon</td><td>Online idea round, then in person</td><td>Open, form closes 30 Dec (site says 8 Jan)</td></tr>
<tr><th scope="row"><a href="#nirmaan">Nirmaan ’27</a></th><td>Mumbai</td><td>30 Jan finale</td><td>Hackathon</td><td>Online qualifier, then in person</td><td>Open until 20 Jan</td></tr>
</tbody>
</table>
</div>
<p>You can’t attend all seven. Codex and Dev Conf share 3 January, SAFL falls on day two of TecHacks, and the Nirmaan finale lands on the last day of Innerve. Four is the realistic maximum, and one done properly is plenty.</p>

<h2 id="codex">1. Codex Community Hackathon, Mumbai</h2>
${figure('v1797906825/hackathonfinder/banners/luma-evt-rjzgsdczpsksp0u-647b9bf2.png', 2000, 2000, 'Codex Community Hackathon Mumbai event cover with white text on a blue and violet background', 'Artwork: Codex Community Events, via Luma')}
<p>The pitch on the event page is a question: “It’s January 3. By 4 PM, what will you have shipped?” This is a one-day sprint built around Codex, OpenAI’s coding agent. The morning starts with a live walkthrough covering how to break down a problem, run tasks in parallel and test the result. Building begins at 11:00 AM, and demos start at 2:30 PM.</p>
<p>That leaves three and a half hours to make something work, which is a useful constraint. The suggested directions are small and concrete: turn a bug report into a failing test and a fix, build an agent that spots mismatches between a purchase order and an invoice, or turn a sketch into a clickable prototype.</p>
<p>One thing to be clear about: the page states that this is a community event hosted by a Codex Ambassador, <strong>not an official OpenAI event</strong>.</p>
${facts([
  ['Organiser', 'Codex Community Events, hosted by Codex Ambassador Mayank Raj, with SudoMeet as community partner'],
  ['Date and time', 'Sunday 3 January 2027, 10:00 AM to 4:00 PM IST'],
  ['Venue', 'Mumbai. The address is shared with confirmed guests only'],
  ['Focus', 'AI-assisted coding, agents and rapid prototyping'],
  ['Who can join', 'First-time Codex users are welcome. No student-only rule is stated'],
  ['Team size', 'Solo or up to 3. Every member registers separately'],
  ['Registration', 'Free. Each request needs host approval, and no closing date is published'],
  ['Prizes', 'Winners are announced on the day, but no prizes are published'],
  ['Official page', `${ext('https://luma.com/bha45xoq', 'Register on Luma')} · <a href="/hackathons/codex-community-hackathon-mumbai">our listing</a>`],
])}
<p><strong>Best for:</strong> students in or near Mumbai who want a finished project without losing a night’s sleep, and anyone curious about working with coding agents.</p>

<h2 id="dev-conf">2. Dev Conf Amravati 2027</h2>
${figure('v1796999625/hackathonfinder/banners/luma-evt-liuhtuqtqsmkaoh-f7e01b0b.jpg', 399, 501, 'Dev Conf Amravati 2027 event cover showing a small robot figure in a blue hard hat labelled IBM Bob', 'Artwork: IBM User Group Amravati, via Luma')}
<p>This one is a <strong>conference, not a hackathon</strong>. There’s no team to form and nothing to submit. IBM User Group Amravati is bringing developers and industry speakers together for a day on enterprise technology, with a clear lean towards IBM’s own tools.</p>
<p>The centrepiece is IBM Bob, the company’s AI development partner, and how agentic AI is changing design, code generation, testing and the modernisation of older applications. Most student hackathons celebrate brand-new apps. Much of the paid work in software is keeping existing systems running, and it’s rare to hear about that before your first job.</p>
<p>The location matters too. Vidarbha students often have to travel to Pune, Mumbai or Bengaluru for a day like this.</p>
${facts([
  ['Organiser', 'IBM User Group Amravati'],
  ['Date and time', 'Sunday 3 January 2027, 8:00 AM to 5:00 PM IST'],
  ['Venue', 'Swami Vivekanand Auditorium, PR Pote Patil Group of Educational Institute, Kathora, Amravati'],
  ['Focus', 'Agentic AI, enterprise AI, cloud and hybrid technology, application modernisation'],
  ['Who can join', 'Aimed at developers, professionals and innovators. No eligibility limits are stated'],
  ['Team size', 'Not applicable, register individually'],
  ['Registration', 'Free and open. 67 people had registered when we checked'],
  ['Still to come', 'We found no speaker list or detailed agenda on the event page'],
  ['Official page', `${ext('https://luma.com/xxu0wdn5', 'Register on Luma')} · <a href="/hackathons/dev-conf-amravati-2027">our listing</a>`],
])}
<p><strong>Best for:</strong> students around Amravati, Akola and Nagpur, and anyone more interested in enterprise software careers than prize money.</p>

<h2 id="techacks">3. TecHacks 5.0, Rajpura</h2>
${figure('v1794343747/hackathonfinder/banners/devfolio-16159aa9a84d4cddb42554fe5e48fa5a-3ce3461c.png', 1552, 874, 'TecHacks 5.0 banner with a polar bear astronaut riding a rocket and the words 24 hours, one launch', 'Artwork: TecHacks, via Devfolio')}
<p>TecHacks has been running since 2019, and its fifth season is a single 24-hour hackathon at Chitkara University, with no online round to get through first. It’s also a Major League Hacking member event for the 2027 season.</p>
<p>There are seven tracks: GovTech, Robotics and IoT, AI Agents, Healthcare, Agriculture and Sustainability, Cybersecurity, and Open Innovation. Problem statements stay locked until the opening ceremony, so practise working together instead of polishing an idea in advance.</p>
<p>Unusually for a campus event, it’s open to working professionals as well as students. The catch is that everyone must be 18 or over, which rules out some first-years.</p>
<h3>Two details to check</h3>
<ul>
<li><strong>The deadline.</strong> The TecHacks website and the Devfolio description both say 10 January 2027. The Devfolio form itself is set to close on 31 December 2026. Apply by the 31st to be safe.</li>
<li><strong>The prize money.</strong> Devfolio advertises prizes “worth ₹6 lakh”. The TecHacks website lists <strong>₹60,000 in cash</strong> (₹30,000, ₹20,000 and ₹10,000) plus partner prizes. Don’t read the larger number as cash.</li>
</ul>
${facts([
  ['Organiser', 'TecHacks, a hacker community, with Chitkara University as venue partner'],
  ['Date', '15–16 January 2027, 24 hours'],
  ['Venue', 'Chitkara University, Chandigarh–Patiala National Highway, Rajpura, Punjab'],
  ['Who can join', 'Anyone aged 18 or over, students and professionals'],
  ['Team size', '2 to 4'],
  ['Registration', 'Free, on Devfolio'],
  ['Included', 'Food and a place to rest on campus. Travel is not covered, and hardware is not provided'],
  ['Official pages', `${ext('https://techacks05.devfolio.co/', 'Apply on Devfolio')} · ${ext('https://www.techacks.tech/', 'TecHacks website')} · <a href="/hackathons/techacks-5-0">our listing</a>`],
])}
<p><strong>Best for:</strong> North India students who want the full overnight experience, and mixed teams of students and early-career developers.</p>

<h2 id="safl">4. SAFL AI Research Symposium 2027, Bengaluru</h2>
${figure('v1797626018/hackathonfinder/banners/luma-evt-iymibwhknfmupqw-e03912b9.png', 2000, 2000, 'SAFL AI Research Symposium 2027 poster in green and black with the date, 16 January 2027, and venue, Secure AI Hub in Bengaluru', 'Artwork: Secure AI Futures Lab, via Luma')}
<p>Plenty of students can call a model’s API. Far fewer have spent a day with people asking whether that model can be trusted. The Secure AI Futures Lab works on AI safety, security and alignment, and this symposium is a day of talks, Q&amp;As, presentations and conversation about where AI is heading.</p>
<p>It is <strong>a research gathering, not a hackathon</strong>: no build sprint, no judges and no prize pool. The tentative schedule has two talk sessions, with nearly as much time set aside for networking and open discussion. For a student considering a master’s, a PhD or a research internship, that may be the most valuable part.</p>
<p>Places are limited, and SAFL says it will prioritise researchers who are giving a talk or presenting work. If you have a paper, a thesis chapter or a serious side project, propose a talk. The event page explains how.</p>
${facts([
  ['Organiser', 'Secure AI Futures Lab (SAFL)'],
  ['Date and time', 'Saturday 16 January 2027, from 10:00 AM. The tentative schedule runs to 3:00 PM IST'],
  ['Venue', 'Secure AI Hub, Bengaluru. The location is shared once you’re approved'],
  ['Focus', 'AI safety, security, alignment and current AI research'],
  ['Who can join', 'Subject to approval, with priority for speakers and presenters'],
  ['Team size', 'Not applicable, register individually'],
  ['Registration', 'Free. Host approval needed, and no closing date is published'],
  ['Official pages', `${ext('https://luma.com/8qj4cthz', 'Request a place on Luma')} · ${ext('https://secureaifutureslab.com/', 'SAFL website')} · <a href="/hackathons/safl-ai-research-symposium-2027">our listing</a>`],
])}
<p><strong>Best for:</strong> final-year, master’s and PhD students working on machine learning or security, and developers who want to move towards AI safety research.</p>

<h2 id="kairos">5. KAIROS 2027, Chennai</h2>
${figure('v1797064256/hackathonfinder/banners/knowafest-66947-8af6dd2e.jpg', 1200, 630, 'KAIROS 2027 banner in purple with an hourglass, dated 22 to 24 January 2027 at Sathyabama Indoor Stadium, Chennai', 'Artwork: AWS Student Builder Group, SIST')}
<p>KAIROS is the endurance event of the month: a 48-hour build clock, running from 12:15 PM on Friday 22 January to 12:15 PM on Sunday 24 January. Before that comes an online round, where teams submit an original software, hardware or hybrid idea. The best 75 teams go to Chennai, where new tracks and problem statements are revealed in person.</p>
<p>So you prepare twice, once for the idea that gets you in and once for a problem you haven’t seen. Hardware teams are properly catered for, though you bring your own boards and components. Using AWS is encouraged but not required. The rules also say students keep full ownership of what they build.</p>
<h3>What to know about dates, fees and prizes</h3>
<p>Older listings elsewhere carry different deadlines, team sizes and fees for KAIROS. We’ve used the organisers’ current website throughout. It lists a combined prize value of <strong>₹14 lakh, which is not all cash</strong>: it mixes cash, technology credits and sponsor rewards, and the organisers say the cash portion will only be revealed at the event.</p>
<p>The site also states that the event is independent and student-run. Amazon Web Services is not a sponsor or prize guarantor.</p>
${facts([
  ['Organiser', 'AWS Student Builder Group at Sathyabama Institute of Science and Technology'],
  ['Date', 'Finale 22–24 January 2027, check-in from 9:30 AM on the 22nd'],
  ['Venue', 'Sathyabama Indoor Stadium, Rajiv Gandhi Salai (OMR), Chennai'],
  ['Focus', 'Open innovation online. Finale tracks are revealed on the day'],
  ['Who can join', 'Undergraduate and postgraduate engineering and technology students in India, with a physical college ID'],
  ['Team size', '3 to 5. Cross-college teams are allowed'],
  ['Registration', '₹400 per team for the online round, then ₹400 per person for finalists. Closes 5 January 2027, 11:59 PM IST'],
  ['Included', 'Finalists get meals, Wi-Fi and shared rest areas, not private rooms'],
  ['Official pages', `${ext('https://www.kairos2027.in/', 'KAIROS website')} · ${ext('https://konfhub.com/kairos-2027', 'Register on KonfHub')} · <a href="/hackathons/kairos-2027-2">our listing</a>`],
])}
<p><strong>Best for:</strong> experienced engineering teams who already work well together, especially those with a hardware or cloud project worth pushing further.</p>

<h2 id="innerve">6. Innerve 11.0, Pune</h2>
${figure('v1793091960/hackathonfinder/banners/devfolio-feaf6d51a5ba4774acf1ccaaa1d4b789-1ff18ad5.jpg', 1552, 874, 'Innerve banner with gold lettering, hot air balloons and the dates 29 to 30 January 2027', 'Artwork: AIT Open Source Software Club, via Devfolio')}
<p>Innerve bills itself as India’s largest student-driven hackathon. We can’t verify that claim, but this is its eleventh edition, which is a long run for a student event. It’s organised by the Open Source Software Club at the Army Institute of Technology.</p>
<p>The nine themes are Web3 and Blockchain, Defence Systems, Healthcare, FinTech, Cybersecurity, EduTech, Game Development, AR/VR and Logistics, with open innovation also accepted. Defence is the one to notice. It’s an unusual track for a student hackathon, and a natural fit for this host.</p>
<p>An online idea round decides who reaches the 24-hour finale. Pre-made projects aren’t allowed, so arrive with a plan instead of a repository.</p>
<h3>Two details to check</h3>
<ul>
<li><strong>The deadline.</strong> The Devfolio form is set to close on 30 December 2026. The Innerve website says idea pitching runs until 8 January 2027. Work to 30 December.</li>
<li><strong>Eligibility.</strong> The website says participants are undergraduates. The Devfolio FAQ says anyone who loves to code is welcome. Postgraduates should ask the organisers before applying.</li>
</ul>
${facts([
  ['Organiser', 'Open Source Software Club, Army Institute of Technology (AIT), Pune'],
  ['Date', '29–30 January 2027, 24 hours'],
  ['Venue', 'Army Institute of Technology, Dighi, Pune'],
  ['Team size', '2 to 4. Cross-college teams are allowed'],
  ['Registration', 'Free, on Devfolio'],
  ['Prizes', 'Advertised pool of ₹12 lakh+, including ₹1,25,000, ₹75,000 and ₹50,000 for the top three. The pool also counts merchandise, credits and sponsor benefits'],
  ['Included', 'Meals for finalists'],
  ['Official pages', `${ext('https://innerve-11.devfolio.co/', 'Apply on Devfolio')} · ${ext('https://www.innerve.tech/', 'Innerve website')} · <a href="/hackathons/innerve-11-0">our listing</a>`],
])}
<p><strong>Best for:</strong> undergraduate teams who want a competitive national event with no entry fee, and builders drawn to defence, security or games.</p>

<h2 id="nirmaan">7. Nirmaan ’27, Mumbai</h2>
${figure('v1797517864/hackathonfinder/banners/unstop-1844726-d8960abf.jpg', 2200, 1260, 'Nirmaan ’27 listing banner from Unstop naming Mukesh Patel School of Technology Management and Engineering, Mumbai', 'Artwork: SPARC, MPSTME NMIMS, via Unstop')}
<p>Nirmaan has the sharpest brief of the seven: “Find a task worth automating, and build a solution that actually delivers.” Every problem statement is about AI and workflow automation.</p>
<p>It also gives you time. Problem statements are released on 1 January and submissions close on 23 January, so you get around three weeks to build, test with real users and throw away your first version. Shortlisted teams then present on campus on 30 January: ten minutes for the demo and deck, five for questions.</p>
<p>The cash prizes are modest, and the page is upfront about it. What’s interesting is the other offer, since companies that find an automation useful may offer interviews for paid internships.</p>
${facts([
  ['Organiser', 'SPARC, Department of Computer Engineering, MPSTME, NMIMS Mumbai, co-organised with SheBuilds'],
  ['Dates', 'Online qualifier 1–23 January 2027. Shortlist expected 24 January. Finale 30 January from 8:00 AM'],
  ['Venue', 'Finale at MPSTME, NMIMS, Vile Parle (West), Mumbai'],
  ['Focus', 'AI and workflow automation'],
  ['Who can join', 'Students at any skill level. Finalists need a college ID and a government ID'],
  ['Team size', '1 to 3. Teams can’t change after registering, and every member must attend the finale'],
  ['Registration', 'On Unstop until 20 January 2027, 11:59 PM. A ₹300 payment is set on the registration, but the description doesn’t say whether it’s per team or per person'],
  ['Prizes', '₹20,000 in cash (₹11,000, ₹6,000 and ₹3,000), plus a SheBuilds prize for the best all-girls team'],
  ['Official page', `${ext('https://unstop.com/hackathons/nirmaan-27-mukesh-patel-school-of-technology-management-and-engineering-nmims-mumbai-1844726', 'Register on Unstop')} · <a href="/hackathons/nirmaan-27">our listing</a>`],
])}
<p><strong>Best for:</strong> solo builders and small teams who do better with weeks than hours, and students who want a portfolio project a business might use.</p>

<h2>Which one should you pick?</h2>
<ul>
<li><strong>Your first hackathon:</strong> Codex for a single day, or TecHacks for the overnight version.</li>
<li><strong>No team yet:</strong> Codex or Nirmaan, both of which accept solo builders.</li>
<li><strong>The hardest test:</strong> KAIROS, with 48 hours and unseen problem statements.</li>
<li><strong>No entry fee and a big stage:</strong> Innerve.</li>
<li><strong>Research over racing:</strong> SAFL.</li>
<li><strong>Learning without competing:</strong> Dev Conf Amravati.</li>
</ul>

<h2>How to prepare for a January hackathon</h2>
<h3>Choose teammates for coverage</h3>
<p>Four backend developers will build a lovely API that nobody can see. Aim for someone who can build, someone who can design and someone who can explain. Then agree on the awkward things early: who decides, who’s sleeping when, and how prize money is split.</p>
<h3>Use a stack you already know</h3>
<p>A hackathon is a poor place to learn a framework. Pick tools your team has shipped with before and allow yourselves one new thing at most. For TecHacks and KAIROS, where problems are revealed on the day, set up sign-in, a database and deployment as practice so none of it surprises you.</p>
<h3>Build the demo path first</h3>
<p>Your MVP is the single journey you’ll show the judges. Make that work from end to end, then improve it. If you need a starting point, try our <a href="/blog/hackathon-project-ideas">hackathon project ideas</a>, and read the rules on reused code first.</p>
<h3>Write the pitch before the last hour</h3>
<p>Start with the person who has the problem, show the product solving it, and finish with what comes next. Record a backup video of the demo. Our guide to <a href="/blog/pitch-your-project-in-three-minutes">pitching in three minutes</a> has a structure you can borrow.</p>
<h3>Plan backwards from the deadline</h3>
<p>For a 24-hour event, try two hours to decide, fourteen to build, four to fix and the rest for the pitch and some sleep. Freeze new features well before submission. Check travel now, too: late-January trains to Pune, Mumbai and Chennai won’t wait for a shortlist.</p>
<h3>Talk to people</h3>
<p>Ask mentors specific questions, and visit other tables once your build is stable. Follow up within two days, while they still remember you. That matters even more at Dev Conf and SAFL, where the conversations are the point.</p>

<h2>Find your hackathon teammates</h2>
<p>TecHacks, Innerve and KAIROS all need a team, and the deadlines are close. <a href="/teams">HackathonFinder Team Finder</a> is a board where you can browse teams looking for members, or students looking for a team.</p>
<p>You can filter by hackathon, city, distance and skills. If a team looks right, sign in and send a request to join. If you already have an idea, post it with the skills you have and the skills you need. Two tips: name the exact event, and write one honest sentence about what you’ve built before. Our guide on <a href="/blog/find-the-right-teammates">finding the right teammates</a> covers what to discuss before you commit.</p>

<h2>Make January count</h2>
<p>You don’t need to win any of these for the month to be worthwhile. Finish one small thing, show it to a stranger and learn how somebody else solved the same problem. That’s a better start to 2027 than another saved tutorial.</p>
<p>Pick one event tonight, check its official page and message two people you’d like to build with. If none of the seven fits, <a href="/hackathons">explore every open hackathon on HackathonFinder</a>, see what’s on the <a href="/calendar">calendar</a>, or browse <a href="/events">tech events</a> and <a href="/themes/ai-ml">AI hackathons</a>.</p>

<h2>Frequently asked questions</h2>
${faqs.map((f) => `<h3>${f.q}</h3>\n<p>${f.a}</p>`).join('\n')}

<h2>How we checked this</h2>
<p>On 25 December 2026 we read each organiser’s registration page, plus the event’s own website where there is one. Where two official sources disagree, we’ve told you both. Organisers do change plans, so the official page always wins. Spotted something out of date? Tell us in the <a href="/community">community</a>.</p>`;

export const january2027Post: BlogPost = {
  slug: 'hackathons-tech-events-india-january-2027',
  title: '7 Hackathons & Tech Events in India to Attend in January 2027',
  metaTitle: 'Upcoming Hackathons in India January 2027: 7 Events',
  excerpt:
    'Five hackathons, a developer conference and an AI symposium in India this January 2027, checked with the organisers: dates, fees, teams and deadlines.',
  category: 'Guides',
  author: 'HackathonFinder Team',
  date: '25 Dec 2026',
  readMinutes: 14,
  theme: 'open-innovation',
  keywords: [
    'upcoming hackathons in India January 2027',
    'hackathons in India 2027',
    'January 2027 hackathons',
    'college hackathons in India',
    'technology events in India 2027',
    'student coding competitions',
    'AI hackathons in India',
    'hackathon events for engineering students',
  ],
  faqs,
  contentHtml,
};
