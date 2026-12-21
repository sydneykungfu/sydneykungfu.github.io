# Preschool Page AI Visibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `preschool-kung-fu-sydney.html` easy for AI tools to quote to nearby centre staff: price, area served, booking, plus matching structured data, a fuller `llms.txt` entry and an off-site checklist.

**Architecture:** Static Jekyll page. Edit the page's front matter, add one HTML section, rewrite the "Near You" section, extend the FAQ, and replace the `Course` JSON-LD with `Service` + `FAQPage`. Only Tailwind classes already in `assets/css/tailwind.min.css` are used, so no CSS rebuild.

**Tech Stack:** Jekyll (Docker), Tailwind (prebuilt), schema.org JSON-LD.

**Spec:** `docs/superpowers/specs/2026-12-18-preschool-aio-design.md`

## Global Constraints

- Price wording, everywhere it appears: **"From $100 per session — quoted per centre"** (capital F at sentence start, lower-case mid-sentence). No session length, group size or GST status anywhere.
- Service area (exact names and order):
  - Hornsby Shire: Hornsby, Waitara, Asquith, Thornleigh, Normanhurst, Pennant Hills, Cherrybrook, Beecroft
  - City of Ryde: Marsfield, Ryde, Eastwood, North Ryde, Macquarie Park, West Ryde
  - City of Parramatta (north): Epping, Carlingford
  - Ku-ring-gai: Wahroonga, Turramurra, Pymble, Gordon
  - The Hills Shire: Castle Hill, Baulkham Hills, Kellyville, Bella Vista, Norwest, Rouse Hill, West Pennant Hills, Dural
- Contact: phone `0491 703 514` / `+61491703514`, email `angus@sydneykungfu.au`.
- Classes allowed (already in built CSS): those already on this page plus `text-left`, `border-l-4`, `border-red-600`, `sm:grid-cols-2`, `lg:grid-cols-3`. Do not use `text-base` (not in the build).
- Do not touch the hero, photo, benefits, credentials or instructor sections, or the contact buttons / sticky CTA.
- **No commits until QA (Task 5) passes** — CLAUDE.md requires QA before any `git commit`. One commit at the end.
- Build-only command (used for checks): `docker run --rm -v "$PWD":/srv/jekyll my-jekyll-site bundle exec jekyll build` (build the image first per README if missing: `docker build -t my-jekyll-site .`).

## Review Focus

- FAQ text drift: every `FAQPage` answer must match the visible FAQ answer word for word, or Google ignores or flags it. Pinned by the check in Task 2 Step 3.
- Invalid JSON-LD (trailing comma, unescaped quote, `&amp;` inside JSON) silently kills all structured data. Pinned by the JSON parse in Task 2 Step 3.
- The suburb list on a 375px phone: five council groups must stack in one column with no sideways scroll. Pinned in Task 5 mobile QA.
- The "At a Glance" block must not push the first Call/WhatsApp action far down on mobile; it carries its own contact line. Checked in Task 5.
- Liquid in front matter: the title contains `|` and `$`; keep it in double quotes so YAML and `og:title` render correctly. Pinned by the `<title>` grep in Task 1 Step 3.

---

### Task 1: Page copy — front matter, "At a Glance", "Near You", FAQ

**Files:**
- Modify: `preschool-kung-fu-sydney.html` (front matter lines 1–19; insert after hero section ending ~line 37; FAQ ~lines 192–213; Near You ~lines 261–269)

**Interfaces:**
- Produces: four new FAQ entries (exact question and answer text below). Task 2 copies them, and the four existing FAQ entries, into `FAQPage` JSON-LD verbatim.

- [ ] **Step 1: Confirm starting state**

Run: `grep -c "for-centres\|From \$100" preschool-kung-fu-sydney.html`
Expected: `0`

- [ ] **Step 2: Front matter**

- `title`: `"Preschool Kung Fu Incursion | Daycare & Early Learning Centres Sydney | From $100"`
- `meta.description`: `"Play-based Kung Fu incursion for children aged 3–5. We come to daycare and early learning centres in Hornsby Shire, City of Ryde, north Parramatta, Ku-ring-gai and The Hills Shire. From $100 per session, quoted per centre."`
- `meta.keywords`: append `, preschool incursion hornsby, childcare incursion the hills, preschool incursion ku-ring-gai, daycare incursion ryde, preschool martial arts castle hill`

- [ ] **Step 3: Insert `<section id="for-centres">` directly after the hero `</section>`**

Styled like the credentials cards: `py-10 bg-white`, inner `max-w-3xl mx-auto bg-gray-50 p-6 rounded-lg border-l-4 border-red-600 text-left`. Heading `<h2 class="text-2xl font-bold mb-4">For Centres: At a Glance</h2>`, then a `list-disc list-inside text-gray-700 space-y-2` list with exactly these items:

