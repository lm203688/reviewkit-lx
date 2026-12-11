# ReviewKit — Microsoft Store Metadata (EN)

> All user-visible store copy is English. Product name: **ReviewKit**. Publisher: **LxStudio**.

## Identity

| Field | Value |
|---|---|
| Product name | ReviewKit — Local review digest & reply drafts |
| Publisher | LxStudio |
| Category | Productivity |
| Age rating | Everyone (E) — no adult content, no data collection beyond local processing |
| Primary language | English (United States) |
| Price tier | Free with optional one-time Pro upgrade ($19 one-time) via Paddle (out-of-band) |

## PWABuilder inputs

| Field | Value |
|---|---|
| App URL | https://lm203688.github.io/reviewkit-lx/ |
| Web manifest URL | https://lm203688.github.io/reviewkit-lx/manifest.webmanifest |
| Package name | com.lxstudio.reviewkit |
| Publisher display name | LxStudio |
| Support URL | https://lm203688.github.io/reviewkit-lx/ |

## Short description (34 chars, limit 100)

> Local review digest & reply drafts

## Long description

Import reviews from a CSV file or pasted text (no API, zero compliance) and generate a trend summary plus per-review reply drafts in your chosen tone with your own Gemini key. Export CSV/Markdown. No servers, no accounts, no telemetry.

**Everything is stored on your device.** No servers, no accounts, no telemetry. AI features use your own key (Google Gemini); requests go directly from your app to that provider — we are not in the middle.

**Free** — no account, no sign-up:
- Manual review entries (up to 10/month) + AI summaries/replies (up to 20/month)
- up to 20 AI generations per month

**Pro (one-time, via Paddle)**: Everything in Free, no monthly limits ($19 once).

**FAQ**

- **Does it connect to review platforms?** No. v1 imports your review export file (CSV) or pasted text. There is no API and no OAuth — your reviews stay local by default.
- **Where are my reviews stored?** On your device in IndexedDB. Nothing is uploaded to us; AI sends only the current review set from your browser to your provider.
- **Does it use AI?** Yes — summaries and reply drafts with your own Gemini key. Requests go directly from your browser to Google; we are not in the middle.
- **What does Pro cost?** $19 one-time, no subscription.

## Keywords (8)

reviews, reputation, smb, google, yelp, shopify, reply, summary

## Screenshots (1920×1080, English captions — CAPTURE ON A REAL DEVICE BEFORE SUBMITTING)

| File | Caption |
|---|---|
| `screenshots/01-shot1.png` | Import reviews from CSV file or pasted text — no API, zero compliance |
| `screenshots/02-shot2.png` | AI trend summary: sentiment, topic distribution, highlights, weaknesses |
| `screenshots/03-shot3.png` | Per-review reply drafts in 3 tones (Professional, Friendly, Apologetic) |
| `screenshots/04-shot4.png` | Manual edit + save draft to each review |
| `screenshots/05-shot5.png` | Local IndexedDB storage — your reviews stay local by default |

## Icons

- 44×44 (store), 50×50, 120×120, 192×192, 512×512 (repo `icons/`, all generated at assembly).
- Design: product icon glyph, no text.

## Legal / privacy URLs (live)

- Privacy policy: https://lm203688.github.io/reviewkit-lx/pages/privacy.html
- Terms of service: https://lm203688.github.io/reviewkit-lx/pages/terms.html
- Refund policy: https://lm203688.github.io/reviewkit-lx/pages/refund.html

## Release notes

v1.0.0 initial release.

## Open item — out-of-band Paddle (O3)

The Pro upgrade is purchased through **Paddle** (out-of-band checkout), not Microsoft IAP. This path is validated live on PicPress Pro and TextLoom (both MSIX + out-of-band Paddle). If certification flags in-app payments, submit the free-tier store build and keep the PWA (with Paddle Pro) as the full version.
