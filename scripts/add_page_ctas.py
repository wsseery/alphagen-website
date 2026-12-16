#!/usr/bin/env python3
"""Add the under-H1 call/quote strip and in-content lead-magnet boxes (W1, 2026-12-09).

    python3 scripts/add_page_ctas.py          # patch the pages in place (idempotent)
    python3 scripts/add_page_ctas.py --check  # fail if a target page is missing either block

Why: on a 390x844 phone the local pages, risk pages and blog posts showed only the
H1 and text in the first screen; the quote form sits at the end, after the FAQ, and
the header Call button is inside the hamburger. The strip puts "Talk to Bill" (tel:)
and "Get a quote" (this page's own form or quote link, via #quote) directly under the
H1. The magnet boxes surface the ebook, the relocation guide and the cyber readiness
check in the body of the pages they fit, instead of only in the footer.

Both blocks are deliberately NOT counted as calls to action by
.github/checks/sitelib.py ctas(): no .btn class, no data-cta on the strip, and the
strip's quote link is an in-page #quote anchor, never a /…-quote/ path. A weekly
post copied from a patched post therefore still has exactly one CTA.

The same markup is emitted by scripts/build_risk_pages.py (CTA_STRIP, magnet_block),
which is the source for the 21 risk pages. Standard library only.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from build_risk_pages import CTA_STRIP, MAGNETS  # noqa: E402

LOCAL = [
    "restaurant-insurance-boca-raton",
    "law-firm-insurance-boca-raton",
    "contractor-insurance-fort-lauderdale",
    "multifamily-hoa-insurance-broward-county",
    "flood-insurance-boca-raton",
    # A5 (2026-12-09). Strip only: no magnet box, because the box's data-cta link
    # counts as a second CTA under .github/checks/sitelib.py ctas(), and a NEW page
    # must have exactly one (content-rules).
    "commercial-property-insurance-boca-raton",
    "restaurant-insurance-fort-lauderdale",
    # A5b (2026-12-09): same rule, strip only.
    "restaurant-insurance-west-palm-beach",
    "restaurant-insurance-delray-beach",
    "contractor-insurance-boca-raton",
    "commercial-property-insurance-fort-lauderdale",
    "commercial-property-insurance-west-palm-beach",
    "multifamily-hoa-insurance-palm-beach-county",
]
# Which magnet goes where (Bill's W1 brief: relocation -> relocation pages,
# cyber -> cyber pages/posts, ebook -> commercial pages). Risk pages get theirs
# from build_risk_pages.magnet_for(); these are the hand-built pages.
# /florida-relocation-insurance/ already carries the guide as an in-content button.
MAGNET_PAGES = {
    "restaurant-insurance-boca-raton": "ebook",
    "law-firm-insurance-boca-raton": "ebook",
    "contractor-insurance-fort-lauderdale": "ebook",
    "multifamily-hoa-insurance-broward-county": "ebook",
    "blog/cyber-insurance-small-business-florida-too-small-to-be-a-target": "cyber",
    "blog/small-business-cyber-claim-florida": "cyber",
    "blog/social-engineering-fraud-coverage-sublimit-florida": "cyber",
}
QUOTE_HREF = re.compile(r'href="(?:https?://(?:www\.)?alphageninsurance\.com)?'
                        r'/(?:[a-z0-9-]+-quote|general-inquiry)/[^"]*"')


def risk_slugs():
    import json
    data = json.loads((ROOT / "data" / "risk-pages.json").read_text(encoding="utf-8"))
    return [p["slug"] for p in data["pages"]]


def targets():
    blog = sorted(p.parent.relative_to(ROOT).as_posix()
                  for p in (ROOT / "blog").glob("*/index.html"))
    return LOCAL + risk_slugs() + blog


def split(text):
    i, j = text.index("<main"), text.index("</main>")
    return text[:i], text[i:j], text[j:]


def ensure_quote_anchor(main):
    """Give the page's own quote form (or, on a link-only post, its closing CTA
    paragraph) id="quote", so the strip and the sticky bar can point at it."""
    if 'id="quote"' in main:
        return main
    m = re.search(r'<form class="ag-form"(?![^>]*\bid=)', main)
    if m:
        return main[:m.start()] + '<form id="quote" class="ag-form"' + main[m.end():]
    body = re.sub(r"<form\b.*?</form>", lambda x: " " * len(x.group(0)), main, flags=re.S)
    hits = [h for h in re.finditer(r"<a\b[^>]*>", body)
            if QUOTE_HREF.search(h.group(0)) or "data-cta=" in h.group(0)]
    if not hits:
        raise SystemExit("no form or quote link to anchor")
    p = main.rfind("<p", 0, hits[-1].start())
    tag_end = main.index(">", p)
    if "id=" in main[p:tag_end]:
        raise SystemExit("closing CTA paragraph already has an id")
    return main[:p + 2] + ' id="quote"' + main[p + 2:]


def add_strip(main):
    if 'class="cta-strip"' in main:
        return main
    m = re.search(r"(\n[ \t]*)<h1\b[^>]*>.*?</h1>", main, re.S)
    if not m:
        raise SystemExit("no <h1> in <main>")
    indent = m.group(1)
    main = main[:m.end()] + indent + CTA_STRIP + main[m.end():]
    # The restaurant page had a lone "Get a quote ↓" text link; the strip replaces it.
    return re.sub(r'\n[ \t]*<p><a href="#quote">Get a quote &darr;</a></p>', "", main)


def add_magnet(main, kind):
    if 'class="magnet"' in main:
        return main
    block = MAGNETS[kind]
    for pat in (r'\n([ \t]*)<h2[^>]*\bid="faq"', r'\n([ \t]*)<h2[^>]*\bid="related"',
                r'\n([ \t]*)<h2>What to do with this</h2>'):
        m = re.search(pat, main)
        if m:
            ind = m.group(1)
            return main[:m.start()] + "\n" + ind + block.replace("\n", "\n" + ind) + "\n" + main[m.start():]
    # Otherwise above the heading that introduces the page's quote form or closing CTA.
    q = main.find('id="quote"')
    h = main.rfind("\n", 0, main.rfind("<h2", 0, q)) if q > 0 and main.rfind("<h2", 0, q) > 0 else -1
    if h < 0:
        raise SystemExit("no place for the magnet box")
    ind = re.match(r"\n([ \t]*)", main[h:]).group(1)
    return main[:h] + "\n" + ind + block.replace("\n", "\n" + ind) + "\n" + main[h:]


def main():
    import json
    from build_risk_pages import magnet_for
    check = "--check" in sys.argv
    data = json.loads((ROOT / "data" / "risk-pages.json").read_text(encoding="utf-8"))
    magnets = dict(MAGNET_PAGES)
    for p in data["pages"]:
        if magnet_for(p):
            magnets[p["slug"]] = magnet_for(p)
    strip_pages = set(targets())
    changed = []
    for rel in dict.fromkeys(targets() + list(magnets)):
        path = ROOT / rel / "index.html"
        text = path.read_text(encoding="utf-8")
        head, main, tail = split(text)
        try:
            new = main
            if rel in strip_pages:
                new = add_strip(ensure_quote_anchor(new))
            if rel in magnets:
                new = add_magnet(new, magnets[rel])
        except SystemExit as err:
            sys.exit(f"{rel}: {err}")
        if new != main:
            changed.append(rel)
            if not check:
                path.write_text(head + new + tail, encoding="utf-8", newline="\n")
    if check:
        if changed:
            sys.exit("Missing the strip or magnet box:\n  " + "\n  ".join(changed))
        print("OK: every target page has its strip and magnet box.")
    else:
        print(f"Patched {len(changed)} pages.")


if __name__ == "__main__":
    main()