```
<strong>Price:</strong> From $100 per session — quoted per centre.
<strong>Ages:</strong> 3–5 years (preschool and early learning rooms).
<strong>We come to you:</strong> Hornsby Shire, City of Ryde, north Parramatta (Epping, Carlingford), Ku-ring-gai and The Hills Shire.
<strong>Included:</strong> public liability insurance, Working With Children Check, Senior First Aid, and an ABN invoice.
<strong>Book:</strong> call or WhatsApp Sifu Angus on <a href="tel:+61491703514" class="text-blue-600">0491 703 514</a>, or email <a href="mailto:angus@sydneykungfu.au" class="text-blue-600">angus@sydneykungfu.au</a>.
```

- [ ] **Step 4: Rewrite the `#near-me` section body**

Keep the `h2` and the `{{ contact_buttons }}` line. Replace the single paragraph with: an intro paragraph `We bring preschool Kung Fu incursions to daycare and early learning centres across Sydney's North Shore, North West and Hills District:` then a `grid gap-4 sm:grid-cols-2 lg:grid-cols-3 max-w-4xl mx-auto mb-6 text-left` of five `bg-white p-4 rounded-lg` cards, each `<h3 class="font-bold mb-1">{Council}</h3><p class="text-sm text-gray-600">{suburbs, comma-separated}</p>` using the Global Constraints list. Close with `<p class="text-gray-600 mb-6">Centre just outside these areas? Ask us — we'll let you know if we can come to you.</p>`.

- [ ] **Step 5: Add four FAQ entries** at the top of the FAQ `space-y-6` list, same markup as existing entries (`h3.font-semibold.text-xl` + `p.mt-2.text-gray-700`), exact text:

1. **How much does a preschool kung fu incursion cost?** — `From $100 per session — quoted per centre. The final price depends on the number of groups and whether you book a one-off visit or a regular program. Call or WhatsApp 0491 703 514 for a quote.`
2. **Which areas do you travel to?** — `We come to daycare and early learning centres in Hornsby Shire, City of Ryde, north Parramatta (Epping, Carlingford), Ku-ring-gai and The Hills Shire — including Hornsby, Waitara, Marsfield, Eastwood, Epping, Wahroonga, Castle Hill and Baulkham Hills.`
3. **How do we book an incursion for our centre?** — `Call or WhatsApp Sifu Angus on 0491 703 514, or email angus@sydneykungfu.au with your centre name, suburb, and the number and ages of children. We'll find a time that fits your routine and send an ABN invoice.`
4. **What space do you need?** — `An indoor room or outdoor area where the children can move freely. Your educators stay with the children as usual.`

- [ ] **Step 6: Build and verify**

Run the build-only command, then:
`grep -o "<title>[^<]*</title>" _site/preschool-kung-fu-sydney.html` → contains `Preschool Kung Fu Incursion` and `From $100`
`grep -c 'id="for-centres"' _site/preschool-kung-fu-sydney.html` → `1`
`for s in "Rouse Hill" "Gordon" "Carlingford" "Macquarie Park" "Beecroft"; do grep -c "$s" _site/preschool-kung-fu-sydney.html; done` → each ≥ `1`
`grep -c "text-base" preschool-kung-fu-sydney.html` → `0`

---

### Task 2: Structured data — `Service` + `FAQPage`

**Files:**
- Modify: `preschool-kung-fu-sydney.html` (the `<script type="application/ld+json">` block at the end, ~lines 273–330)

**Interfaces:**
- Consumes: the 8 visible FAQ entries from Task 1 (4 new + 4 existing), verbatim.

- [ ] **Step 1: Replace the `Course` block with a `Service` block**

Fields: `@type: "Service"`, `name: "Preschool Kung Fu Incursion — Sydney"`, `serviceType: "Childcare incursion: preschool martial arts and movement"`, `description` (same as the new meta description), `url`, `image` (unchanged), `provider` (the existing Organization object, unchanged), `audience: {"@type": "Audience", "audienceType": "Daycare and early learning centres for children aged 3–5"}`, `areaServed`: five `{"@type": "AdministrativeArea", "name": "<Council>, NSW"}` then one `{"@type": "Place", "name": "<Suburb>, NSW"}` per suburb from Global Constraints. `offers`:

```json
{
  "@type": "Offer",
  "description": "From $100 per session — quoted per centre",
  "priceSpecification": {
    "@type": "PriceSpecification",
    "minPrice": 100,
    "priceCurrency": "AUD"
  }
}
```

Use raw `&` → write "and" instead; no HTML entities inside JSON.

- [ ] **Step 2: Add a second `<script type="application/ld+json">` with `FAQPage`**

`mainEntity`: 8 `Question` objects in visible order, `name` = question text, `acceptedAnswer.text` = answer text exactly as rendered (decode `&amp;` to `&`).

- [ ] **Step 3: Build and verify JSON parses and FAQ text matches the page**

