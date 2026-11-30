---
name: yolmo-content-voice
description: Use whenever writing user-facing words for Yolmo Hotel — headlines, page copy, buttons, form labels, errors, emails, FAQ answers, journal posts, alt text, admin UI text, or Nepali message keys.
---
# Voice & copy
Voice: a warm, knowledgeable host from Ilam. Calm, specific, quietly proud. Not salesy, not flowery.

## Rules
- Sentence case. Short sentences. Active voice. Plain verbs.
- Specific beats grand: "Your window looks over the Kanyam slopes" > "Breathtaking views await".
- Banned: "nestled", "hidden gem", "paradise", "unforgettable experience", "world-class", "elevate", "embark".
- Correct terms: tea **tasting**, cheese **tasting**, FAQ, first flush / second flush, Ilam bazaar, Kanyam, Bhadrapur airport.
- CTAs say what happens: "Check rates", "Reserve this room", "Book the masterclass", "Send enquiry". Same verb through the flow
  ("Send enquiry" → toast "Enquiry sent").
- Errors explain what happened and how to fix: "These dates are full for the Garden Room. Try 15–17 March or another room."
  Never "Something went wrong" without next step; always offer WhatsApp as a fallback.
- Empty states invite action. Admin text names things by staff language ("Arrivals today", not "Bookings where checkIn = today").
- Prices always with currency and what's included: "NPR 12,500 per night, breakfast included, taxes extra".
- Every string goes in `messages/en.json` and `messages/ne.json` (namespaced by page). No hard-coded strings in components.
- Nepali: natural, not literal; mark machine drafts with `"_review": true` in the JSON so a native speaker checks them.
- Never copy text from Four Seasons or other hotels. Never invent awards, ratings, or facts — use OPEN_QUESTIONS answers or a `[[TODO: fact]]` marker.

## Signature lines (starting points, refine with owner)
- Hero: "Wake up above the tea gardens of Ilam."
- Tea lounge: "Taste the hills, one flush at a time."
- Magic of Ilam: "Mist in the morning, tea by noon, Kanchenjunga if you're lucky."
