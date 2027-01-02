# Cloudflare Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve sydneykungfu.au from Cloudflare Workers with identical URLs and content, then make the GitHub repository private.

**Architecture:** Jekyll builds `_site`. A Node script adds `_redirects` and `_headers` and removes internal files. Wrangler uploads `_site` as a static-only Worker. DNS moves to Cloudflare first, and traffic moves later with one proxy switch.

**Tech Stack:** Jekyll 4.4.1, Ruby 3.4.11, Node 22, Wrangler 4, Cloudflare Workers static assets and Workers Builds.

**Spec:** `docs/superpowers/specs/2027-01-02-cloudflare-migration-design.md`

## Global Constraints

- Worker name `sydneykungfu`; test address `https://sydneykungfu.rapid-union-88f3.workers.dev`.
- Cloudflare Free plan only. Do not enable anything that asks for payment.
- No URL, content or design changes. GitHub Pages keeps working until Task 8.
- Assets config: `html_handling: "none"`, `not_found_handling: "404-page"`.
- **[Angus]** marks steps only Angus can do. **[OK]** marks steps that need Angus's yes in chat just before they run.
- CLAUDE.md QA applies before every commit: Docker site at http://0.0.0.0:4000/, mobile first, then desktop.
- Never print or commit tokens, DNS exports or the Cloudflare account ID.

## Review Focus

- Email stops after the nameserver move because a record was missed: Task 5 compares every record first and tests mail both ways after.
- Movement audio is silent on iPhone Safari: Task 4 Step 4.
- Ad links with tags (`/enroll.html?gclid=x`, `/blog?utm=x`) lose the tag or return 404: parity list in Task 2.
- A page added next month is missing its extensionless URL: fixture test in Task 1.
- Cloudflare alters `robots.txt` or blocks an AI crawler after the switch: Task 6 Step 5.

## Files

| File | Purpose |
|---|---|
| `scripts/prepare-cloudflare.mjs` (new) | Turn a Jekyll `_site` into a Cloudflare-ready `_site` |
| `scripts/prepare-cloudflare.test.mjs` (new) | Its tests |
| `scripts/check-parity.mjs` (new) | Compare two hosts URL by URL |
| `wrangler.jsonc` (new) | Worker config |
| `Gemfile`, `Gemfile.lock`, `.ruby-version`, `.gitignore` | Pin the build |
| `package.json`, `package-lock.json` | `wrangler` dev dependency and scripts |
| `_config.yml` | Exclude `scripts` and `wrangler.jsonc` from both hosts |
| `README.md` | Deploy and rollback notes |

---

### Task 1: Cloudflare-ready build

**Files:** all in the table above except `check-parity.mjs` and `README.md`.

**Interfaces:**
- Produces: `prepare(siteDir: string) -> { pages: number, rules: number }`, exported from `scripts/prepare-cloudflare.mjs`; running the file directly calls `prepare('_site')` and prints the counts.
- Produces: `npm run build:cloudflare` = `bundle install && bundle exec jekyll build && node scripts/prepare-cloudflare.mjs`.

- [ ] **Step 1: Branch.** `git checkout main && git pull && git checkout -b feat/cloudflare-workers`

- [ ] **Step 2: Write failing tests** (`node:test`, fixture site in a temp folder)

```js
// fixture: index.html, enroll.html, 404.html, blog/index.html, blog/a.en.html, README.md, CNAME
test('writes one rule set per page type', () => {
  prepare(dir);
  const rules = read('_redirects').trim().split('\n');
  assert.ok(rules.includes('/ /index.html 200'));
  assert.ok(rules.includes('/index /index.html 200'));
  assert.ok(rules.includes('/enroll /enroll.html 200'));
  assert.ok(rules.includes('/blog /blog/ 301'));
  assert.ok(rules.includes('/blog/ /blog/index.html 200'));
  assert.ok(rules.includes('/blog/index /blog/index.html 200'));
  assert.ok(rules.includes('/blog/a.en /blog/a.en.html 200'));
});
test('no rule starts from a .html URL', () => {
  prepare(dir);
  assert.ok(!read('_redirects').split('\n').some(l => l.split(' ')[0].endsWith('.html')));
});
test('removes internal files', () => {
  prepare(dir);
  for (const f of ['README.md', 'CNAME']) assert.ok(!existsSync(join(dir, f)));
});
test('rejects a page path containing a space', () => {
  writeFileSync(join(dir, 'my page.html'), '');
  assert.throws(() => prepare(dir), /my page\.html/);
});
test('rejects more than 2000 rules', () => {
  for (let i = 0; i < 2001; i++) writeFileSync(join(dir, `p${i}.html`), '');
  assert.throws(() => prepare(dir), /2000/);
});
```