Run the build-only command, then:

```bash
python3 - <<'EOF'
import json, re, html
p = open("_site/preschool-kung-fu-sydney.html", encoding="utf-8").read()
blocks = [json.loads(b) for b in re.findall(r'<script type="application/ld\+json">(.*?)</script>', p, re.S)]
types = [b.get("@type") for b in blocks]
assert "Service" in types and "FAQPage" in types and "Course" not in types, types
svc = next(b for b in blocks if b["@type"] == "Service")
assert len(svc["areaServed"]) == 5 + 28, len(svc["areaServed"])
assert svc["offers"]["priceSpecification"]["minPrice"] == 100
faq = next(b for b in blocks if b["@type"] == "FAQPage")
sec = p.split('id="faq"')[1].split("</section>")[0]
vis_q = [html.unescape(re.sub(r"\s+", " ", q)).strip() for q in re.findall(r"<h3[^>]*>(.*?)</h3>", sec, re.S)]
vis_a = [html.unescape(re.sub(r"\s+", " ", a)).strip() for a in re.findall(r'<p class="mt-2[^"]*">(.*?)</p>', sec, re.S)]
assert [q["name"] for q in faq["mainEntity"]] == vis_q
assert [q["acceptedAnswer"]["text"] for q in faq["mainEntity"]] == vis_a
print("OK", len(vis_q), "FAQs")
EOF
```

Expected: `OK 8 FAQs`

---

### Task 3: `llms.txt`

**Files:**
- Modify: `llms.txt` (Classes list, Preschool line; FAQ section)

- [ ] **Step 1: Replace the Preschool line with:**

`- [Preschool Kung Fu Incursion](https://sydneykungfu.au/preschool-kung-fu-sydney.html): Play-based Kung Fu incursion for children aged 3–5, delivered at daycare and early learning centres. From $100 per session — quoted per centre. Serves Hornsby Shire, City of Ryde, north Parramatta (Epping, Carlingford), Ku-ring-gai and The Hills Shire. Insured, WWCC, Senior First Aid, ABN invoice. Book by phone/WhatsApp 0491 703 514.`

- [ ] **Step 2: Add to the FAQ section, after the cost question:**

`**Do you run preschool or daycare incursions?** Yes. Sifu Angus brings a play-based Kung Fu program for ages 3–5 to centres in Hornsby Shire, City of Ryde, north Parramatta, Ku-ring-gai and The Hills Shire, from $100 per session (quoted per centre).`

- [ ] **Step 3: Verify**

Run: `grep -c "From \$100\|from \$100" llms.txt` → `2`; `grep -c "The Hills Shire" llms.txt` → `2`

---

### Task 4: Off-site checklist

**Files:**
- Create: `docs/superpowers/2026-12-18-preschool-offsite-checklist.md`

- [ ] **Step 1: Write the checklist** with three sections, each with ready-to-paste text using the Global Constraints wording:
  1. **Google Business Profile** — add service "Preschool kung fu incursion" (price "From $100", description ≤ 300 chars), add each council as a service area, post one update linking to the preschool page.
  2. **Incursion directories** — list the program on childcare incursion directories that centre staff search. Give a 50-word and a 150-word listing description, and the page URL. The builder names no specific directory as "verified"; Angus picks.
  3. **Reviews** — a short message Angus can send a centre he has taught at, asking for a Google review that mentions "incursion" and the suburb.

- [ ] **Step 2: Verify**

Run: `grep -c "From \$100" docs/superpowers/2026-12-18-preschool-offsite-checklist.md` → ≥ `1`

---

### Task 5: QA and commit

**Files:** none changed (fixes go back to the owning task)

- [ ] **Step 1: Serve** per README: `docker run --rm -p 4000:4000 -v "$PWD":/srv/jekyll my-jekyll-site`, open `http://0.0.0.0:4000/preschool-kung-fu-sydney.html`.
- [ ] **Step 2: Mobile (375×812) first** — "At a Glance" readable, no sideways scroll; council cards in one column; FAQ readable; sticky CTA doesn't cover the last council card. Screenshot.
- [ ] **Step 3: Desktop second** — council cards in 3 columns; "At a Glance" centred at `max-w-3xl`. Screenshot.
- [ ] **Step 4: Re-run the Task 2 Step 3 script** → `OK 8 FAQs`.
- [ ] **Step 5: Commit** (only after Steps 2–4 pass)

```bash
git add preschool-kung-fu-sydney.html llms.txt docs/superpowers/specs/2026-12-18-preschool-aio-design.md docs/superpowers/plans/2026-12-18-preschool-aio.md docs/superpowers/2026-12-18-preschool-offsite-checklist.md
git commit -m "feat: improve preschool page AI visibility with price, service area and FAQ schema"
```

- [ ] **Step 6: After deploy (Angus)** — paste the live URL into Google Rich Results Test and confirm FAQ and no errors.
