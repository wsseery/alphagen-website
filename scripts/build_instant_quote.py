#!/usr/bin/env python3
"""Write the instant-quote pages (2026-12-24).

    python3 scripts/build_instant_quote.py

One hub, one page per coverage and Bill's desk. The header and footer are copied
from /general-liability-insurance-quote/, so re-run this after changing either.
Questions live in assets/js/instant-quote.js, prices in the Worker
alphagen-instant-api (01_AlphaGen/quote-api/instant/ on Drive), never here.

Only the hub is indexed. The coverage pages are noindex so they do not compete
with the quote pages that already rank. Standard library only.
"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://alphageninsurance.com"
VERSION = "20261224"
BASE = (ROOT / "general-liability-insurance-quote/index.html").read_text(encoding="utf-8")
HEADER = re.search(r"<body>\n(.*?)<main id=\"main\">", BASE, re.S).group(1)
FOOTER = re.search(r"</main>\n(.*)$", BASE, re.S).group(1)
GTAG = re.search(r"<!-- Google tag.*?</script>\n<script>.*?</script>", BASE, re.S).group(0)
SITE_CSS = re.search(r'<link rel="stylesheet" href="/assets/css/site\.css[^>]*>', BASE).group(0)
SITE_JS = re.search(r'<script defer src="/assets/js/site\.js[^>]*></script>', BASE).group(0)

# slug: (title, h1, lead, the regular form to use when scripts are off)
PAGES = {
    "": ("Instant Insurance Quote Florida | AlphaGen", "See your price online",
         "Answer a few questions. Some prices appear straight away. For the rest, Bill gets the price and posts it on your page.", "/general-inquiry/"),
    "homeowners": ("Instant Florida Homeowners Quote | AlphaGen", "Homeowners insurance price",
                   "Get an estimate now, then a firm price from the insurers on the same page.", "/florida-homeowners-quote/"),
    "flood": ("Instant Florida Flood Quote | AlphaGen", "Flood insurance price",
              "Flood is a separate policy from homeowners insurance. Tell us about the property to see what it may cost.", "/personal-lines-insurance-quote/"),
    "landlord": ("Instant Commercial Landlord Quote | AlphaGen", "Commercial landlord insurance price",
                 "For owners of retail, office and warehouse buildings in Florida.", "/commercial-insurance-quote/"),
    "general-liability": ("Instant General Liability Quote | AlphaGen", "General liability insurance price",
                          "For Florida contractors, shops and service businesses. Tell us who needs your certificate and we will match the wording.", "/general-liability-insurance-quote/"),
    "business-owners": ("Instant Business Owner's Policy Quote | AlphaGen", "Business owner's policy price",
                        "Liability and property cover in one policy, for smaller Florida businesses.", "/commercial-insurance-quote/"),
    "workers-comp": ("Instant Workers' Compensation Quote | AlphaGen", "Workers' compensation price",
                     "The price depends mostly on payroll and the work people do.", "/workers-compensation-insurance-quote/"),
    "cyber": ("Instant Cyber Insurance Quote | AlphaGen", "Cyber insurance price",
              "Cover for data breaches, ransomware and payment fraud.", "/cyber-insurance-quote/"),
    "umbrella": ("Instant Personal Umbrella Quote | AlphaGen", "Personal umbrella price",
                 "Extra liability cover that sits over your home and car insurance.", "/personal-lines-insurance-quote/"),
}

HOW = """
<section class="band-surface">
  <div class="container narrow article">
    <h2>How it works</h2>
    <p>Home, flood and commercial landlord requests can show an estimate straight away. It comes from prices AlphaGen has already received for similar properties in South Florida. If yours is too different from those, we say so and Bill prices it himself.</p>
    <p>A firm price comes from the insurer. Bill posts it on your page, where you can ask questions and ask to start coverage.</p>
    <h2>Certificates of insurance</h2>
    <p>Tell us who needs the certificate and what their contract asks for when you ask to start. A certificate can be issued once the insurer has put the policy in force and taken payment, and not before.</p>
  </div>
</section>
"""


def head(title, desc, path, robots, extra=""):
    t, d = html.escape(title), html.escape(desc)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
{extra}<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{t}</title>
<meta name="description" content="{d}">
<link rel="canonical" href="{SITE}{path}">
<meta name="robots" content="{robots}">
<meta property="og:site_name" content="AlphaGen Insurance Agency">
<meta property="og:type" content="website">
<meta property="og:title" content="{t}">
<meta property="og:description" content="{d}">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:image" content="{SITE}/assets/img/alphagen-og.png">
<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="/assets/img/favicon.png">
<link rel="preload" href="/assets/fonts/inter-latin-f11d729b.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/libre-baskerville-latin-b1bcbff3.woff2" as="font" type="font/woff2" crossorigin>
{SITE_CSS}
<link rel="stylesheet" href="/assets/css/instant-quote.css?v={VERSION}">
"""


def crumbs(name, path):
    items = [("Home", "/"), ("Instant quote", "/instant-quote/")] + ([(name, path)] if path != "/instant-quote/" else [])
    return '<script type="application/ld+json">\n' + json.dumps({
        "@context": "https://schema.org", "@type": "BreadcrumbList",
        "itemListElement": [{"@type": "ListItem", "position": i, "name": n, "item": SITE + p} for i, (n, p) in enumerate(items, 1)],
    }, indent=2) + "\n</script>\n"


def page(slug, title, h1, lead, form):
    path = f"/instant-quote/{slug}/" if slug else "/instant-quote/"
    return (head(title, lead, path, "index,follow" if not slug else "noindex,follow", GTAG + "\n")
            + f'{SITE_JS}\n<script defer src="/assets/js/instant-quote.js?v={VERSION}"></script>\n' + crumbs(h1, path) + "</head>\n<body>\n" + HEADER
            + f"""<main id="main">
<section class="band-navy page-hero">
  <div class="container center">
    <h1>{html.escape(h1, quote=False)}</h1>
    <p class="lead">{html.escape(lead, quote=False)}</p>
  </div>
</section>

<section>
  <div class="container">
    <div id="iq" data-line="{slug}">
      <p>If the questions do not appear, <a href="{form}">use our regular quote form</a> or call <a href="tel:5612200402">(561) 220-0402</a>.</p>
    </div>
  </div>
</section>
{HOW}</main>
""" + FOOTER)


def desk():
    # No analytics and no referrer: the address holds a private key after the #.
    return (head("Quote desk | AlphaGen", "AlphaGen staff page.", "/instant-quote/desk/", "noindex,nofollow", '<meta name="referrer" content="no-referrer">\n')
            + f'<script defer src="/assets/js/instant-desk.js?v={VERSION}"></script>\n</head>\n<body>\n'
            + '<main id="main">\n<section>\n  <div class="container">\n    <div id="desk"><p>Opening the desk.</p></div>\n  </div>\n</section>\n</main>\n</body>\n</html>\n')


def main():
    for slug, spec in PAGES.items():
        out = ROOT / "instant-quote" / slug / "index.html"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(page(slug, *spec), encoding="utf-8", newline="\n")
    out = ROOT / "instant-quote/desk/index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(desk(), encoding="utf-8", newline="\n")
    print(f"wrote {len(PAGES) + 1} pages")


if __name__ == "__main__":
    main()