- [ ] **Step 3: Run** `node --test "scripts/*.test.mjs"` → FAIL, module not found.

- [ ] **Step 4: Implement `prepare`.** Delete from `siteDir`: `CNAME`, `Dockerfile`, `README.md`, `convert-images.sh`, `package.json`, `package-lock.json`, `tailwind.config.js`. Write `_redirects` as tested, and this `_headers`:

```
/*
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin

https://sydneykungfu.rapid-union-88f3.workers.dev/*
  X-Robots-Tag: noindex
```

- [ ] **Step 5: Run** `node --test "scripts/*.test.mjs"` → 6 pass.

- [ ] **Step 6: Add `wrangler.jsonc`**

```jsonc
{
  "name": "sydneykungfu",
  "compatibility_date": "2026-12-31",
  "workers_dev": true,
  "preview_urls": false,
  "assets": {
    "directory": "./_site",
    "html_handling": "none",
    "not_found_handling": "404-page"
  }
}
```

- [ ] **Step 7: Pin the build.** `Gemfile`: `gem 'jekyll', '4.4.1'` and `gem 'jekyll-sitemap', '1.4.0'`. `.ruby-version`: `3.4.11`. Remove `Gemfile.lock` from `.gitignore` and add `.wrangler/`. In the Docker image run `bundle lock --add-platform x86_64-linux`, then commit the lockfile. Run `npm install -D wrangler@4`. Add `scripts` and `wrangler.jsonc` to `exclude` in `_config.yml`.

- [ ] **Step 8: Verify the build on Cloudflare's Ruby.** In a `ruby:3.4` container, run `bundle install && bundle exec jekyll build` → exit 0. On the Mac, run `node scripts/prepare-cloudflare.mjs` → `118 pages, 131 rules` (higher if pages were added since).

- [ ] **Step 9: QA per CLAUDE.md, then [OK] commit** `build: add Cloudflare Workers build`

---

### Task 2: Parity checker

**Files:** Create `scripts/check-parity.mjs`.

**Interfaces:**
- Consumes: `_site` from Task 1.
- Produces: `node scripts/check-parity.mjs <baseA> <baseB>`; prints each difference, exits 1 if any remain.

- [ ] **Step 1: Implement.** For every file in `_site` except `_redirects` and `_headers`, plus each page's extensionless form, each folder with and without its slash, and the extra paths below, compare status, redirect target (host removed, query kept), content type and body hash. Run 16 requests at a time.

  Extra paths: `/nope-xyz`, `/enroll/`, `/Enroll.html`, `/blog/nope.html`, `/blog?utm=x`, `/enroll.html?gclid=x`, `/?utm=x`.

  Ignore only:
  - whitespace at line ends and blank lines in HTML
  - content types `audio/mp3` = `audio/mpeg`, `application/javascript` = `text/javascript`, and a missing `charset` on JSON and webmanifest
  - `sitemap.xml` order and `lastmod`: compare the sorted `<loc>` lists

- [ ] **Step 2: Prove it can fail.** Serve `_site` with `python3 -m http.server 4001 -d _site` and compare with live → exit 1, reporting `/enroll` as 200 → 404.

- [ ] **Step 3: Prove parity.** Run `npx wrangler dev --port 8799`, then `node scripts/check-parity.mjs https://sydneykungfu.au http://localhost:8799` → `0 different`, exit 0.

- [ ] **Step 4: [OK] Commit** `test: add live-site parity check`

---

### Task 3: Parallel site with automatic deploys

- [ ] **Step 1: [OK] First deploy.** `npx wrangler deploy` → prints the test address. GitHub Pages is unaffected.

- [ ] **Step 2: Check the test address**
  - `node scripts/check-parity.mjs https://sydneykungfu.au https://sydneykungfu.rapid-union-88f3.workers.dev` → `0 different`
  - `curl -sI <test address>/enroll.html` → contains `x-robots-tag: noindex`, `strict-transport-security`, `x-frame-options`
  - `/README.md`, `/package.json` and `/Dockerfile` → 404

