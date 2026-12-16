// Terms of use and privacy policy. Keep them true to what the code does: when a feature
// starts collecting, storing or sharing something new, update the policy in the same change.

export const LEGAL_UPDATED = '18 November 2026';

export const termsHtml = `
<p><em>Last updated: ${LEGAL_UPDATED}</em></p>
<p>These terms cover your use of HackathonFinder.in (“HackathonFinder”, “we”, “us”). By using the site you agree to them. If you don’t agree, please don’t use the site.</p>

<h2>1. What HackathonFinder does</h2>
<p>We find hackathons and similar events across the internet and list them in one place. We do not host events, run registrations or decide who can take part. Every listing links to the organizer’s official page, and registration happens there.</p>

<h2>2. Listings and accuracy</h2>
<p>Listings come from public sources such as event platforms, organizer websites and social media posts, and from events people submit to us. We check listings regularly and show when each one was last checked, but organizers can change dates, rules or prizes at any time.</p>
<ul>
<li>Prizes and fees are shown in your local currency (rupees in India), based on your approximate country or the currency you pick at the bottom of the page. Converted amounts are marked “≈”, use the European Central Bank’s latest daily reference rates, and are estimates; the organizer’s stated amount is what counts.</li>
<li>Times are shown in your own time zone, converted from the time the organizer published.</li>
<li>Distances are straight-line estimates from the location saved in your browser, not travel distances.</li>
</ul>
<p>Always confirm details on the official page before you register, pay or travel. We are not responsible for any event, its organizer, its prizes or its conduct.</p>

<h2>3. Your account</h2>
<p>You can browse without an account. To save hackathons across devices, use Team Finder, chat, post in the community or share a win, you need one. Accounts use an email and password only: we email you a 6-digit code to confirm the address before you can sign in. Google and GitHub sign-in aren’t offered.</p>
<p>Keep your password private and the details on your profile accurate. You are responsible for what happens under your account. You can delete your account at any time from Settings.</p>

<h2>4. What you post</h2>
<p>You keep ownership of what you post: discussions, replies, team posts, win stories, chat messages, profile details and event submissions. By posting, you allow us to store it and show it on HackathonFinder in the places it was posted for.</p>
<p>Don’t post anything that is unlawful, hateful, harassing, sexually explicit, spam, a scam, misleading, or someone else’s personal details or work without permission. An automatic filter blocks offensive words. We may edit or remove content, close team posts, or suspend or delete accounts that break these rules.</p>

<h2>5. Team Finder and chats</h2>
<p>Team Finder helps students find teammates. Any team you form, and anything you agree with other people, is between you and them. Be careful about what personal information you share in chats, and report anyone who makes you uncomfortable.</p>

<h2>6. Submitting and reporting events</h2>
<p>When you submit an event, you confirm the information is public and correct to the best of your knowledge. Our team reviews submissions and may edit them, merge duplicates or decline listings that look misleading, unsafe or spammy. If a listing looks wrong or suspicious, use “Report this listing” on its page.</p>

<h2>7. Organizers</h2>
<p>Organizers can ask us to correct, update or remove their listing by emailing us. Event names, banners and descriptions belong to their organizers. Paid options, such as featured listings, are covered by a separate agreement.</p>

<h2>8. Using the site fairly</h2>
<p>Don’t try to break into accounts or systems, overload the site, get around bans or limits, or collect other users’ personal data. The HackathonFinder name, design and code belong to us.</p>

<h2>9. No guarantees</h2>
<p>We work hard to keep the site accurate and running, but it is provided as it is, without guarantees. To the extent the law allows, we are not liable for losses that come from using the site, from an event or organizer, or from other users.</p>

<h2>10. Changes</h2>
<p>We may update these terms as the product grows. The date at the top shows the latest version. If a change is significant, we will say so on the site.</p>

<h2>11. Contact</h2>
<p>Questions? Email <a href="mailto:hello@hackathonfinder.in">hello@hackathonfinder.in</a>. For account or support issues, write to <a href="mailto:support@hackathonfinder.in">support@hackathonfinder.in</a>.</p>
`;

