# Email Tools Hub

Free online email tools that run entirely in your browser — no sign-up, no uploads.

**Live site:** https://huain12.github.io/email-tools/

## Tools

1. [Email Extractor](https://huain12.github.io/email-tools/email-extractor/) — extract addresses from text or TXT/CSV files, dedupe, sort, download.
2. [Email Format Validator](https://huain12.github.io/email-tools/email-validator/) — check address format with reasons (format only, not mailbox existence).
3. [Email Signature Generator](https://huain12.github.io/email-tools/email-signature-generator/) — 10 templates, live preview, rich-text and HTML copy.
4. [Email Template Builder](https://huain12.github.io/email-tools/email-template-builder/) — table-based HTML email templates with desktop/mobile preview.
5. [Email Subject Line Generator](https://huain12.github.io/email-tools/email-subject-generator/) — template-based subject ideas by tone (no AI).
6. [Email Obfuscator](https://huain12.github.io/email-tools/email-obfuscator/) — HTML entity encoding to reduce scraping.
7. [Email Header Analyzer](https://huain12.github.io/email-tools/email-header-analyzer/) — parse headers and reported SPF/DKIM/DMARC results.
8. [Gmail Dot Generator](https://huain12.github.io/email-tools/gmail-dot-generator/) — all dot variations of a personal Gmail address.
9. [EML to Text Converter](https://huain12.github.io/email-tools/eml-to-text/) — open .eml files as plain text, locally.

## Privacy

All processing is local JavaScript. Tool input is never uploaded to a server.
The site uses Google Analytics (G-EQZFM4MF0B) for aggregate traffic and
Adsterra advertisements, kept separate from tool controls.

## Deployment (GitHub Pages)

1. Create a public repository named `email-tools`.
2. Add `.github/workflows/extract.yml` (extracts an uploaded zip to the repo root).
3. Upload `email-tools.zip` to the repo root; the workflow extracts it and deletes the zip.
4. Enable GitHub Pages: Settings → Pages → Deploy from branch `main`, folder `/ (root)`.
5. Site goes live at https://huain12.github.io/email-tools/

## Google Search Console / Bing

1. GSC: add URL-prefix property `https://huain12.github.io/email-tools/`,
   verify with the HTML file method (place the given `googleXXXX.html` in repo root), then submit `sitemap.xml`.
2. Bing Webmaster Tools: import the verified GSC property, then submit the same sitemap.
3. Indexing is not instant; check coverage after a few days. Do not claim indexed until GSC/Bing shows it.

## Monetization

Adsterra only (existing publisher codes in `assets/ads-config.js`): 10 iframe-isolated
banner slots per page + Popunder + Social Bar. No Monetag.