- [ ] **Step 3: [OK] Push and open a PR to `main`. [Angus] Merge.** Then confirm the live GitHub site still passes `curl -sI https://sydneykungfu.au/enroll.html` → 200.

- [ ] **Step 4: [Angus] Connect the repository.** Cloudflare → Workers & Pages → `sydneykungfu` → Settings → Build → Connect. Sign in to GitHub as the repository owner and choose **Only select repositories → sydneykungfu.github.io**. Branch `main`; build command `npm run build:cloudflare`; deploy command `npx wrangler deploy`; builds for other branches off.

- [ ] **Step 5: Verify.** Retry the build → success. Record its minutes; at the current publishing rate the monthly total must stay under 3,000. Repeat the Step 2 parity check.

---

### Task 4: Test the parallel site

All on the `workers.dev` address, phone size first (375×812), then desktop.

- [ ] **Step 1: Look through** the home page, one page per language, blog list, one blog post, lineage, movements, media coverage → navigation loads, no missing images, no new console errors compared with live.

- [ ] **Step 2: [OK] Submit forms.** Use name `CF TEST <page>`, the academy's own email and phone `0400000000`. This adds real rows and sends real notification emails.

| Form | Pages | Expected |
|---|---|---|
| Enrolment | `/enroll.html`, `/zh/enroll.html`, `/zh-CN/enroll.html`, `/kungfu-classes-adults-hornsby.html`, `/kungfu-classes-marsfield.html` | Thank-you page; row in **Website Enrollments**; email |
| Class request | `/request-a-class.html`, `/kungfu-classes-chatswood.html`, and both in `/zh/` and `/zh-CN/` | Success message; row in **Class Requests**; email |

  Also submit `/enroll` (no `.html`) once with a child age range, to cover the parent/guardian step. Total: 12 submissions, 12 rows, 12 emails. Then **[Angus]** deletes the test rows.

- [ ] **Step 3: Other contact points.** Booking calendar loads on `online-private-class.html` in all three languages. WhatsApp, SMS and call links open. GA4 Realtime shows the visit. The chat page shows its login button. Full chat login is tested in Task 6, because Auth0 only accepts the real domain.

- [ ] **Step 4: Audio on iPhone Safari.** Play five clips on `/kungfu-movements.html`. If they play, continue. If not, add `worker/index.js` and set `main`, `assets.binding: "ASSETS"` and `assets.run_worker_first: ["/assets/audio/*"]`. The Worker fetches the file from `env.ASSETS` and, for a `bytes=a-b` or `bytes=a-` header, returns 206 with the slice and `Content-Range`. It must also set `X-Content-Type-Options`, since `_headers` does not apply to Worker responses. Check: `curl -H 'Range: bytes=0-99'` → 206, 100 bytes. Retest on iPhone.

- [ ] **Step 5: [Angus] Use the test site** on a phone and approve moving DNS.

---

### Task 5: Move DNS, site still on GitHub

- [ ] **Step 1: [Angus] Export the zone file** from GoDaddy and save it outside the repository.

- [ ] **Step 2: [OK] Add `sydneykungfu.au`** to the same Cloudflare account on the Free plan, and import the file. Set **every record to DNS only**.

- [ ] **Step 3: Compare with GoDaddy before switching.** Query Cloudflare's assigned nameserver directly. Every line must match the export, including at least:

| Name | Type | Value |
|---|---|---|
| `@` | A | `185.199.108.153`, `.109.153`, `.110.153`, `.111.153` |
| `@` | MX | `1 aspmx.l.google.com`, `5 alt1`, `5 alt2`, `10 alt3`, `10 alt4` (`.aspmx.l.google.com`) |
| `@` | TXT | SPF, `brevo-code`, two `google-site-verification` |
| `dc-aa8e722993._spfm` | TXT | `v=spf1 include:_spf.google.com ~all` |
| `_dmarc` | TXT | `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` |
| `brevo1._domainkey`, `brevo2._domainkey` | CNAME | `b1.` / `b2.sydneykungfu-au.dkim.brevo.com` |
| `www` | CNAME | `sydneykungfu.au` |
| `train` | CNAME | `kungfu-training.pages.dev` |

- [ ] **Step 4: Zone settings.** SSL/TLS **Full (strict)**; Always Use HTTPS on. Off: Bot Fight Mode, Rocket Loader, Email Obfuscation, Bot Preference Sync. AI Crawler and Agent policies for Search, Agents and Training: **Allow**.

