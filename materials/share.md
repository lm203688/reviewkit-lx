# ReviewKit — Social share & comparison

## Share line
ReviewKit: local review digest & reply drafts, $19 once, local-first.

## ReviewKit vs review SaaS

| | ReviewKit | Review SaaS |
|---|---|---|
| Price | $19 once | $29–99/month (typical subscription) |
| Import | CSV/paste import, local | Platform API aggregation |
| Replies | Export + paste replies yourself | Auto-reply hosted in their cloud |

## Facts
- Storage: Local by default (IndexedDB)
- AI: Bring-your-own-key Gemini — we are not in the middle
- Import: CSV file or pasted text (no platform API)
- Price: $19 one-time (Pro); Free tier with soft monthly limits
- Privacy: No servers, no accounts, no telemetry

## FAQ
- **Does it connect to review platforms?** No. v1 imports your review export file (CSV) or pasted text. There is no API and no OAuth — your reviews stay local by default.
- **Where are my reviews stored?** On your device in IndexedDB. Nothing is uploaded to us; AI sends only the current review set from your browser to your provider.
- **Does it use AI?** Yes — summaries and reply drafts with your own Gemini key. Requests go directly from your browser to Google; we are not in the middle.
- **What does Pro cost?** $19 one-time, no subscription.
