# Preschool page AI visibility (AIO) — design

Date: 2026-12-18 · Size: small change

## Why

When staff at a nearby preschool, daycare or early learning centre ask an AI tool (ChatGPT,
Perplexity, Google AI Overviews, Claude) something like "kung fu incursion for our preschool near
Castle Hill", the answer should name Tse Kung Fu Academy's preschool program, with a price, the
area served and how to book.

Today `preschool-kung-fu-sydney.html` has the right words (incursion, EYLF, WWCC) but no price, a
short suburb list, a parent-focused FAQ, no FAQ markup, and `areaServed` sits on a `Course`, which
does not support it. The `llms.txt` entry is one vague sentence.

## Goals / non-goals

- Goal: quotable facts for centre staff: **"From $100 per session — quoted per centre"**, the
  councils and suburbs served, ages 3–5, what's included and how to book.
- Goal: structured data that AI tools and Google can read: the service area, the price and the FAQ.
- Goal: a checklist of off-site steps Angus does himself.
- Non-goal: separate pages per council or suburb.
- Non-goal: Chinese versions of the preschool page.
- Non-goal: changes to page design or layout beyond the new block and FAQ entries.
- Anti-goal: a page that reads as keyword-stuffed to a centre director. Suburb names go in one
  readable section, not sprinkled everywhere.
- Anti-goal: publishing details Angus didn't agree to (session length, group size, GST status).

## Approaches considered

1. **On-page + structured data + `llms.txt`, plus off-site checklist** (picked): one page to
   maintain, fixes the gaps AI tools actually read.
2. A plus one page per council: more local surface, but near-duplicate pages are often discounted
   and five pages need to stay in sync.
3. On-page only: misses Google Business Profile and directories, which AI tools lean on heavily.

## Design

### Service area (as agreed)

| Council | Suburbs |
|---|---|
| Hornsby Shire | Hornsby, Waitara, Asquith, Thornleigh, Normanhurst, Pennant Hills, Cherrybrook, Beecroft |
| City of Ryde | Marsfield, Ryde, Eastwood, Denistone, North Ryde, Macquarie Park, West Ryde |
| City of Parramatta | Epping, Carlingford, North Rocks, Telopea, Dundas Valley, Ermington, Melrose Park |
| Ku-ring-gai | Wahroonga, Turramurra, Pymble, Gordon |
| The Hills Shire | Castle Hill, Baulkham Hills, Kellyville, Bella Vista, Norwest, Rouse Hill, West Pennant Hills, Dural |

### `preschool-kung-fu-sydney.html`

- **Title / meta description**: lead with "Preschool Kung Fu Incursion", name the five councils,
  and include "from $100 per session".
- **New "For Centres: At a Glance" block** after the hero: a short list with the price (from $100 per
  session, quoted per centre), ages 3–5, "we come to you" plus the councils, what's included
  (public liability insurance, WWCC, Senior First Aid, ABN invoice), and how to book (call, WhatsApp,
  email). Plain sentences an AI tool can quote as-is.
- **"Near You" section**: replace the short suburb sentence with the council → suburb list above.
- **Centre FAQ entries** added to the existing FAQ: "How much does a preschool kung fu incursion
  cost?", "Which areas do you travel to?", "How do we book an incursion for our centre?", "What
  space do you need?" (answer kept general: an indoor room or outdoor area where children can
  move freely). Existing parent FAQs stay.
- **Structured data**: replace the `Course` block with a `Service` (provider = the academy,
  `areaServed` = the five councils plus suburbs as `AdministrativeArea` / `Place`, `offers` with
  `price` 100 AUD as a "from" price via `priceSpecification` `minPrice`), and add a `FAQPage`
  matching the visible FAQ text word for word.

### `llms.txt`

Expand the Preschool line: ages 3–5, mobile incursion for daycare and early learning centres,
from $100 per session (quoted per centre), the five councils, the contact. Add the cost question to
the FAQ section.

### Off-site checklist (for Angus)

A short markdown file with copy-paste wording: add a "Preschool kung fu incursion" service to the
Google Business Profile (with the "from $100" price and service areas), list the program on
childcare incursion directories, and ask a centre already taught for a Google review that mentions
"incursion".

## Left to the builder

- Exact wording and placement within the page's existing Tailwind classes. Use only classes already
  present in `tailwind.min.css`, or rebuild CSS per README.
- Validating the JSON-LD (e.g. Google Rich Results Test / schema.org validator).
- QA per CLAUDE.md: Jekyll in Docker, mobile first, then desktop.