export const privacyHtml = `
<p><em>Last updated: ${LEGAL_UPDATED}</em></p>
<p>This policy explains what HackathonFinder.in (“HackathonFinder”, “we”, “us”) collects, why, who helps us run the site, and the choices you have. We never sell your personal data.</p>

<h2>1. When you browse</h2>
<p>We run our own analytics to see which pages and hackathons are useful. For each visit we record:</p>
<ul>
<li>the pages you view and how long they stay open;</li>
<li>which hackathon listings were shown on your screen and which you clicked;</li>
<li>the website that sent you to us, if any;</li>
<li>your device type, browser and operating system;</li>
<li>your approximate country, region and city, worked out by our hosting provider from your connection.</li>
</ul>
<p>To count visits, we set two first-party cookies: <code>hf_vid</code>, a random visitor ID kept for one year, and <code>hf_sid</code>, a session ID that ends after 30 minutes of inactivity. We do not store your IP address, and we do not use advertising cookies. If your browser sends a Do Not Track or Global Privacy Control signal, we record nothing.</p>
<p>We also use Google Analytics, loaded through Google Tag Manager, to understand how the site is used and which pages help students. For this, Google receives the pages you view, the site that sent you, your approximate location (worked out from your connection), your device, browser and screen size, and actions such as opening or saving a hackathon. Google Analytics sets its own cookies (<code>_ga</code> and <code>_ga_*</code>), kept for up to two years, and it sees your IP address while the measurement runs. We do not use it for advertising, and we do not send it your name, email address or anything you type into a form. Google Tag Manager and Google Analytics only load after you choose “Accept analytics” in the banner, so until then no Google script runs and no Google cookies are set; you can change or withdraw that choice at any time with “Cookie settings” in the footer. If your browser sends Do Not Track or Global Privacy Control, neither is loaded either.</p>
<p>PostHog measures the same kind of thing: pages you view, clicks and other interactions, your device and browser, and an anonymous visitor id stored in a <code>ph_*</code> cookie and browser storage for up to a year. If you accept analytics, it can also record a replay of your visit — the pages, clicks and movement on screen — so we can see where the site is confusing. Every text field is masked, so what you type into forms (including passwords, email addresses and messages) is not recorded; content marked as private on a page is hidden from the replay. If you sign in, it receives your account id, handle and role, but not your email address or name. PostHog is not loaded at all until you choose “Accept analytics”; withdrawing that choice with “Cookie settings” stops analytics and replay, discards any replay waiting to be sent and removes its cookies and storage. It is also off on admin pages and for browsers that send Do Not Track or Global Privacy Control.</p>

<h2>2. What stays in your browser</h2>
<p>Some things are kept only in your browser’s local storage and are not sent to our servers:</p>
<ul>
<li>your location, if you share it or pick a city, rounded to about 1 km and used to show distances;</li>
<li>hackathons you save and cities you follow while signed out;</li>
<li>a list of things you do while signed out, such as saving a hackathon, used for the activity view on your profile;</li>
<li>your light or dark theme choice, and whether you paused the homepage animations;</li>
<li>the currency you chose for prizes and fees, if you picked one.</li>
</ul>
<p>You can remove all of it by clearing this site’s data in your browser.</p>

<h2>3. If you create an account</h2>
<ul>
<li><strong>Sign-in details:</strong> your name, email and a secure hash of your password — never the password itself. We email a 6-digit code to confirm your address, store only a hash of it, and keep it for ten minutes.</li>
<li><strong>Security signals:</strong> when you sign up, sign in, ask for a code or reset your password, we compute a device identifier in your browser with the open-source FingerprintJS library. We store only a scrambled (hashed) form of it and of your IP address, use them only to stop fake accounts, password guessing and spam, and delete security records after 180 days. They are never used for advertising or analytics.</li>
<li><strong>Your profile:</strong> your handle, profile photo, college, city, bio, skills, LinkedIn and GitHub links, whether you are looking for a team, and your hackathon record (events, projects and results).</li>
<li><strong>Your activity:</strong> hackathons you save or track, cities you follow, notifications, and your email preferences.</li>
<li><strong>What you post:</strong> community discussions and replies, team posts, team requests and invites, win stories, and messages in private chats.</li>
</ul>
<p>Your profile, community posts, team posts and win stories are public: anyone can see them on the site. Private chat messages are visible only to the people in that chat. Our team can access account data when needed to run the site, for example to review reported content or handle a ban.</p>

<h2>4. Event submissions, reports and emails</h2>
<p>When you submit an event, we store the details, links and any poster you upload, and your email if you give it, so we can follow up. Submissions become public listings once reviewed. When you report a listing, we store the report. If you subscribe to the weekly digest, we store your email to send it.</p>
<p>Our team can also send product updates from an admin mail page, for example a welcome note when you join or a reminder about upcoming hackathons. Each one comes from our own mailbox; reply to any of them to ask us to stop.</p>

<h2>5. How we use your information</h2>
<p>To show listings, distances and times that fit you; to run your account, Team Finder, chats and the community; to send the emails you asked for, such as the 6-digit confirmation code, password reset, deadline reminders and the weekly digest; to send occasional product updates from our team; to review submissions and reports; to keep the site safe and block abuse; and to understand which parts of the site are useful so we can improve them.</p>

<h2>6. Services that help us run the site</h2>
<p>We share data only with providers that run parts of the site for us, and only what each one needs:</p>
<ul>
<li><strong>Vercel</strong> hosts the website and tells us your approximate location, which we use for analytics and to show amounts in your country’s currency (the country is sent back to your browser for that and is not stored). Its Speed Insights measures how fast pages load for visitors (the page address, load timings and device type, with no cookies), and is not used when your browser sends Do Not Track or Global Privacy Control.</li>
<li><strong>MongoDB Atlas</strong> stores our database.</li>
<li><strong>Cloudinary</strong> stores profile photos, uploaded posters and event banners.</li>
<li><strong>Gmail SMTP</strong> sends our emails from our own mailbox; <strong>Resend</strong> is a fallback when SMTP isn’t configured.</li>
<li><strong>Anthropic</strong> (Claude) reads the text you type into the search box, and the links, text and posters of submitted events, to turn them into filters and listings.</li>
<li><strong>Google</strong> provides Google Tag Manager and Google Analytics, which measure how the site is used (section 1); neither is loaded when your browser sends Do Not Track or Global Privacy Control. Google and GitHub are not used for sign-in.</li>
<li><strong>PostHog</strong> provides product analytics and consent-gated session replay (section 1), with form inputs masked. It only starts after you accept analytics and is off for Do Not Track and Global Privacy Control visitors.</li>
<li><strong>OpenStreetMap</strong> shows the venue map on in-person events. Loading the map sends your browser’s request to OpenStreetMap.</li>
<li><strong>Frankfurter</strong> supplies the European Central Bank’s exchange rates. Our server fetches them; nothing about you is sent.</li>
</ul>
<p>We may also share information if the law requires it.</p>

<h2>7. Deleting your account</h2>
<p>You can delete your account from Settings. We then remove your email, password, profile photo and profile details, and delete your saved hackathons, activity, notifications and digest subscription. Your open team posts are closed and pending requests are withdrawn. Discussions, replies, win stories and team posts you made stay on the site, shown as “Former student”, and messages you sent in chats stay visible to the people you sent them to. To have a post removed, delete it before closing your account or email us.</p>

<h2>8. Your choices</h2>
<ul>
<li>Edit your profile and email preferences at any time in Settings.</li>
<li>Unsubscribe from any email with the link in it.</li>
<li>Change or withdraw your analytics choice with “Cookie settings” in the footer.</li>
<li>Turn on Do Not Track or Global Privacy Control in your browser to stop our analytics, Google Analytics and PostHog.</li>
<li>Email us to see the data we hold about you, correct it or delete it.</li>
</ul>

<h2>9. Security</h2>
<p>The site is served only over HTTPS, passwords are stored as secure hashes, and access to our systems is limited to our team. No system is perfectly secure, so please use a password you don’t use anywhere else.</p>

<h2>10. Changes</h2>
<p>When what we collect or how we use it changes, we update this policy and the date at the top.</p>

<h2>11. Contact</h2>
<p>Email <a href="mailto:hello@hackathonfinder.in">hello@hackathonfinder.in</a> with any privacy question or request, or <a href="mailto:support@hackathonfinder.in">support@hackathonfinder.in</a> for help with your account.</p>
`;
