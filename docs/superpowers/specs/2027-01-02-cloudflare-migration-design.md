# Move sydneykungfu.au from GitHub Pages to Cloudflare Workers — design

Date: 2027-01-02 · Status: approved by Angus 2027-01-02

## Why

The site runs on GitHub Pages, which on the free plan needs a public repository. Angus wants the
repository private without paying, without losing search or AI visibility, and without breaking
any form.

## Requirements

1. Free.
2. Served from a CDN.
3. GitHub repository becomes private.
4. Secure.
5. No effect on current SEO or AI visibility (AIO).
6. All forms keep working.
7. New site runs in parallel; traffic moves only after it is well tested.
8. Stay inside the free quotas of the Cloudflare account, which already runs other projects.

Non-goals: redesign, content changes, URL changes, a new form backend, moving the chat API.

Anti-goals: any indexed URL starting to redirect; lost email after the DNS move; a period where
neither host serves the site.

## Approaches considered

1. **Cloudflare Workers static assets** (picked): free unlimited static requests, and URL handling
   can be set to match today's exactly.
2. Cloudflare Pages: always redirects `/enroll.html` to `/enroll`, which changes every indexed URL.
3. Netlify or Vercel: a second account and a second set of quotas to watch.

## Current state (measured 2027-01-02)

- Jekyll site: 118 HTML pages, 105 sitemap URLs, about 430 files, largest file 3.8 MB.
- DNS is at GoDaddy (`ns13`/`ns14.domaincontrol.com`), DNSSEC off. `train.sydneykungfu.au` already
  points to a Cloudflare Pages project in the same account.
- `https://www.sydneykungfu.au` is broken: GitHub's certificate does not cover it.
- `README.md`, `Dockerfile`, `package.json` and similar files are publicly served.
- Forms post from the browser to a Google Apps Script, so they do not depend on the host.

Cloudflare account (four apps: `hardclutch-clothing-web`, `kungfu-training`,
`kungfu-training-cron`, `rooftop-kung-fu`):

| Quota | Used | Free limit | This site adds |
|---|---|---|---|
| Worker/Function requests | 466 so far that UTC day | 100,000/day | 0 (static files are not counted) |
| D1 rows read / written, 24h | 4,592 / 56 | 5M / 100k per day | 0 |
| Cron triggers | 1 | 5 | 0 |
| Static files per Worker | n/a | 20,000 | about 430 |
| Build minutes | the two Pages projects have no Git builds | 3,000/month | an estimated 1–2 per publish |

## Design

**Serving.** A Worker named `sydneykungfu` with static assets only and no script.
`html_handling` is `none`, so Cloudflare never rewrites or redirects by itself. A build step
generates `_redirects` from the built pages to reproduce GitHub's behaviour:

| Request | Response |
|---|---|
| `/enroll.html` | 200 |
| `/enroll` | 200, same page |
| `/blog/` | 200 |
| `/blog` | 301 to `/blog/` |
| unknown path | 404 with `404.html` |

A local prototype of this was compared with the live site. Every page had the same status,
redirect and content. Only equivalent content types (`audio/mp3` → `audio/mpeg`,
`application/javascript` → `text/javascript`) and sitemap order/build time differed.

**Build.** Cloudflare Workers Builds deploys on every push to `main`, as GitHub Pages does today.
Jekyll versions are pinned with a committed `Gemfile.lock`.

**Security.** HTTPS only, HSTS, `nosniff`, `X-Frame-Options: SAMEORIGIN`, strict referrer policy.
Internal files are not published. Cloudflare's GitHub app gets access to this one repository.
The repository has been public, so private status does not recall copies already made.

**SEO and AIO.** URLs, canonicals, `robots.txt`, `llms.txt` and sitemap stay the same. The
`workers.dev` test address sends `X-Robots-Tag: noindex`. Cloudflare features that change pages or
block crawlers stay off: Bot Fight Mode, AI bot blocking, Bot Preference Sync, Rocket Loader, Email
Obfuscation.

**Traffic switch.**
1. Move nameservers to Cloudflare with every record copied and the site still pointing to GitHub.
   Visitors see no change.
2. Attach a Worker route to `sydneykungfu.au/*`. It does nothing while the DNS records are
   "DNS only".
3. Turn the proxy on for the four GitHub `A` records. Traffic now goes to the Worker.
   **Rollback is the same switch, off.** Both hosts serve the same content throughout.

**Going private, after 14 clean days.** Replace the GitHub `A` records with a placeholder, remove
the domain from GitHub Pages, unpublish, then make the repository private. From then on rollback
means redeploying an earlier Cloudflare version. The `sydneykungfu.github.io` redirect stops.

## Known risk: audio on Safari

Workers answers partial (`Range`) requests with the whole file; GitHub answers with the part.
Safari may refuse to play audio this way. The 45 clips on `kungfu-movements.html` are 5–9 KB. Test on
iPhone; if they fail, add a small script for `/assets/audio/*` only. Those requests would count
towards the 100,000/day quota.
