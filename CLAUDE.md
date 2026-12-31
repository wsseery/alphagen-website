# CLAUDE.md — alphagen-website

Repo-local facts only. Everything else lives in
`G:\My Drive\Claude\BillSeery\00_Global\GLOBAL_INSTRUCTIONS.md` (ventures, naming, compliance)
and `RUNBOOK_MENU.md` (procedures). **Do not copy those files here — pointers only.**

Venture `01_AlphaGen` — AlphaGen Insurance Agency. Target: **alphageninsurance.com** via GitHub
Pages. Rebuilt from WordPress/Bluehost in Sep 2026 on the same stack as `savingsre-website`.

## ⛔ This repo is PUBLIC

- **No client data, ever.** No client names, policy numbers, DOBs, SSNs, carrier submission data,
  loss runs, dec pages or financial account numbers. Client material stays in
  `01_AlphaGen/clients/` on Drive, which is confidential by default.
- Never commit mailbox exports, form submissions, or anything from `%USERPROFILE%\Downloads`.

## Compliance

- **Insurance content only.** Never mix ventures — nothing here may imply real-estate advice,
  link to real-estate listings, or touch DialRidge product claims. savingsre.com may appear in
  exactly three places: the two real-estate redirect stubs, and the single "See our affiliate
  site" cross-marketing link on `/relocation-and-insurance-guide/` (restored 2026-09-28 at Bill's
  direction). No other real-estate links, listings or documents. The one non-link exception:
  `assets/js/site.js` names the shared Agile CRM account (the real-estate venture's subdomain) for the
  client-side lead post (GATE C, Bill, 2026-10-31); `content_checks.py` allows that file only. The relocation guide PDF that
  gate delivers is hosted on savingsre.com, not here.
- FL insurance licence **G164863** (2-20 General Lines) is the **only** licence that may appear
  on this site. **Never cite 3333692** (the real-estate licence) anywhere in this repo.
- Every page footer carries the Insurance block from `00_Global/LEGAL_DISCLAIMERS.md`, verbatim.
- **Never fabricate** figures, carrier counts, years in business, policy counts, or client names.
  The four homepage statistics were cut on 2026-09-27 at Bill's direction; do not reintroduce
  them or any replacement numbers without a verified source.
- Analytics is GA4 `G-RG0E11KB0Q` via gtag.js in `<head>` of every page. **Never** SavingsRE's
  `GTM-K4HVBNM`. Do not add a Google Ads tag — the imported conversion would double-count.

## Structure

- WordPress URLs are preserved byte-for-byte: `<slug>/index.html` is served at `/<slug>/`.
  Links are root-relative (`/about-us/`). Do not rename or flatten these paths.
- One stylesheet `assets/css/site.css`, one script `assets/js/site.js`. No framework, no build
  step, no node_modules. Header and footer are plain markup repeated in every page.
- Quote pages, landing pages, blog posts, the ebook gates, the homepage, `/get-a-quote/` and
  `/contact/` carry the native `.ag-form` (2026-09-29), posting to `/api/quote` — a Cloudflare Worker
  guarded by Turnstile — with a hidden `line` value per form. List them with
  `grep -rl 'class="ag-form' --include=index.html .` rather than trusting a count here. The relocation
  page has a personal and a business form; the general-inquiry forms carry a line dropdown. No
  page uses JotForm any more. The submit handler lives in `assets/js/site.js` and uses
  `window.agTrack`. `generate_lead` fires **only** in `site.js`, after the Worker answers ok. The
  `/thank-you/` page keeps its `?line=` handling but fires no lead event (2026-11-30): its old fallback for
  visits without `src=ag` counted page visits as leads once no JotForm was left to need it. Never add a
  lead event there again, or every lead double-counts. A refused or failed submission fires
  `ag_form_error` instead (2026-12-01), with `error_reason` (`bad_origin`, `turnstile_missing`,
  `turnstile_failed`, `invalid:<fields>`, `http_<status>`, `network`) and `page_protocol`. Before it,
  a failed submission left no trace anywhere.
- The Worker (source: `01_AlphaGen/quote-api/worker.js` on Drive) stores only `name`, `company`,
  `email`, `phone`, `notes` and `page`, and **silently drops any other field**. That is why the
  general-inquiry line dropdown (`interest`) is folded into `notes` by `site.js` before the POST. A new
  form field needs the same treatment or a Worker change, or its value is lost.
- **Agile CRM (2026-10-31).** After the Worker answers ok, `window.agAgile` in `site.js` sends the
  lead to the Agile web form "AlphaGen Website Lead" (form id 4901019659730944) in the background (GET, `no-cors`, `keepalive`)
  with tags `INS-Contact`, `INS-Role-Client`, `INS-Src-Website`, `ins-dial-list`, `ins-web-lead`
  (welcome-campaign trigger), `INS-Aud-Client-<Commercial|Personal>` and `INS-Line-<tag>`. Risk pages
  set the last two with `data-agile-group`/`data-agile-line` on the form (from `agile_tag` in
  `data/risk-pages.json`); other forms fall back to their `line`. It never blocks the redirect.
  **Partner forms (2026-11-30, PR #116):** a form with `data-agile-role="Partner"` (title agents,
  lenders, bankers; first used on `/title-agents/`) gets `INS-Contact`, `INS-Role-Partner`,
  `INS-Src-Website`, `ins-web-partner` instead, plus `INS-Aud-Partner-<group>` and `INS-Line-<tag>`.
  It is never put on `ins-dial-list` and never triggers the client welcome campaign. Nothing in Agile
  triggers on `ins-web-partner` yet. A page getting its first `.ag-form` also needs Turnstile, or the form cannot submit:
  either the `api.js` tag in `<head>` (copy it from `/contact/`; right for forms near the top), or
  nothing, in which case `site.js` loads it lazily when the form nears the screen or a field takes
  focus (2026-12-09, W1 speed work: the home page, local pages, risk pages and blog posts with a form).
- **Mobile call/quote (W1, 2026-12-09).** `site.js` adds a sticky Call + Get a quote bar below 768px
  on every page except `/thank-you/`, `/secure-info/` and `/agency-technology-consulting/`; it hides
  while a form is on screen. Local pages, risk pages and blog posts carry a `.cta-strip` under the H1
  and the matching `.magnet` box, both from `scripts/add_page_ctas.py` (idempotent; `--check`). The
  strip links to the page's `#quote` anchor and is deliberately not a counted CTA. Both fire
  `click_call` / `click_quote` (with `cta_location`); tel: links still fire `phone_click` as well.
- **Instant quote (2026-12-24).** `/instant-quote/`, one noindex page per coverage and Bill's desk at
  `/instant-quote/desk/` are written by `scripts/build_instant_quote.py`; edit that, not the pages. They load
  `assets/js/instant-quote.js`, `instant-desk.js` and `assets/css/instant-quote.css`, kept apart from `site.js` and
  `site.css` because no other page needs them. They call a second Worker, **`alphagen-instant-api`** at `/api/instant/*`
  (source: `01_AlphaGen/quote-api/instant/` on Drive), so the regular forms never depend on it. If it does not answer,
  the page sends the request to `/api/quote`. Prices and their limits live in that Worker's `pricing.js`, never here.
  These forms carry `data-ag-secure` so `site.js` leaves them alone; `instant-quote.js` fires `generate_lead` once,
  after a request is stored, with `form_line` `instant-<coverage>`, and adds the Agile tag `INS-Src-Instant-Quote`.
  A certificate or "in force" is only ever said after Bill sets that status in the desk.
- `redirects.csv` records the site's 301s, served by Cloudflare Redirect Rules on the
  alphageninsurance.com zone, not Bulk Redirects. Editing the file does not change Cloudflare.
  Each new row needs a matching rule added by hand: wildcard `https://alphageninsurance.com/<old-path>*`,
  static target, 301, "Preserve query string" on when `?src=` tags must carry through.
  10-rule cap (7 used). Old paths may keep a meta-refresh stub as a fallback.
- **The domain cutover is done.** `CNAME` (`alphageninsurance.com`, added 2026-09-28) is live and the
  Pages custom domain is on. Never delete or edit `CNAME`: it takes the site off its domain.

## Conventions

- **LF line endings.** `.gitattributes` (`* text=auto eol=lf`). If a diff shows every file
  modified with symmetric insert/delete counts, run `git diff --ignore-all-space`; if empty, it
  is line-ending churn, not a change.
- **GitHub Pages lags** 30–90 s behind a commit. Verify against
  `raw.githubusercontent.com/wsseery/alphagen-website/main/<path>?t=<ts>` first.
- Blog posts live at `blog/<slug>/index.html` and are listed by hand in `blog/index.html` and
  `sitemap.xml`.
- **Phone is always (561) 220-0402.** If drafted copy carries any other number (Week 04 had
  `917-805-4262`), use the 561 number instead. Never drop the phone line to dodge the question.
- **Unverified numbers are illustrative examples** (Bill, 2026-10-05). Any number in the copy that
  is not in the brief's sourced figures stays as written and goes in the PR body's sourced-figures
  table as "Illustrative example — not a statistic". Never invent a source for it.

## Weekly content builds (`@claude` on an issue)

Learned from Weeks 03–04 (issues #12, #13, #17, #18). Each of these cost a failed run.

- **Stay in the repo root for the whole run.** Never `cd`, never create a working folder such as
  `.scratch/`. Week 04's first run built every page from inside `.scratch/`, after which `git`,
  `cd` and `rm` were refused and the work was lost.
- **Commit early.** Once the pages, `sitemap.xml`, `blog/index.html` and images exist, commit and
  push straight away with plain `git add <paths>`, `git commit -m`, `git push` — no `-C`, no `&&`
  chains. Run checks after the push, not before.
- **OG cards:** if the issue carries an "OG IMAGES" section, run its `make_og.py` from the repo
  root, commit only the JPEGs, and put the "Font face in use" line in the PR body. `make_og.py`
  and `.fonts/` are gitignored.
- **You cannot open the PR.** Post the full PR body in your final comment; the PR is opened from
  Claude Code or by Bill from the "Create PR" link, which is what starts the required checks.
- **Sourced-figures table:** keep the columns `# | Figure | Source | Link`. The `content-rules`
  check reads numbers from both Figure and Source, so statute sections cited on the page belong in
  Source. Any other number on a page needs its own row.
- **Schema blocks:** a post may carry its FAQPage JSON-LD (classified content, if it holds only
  Question/Answer text). Add no BlogPosting or other new JSON-LD, and copy the `InsuranceAgency`
  block from `index.html` byte-for-byte; an edited copy makes the PR code. Week 04 (#20) went to
  Bill's merge for exactly these two reasons.
- **Two weekly PRs open at once conflict** in `blog/index.html` and `sitemap.xml`. After the first
  merges, merge `main` into the second and keep both sets of entries, newest first.

## Working agreement

Draft, do not ship. Commits, pushes and PRs are fine without asking. **Merging to `main` is a
release.** Who may merge is set by GLOBAL_INSTRUCTIONS §8a: a content-only PR merges itself once
its required checks pass; every other PR needs Bill's explicit "ship it." Never merge by hand,
never use `--admin`. Never touch DNS, Cloudflare, Bluehost, JotForm or Google accounts from here.
One exception (Bill, 2026-12-31; GLOBAL core §8): the Thursday "Weekly SEO + hashtag + groups
review" task merges its own `seo-weekly-*` and `go-links-*` PRs once every check on the head is
green on GitHub and the PR is mergeable: metadata and wording only (titles, descriptions, H1,
intro) or new `/go/` redirect pages; squash, head SHA pinned, never `--admin`. Nothing else.

The §8a gate is `.github/workflows/content-automerge.yml` (classification and the auto-merge
switch), `content-gate.yml` (`playwright`, `compliance-grep`) and `content-rules.yml`, with the
logic in `.github/checks/`. `python .github/checks/classify.py --git main HEAD` shows how a branch
would be classified.
