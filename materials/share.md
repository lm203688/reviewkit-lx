# ReviewKit — Social share & comparison

## Share line
ReviewKit: review digest and reply drafts, $19 once, zero upload.

## ReviewKit vs review SaaS

| | ReviewKit | Review SaaS |
|---|---|---|
| Price | $19 once | $30–100+/month (typical subscription) |
| Import | File/paste import, local | Live platform API + OAuth |
| Access | No account needed | Per-user cloud account required |

## Facts
- Storage: 100% on-device (IndexedDB), zero upload
- AI: Bring-your-own-key Gemini — we are not in the middle
- Import: CSV file or pasted text; no platform API
- Price: $19 one-time (Pro); Free tier with soft monthly limits
- Privacy: No servers, no accounts, no telemetry

## FAQ
- **Does it connect to review platforms?** No. v1 imports from a CSV file or pasted text. We do not connect to Google/Yelp/Shopify APIs or OAuth.
- **Where are my reviews stored?** On your device in IndexedDB. Nothing is uploaded and your reviews never leave your device.
- **Does it use AI?** Yes — summaries and reply drafts with your own Gemini key. Requests go directly from your browser to Google; we are not in the middle.
- **What does Pro cost?** $19 one-time, no subscription.