- [ ] **Step 5: [Angus] Change nameservers** in GoDaddy to the two Cloudflare gives. Not on a day with an email campaign. Keep the GoDaddy zone as it is. Allow up to 48 hours.

- [ ] **Step 6: Verify once the zone is active**
  - `curl -sI https://sydneykungfu.au/` → still `server: GitHub.com`
  - `https://train.sydneykungfu.au` loads and sign-in works
  - Mail to `angus@sydneykungfu.au` arrives, a reply from it arrives with SPF pass, and a Brevo test email shows DKIM pass
  - One form submission still works
  - Universal certificate is **Active** for `sydneykungfu.au` and `*.sydneykungfu.au`

  Rollback: put `ns13.domaincontrol.com` and `ns14.domaincontrol.com` back in GoDaddy.

- [ ] **Step 7: [OK] Fix `www`.** Set the `www` record to proxied. Add a redirect rule: host `www.sydneykungfu.au` → `https://sydneykungfu.au` + path, 301, keep query. Check: `curl -sI 'https://www.sydneykungfu.au/enroll.html?a=1'` → 301 to `https://sydneykungfu.au/enroll.html?a=1`. This also proves the Cloudflare certificate works before the main address depends on it.

---

### Task 6: Switch traffic

- [ ] **Step 1: Add the route.** In `wrangler.jsonc`: `"routes": [{ "pattern": "sydneykungfu.au/*", "zone_name": "sydneykungfu.au" }]`. **[OK]** Commit, PR, merge. The build log lists the route; the site is still served by GitHub.

- [ ] **Step 2: Repeat parity** between live and the test address → `0 different`. Publish nothing else until Step 5 is done.

- [ ] **Step 3: [OK] Switch.** In Cloudflare DNS, set the four `A` records to **Proxied**, in a quiet hour.

- [ ] **Step 4: Verify within 10 minutes**
  - `curl -sI https://sydneykungfu.au/` → `server: cloudflare`, no `x-github-request-id`, **no `x-robots-tag`**
  - Parity of `https://sydneykungfu.au` against the test address → `0 different`
  - One enrolment and one class request (`CF TEST live`) → row and email each
  - Chat page login completes; audio plays on iPhone

  **Rollback, if anything fails:** set the four `A` records back to DNS only. GitHub serves again within about 5 minutes.

- [ ] **Step 5: Check crawlers**
  - `curl -s https://sydneykungfu.au/robots.txt | diff - robots.txt` → no output
  - With user agents `Googlebot`, `GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`, `/` and `/llms.txt` return 200 with the normal page. Confirm real crawlers in Cloudflare → AI Crawl Control on day 2, since these requests only imitate them.
  - Search Console: live-test the home page, `/enroll.html` and one blog post → "URL is available to Google". Resubmit the sitemap.

---

### Task 7: Watch for 14 days

- [ ] **Step 1: Day 1, 3, 7 and 14.** Record: Search Console indexed pages, clicks and 404s; GA4 sessions; form rows against emails; Cloudflare requests per day against 100,000; build minutes against 3,000.

- [ ] **Step 2: Pass mark.** No rise in 404s or redirect errors, no missing form entries, and clicks within the normal week-to-week range. If not met, find the cause or roll back; do not start Task 8.

---

### Task 8: Make the repository private

After Step 4, GitHub Pages is no longer a rollback.

- [ ] **Step 1: [OK] Remove the GitHub addresses.** Add a proxied `AAAA` record for `@` with value `100::`, then delete the four `A` records. Check the site still loads.

- [ ] **Step 2: Test Cloudflare rollback.** `npx wrangler versions list` shows at least two versions. **[OK]** Run `npx wrangler rollback`, check the home page, then redeploy the latest version.

- [ ] **Step 3: [OK] Remove the custom domain and unpublish** in GitHub → Settings → Pages. Check `https://sydneykungfu.au/` → 200 from Cloudflare.

- [ ] **Step 4: [Angus] Make the repository private** in GitHub → Settings → Danger Zone. Check: signed out, the repository page → 404.

- [ ] **Step 5: Clean up.** Set `workers_dev` to `false`, delete `CNAME`, and add deploy and rollback notes to `README.md`. **[OK]** Commit, PR, merge. The build must succeed, which proves Cloudflare can read the private repository.

- [ ] **Step 6: Final check.** Load the home page, submit one form, and confirm the old `workers.dev` address no longer serves the site.
