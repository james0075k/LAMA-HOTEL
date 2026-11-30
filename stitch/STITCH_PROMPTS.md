# Google Stitch prompts (stitch.withgoogle.com)

How to use:
1. Paste the **Base style** block first in every new Stitch project, then one screen prompt.
2. Generate **mobile first**, then ask Stitch for the desktop variant of the same screen.
3. Iterate in Stitch (2–4 rounds), then export: screenshot PNG + HTML/CSS (or Figma) into `stitch/exports/<screen-name>/`.
4. Name files: `home-mobile.png`, `home-desktop.png`, `home.html`. Claude Code reads these in Phase 2 & 4.

---
## Base style (paste first)
```
Luxury boutique hotel in Ilam, Nepal's tea country. Mood: misty morning over emerald tea terraces, golden first-flush tea, calm and premium.
Palette: deep tea green #1E3A2C, terrace green #3F6B4E, mist white background #EEF2EF, first-flush gold accent #C8A15A used sparingly
for buttons and prices, rhododendron red #A8323E only for rare alerts, ink text #16211B, slate #58666B.
Type: display serif "Gloock" for headlines, "Figtree" for body and UI. Sentence case, no all-caps labels.
Glassmorphism ONLY on top of photography: frosted panels with 18px blur, thin white border at 28% opacity, 28px radius.
Large full-bleed photography of tea gardens, mountains, fog, tea cups, rooms with wood and stone. Generous whitespace.
Icons: thin-line Lucide style, 1.5px stroke. Motion intent (annotate, Stitch won't animate): fog drifts across the hero, cards settle softly, nothing bounces.
Cards on plain backgrounds have no shadow, just a thin green hairline border, 14px radius. Accessible contrast. Mobile first, 44px tap targets.
```

## 1. Home
```
Home page. Full-screen hero: video still of tea terraces with drifting fog, headline "Wake up above the tea gardens of Ilam",
short line beneath, frosted glass booking bar on the hero with check-in, check-out, guests, and gold "Check rates" button.
Transparent header with logo "Yolmo" wordmark, menu: Rooms, Tea lounge, Dining, Experiences, Events, and a "Book" button.
Next: "Yolmo collections" horizontal swipe slider with three tall image cards: "Rooms & suites", "Tea lounge & tasting experience",
"Private dining & events" each with a frosted caption and arrow controls + progress line.
Next: "The magic of Ilam" split section: big photo + text about tea culture, waterfall and forest walks, cycling to the Buddha park,
tea and cheese factories. Next: "Things to do in Ilam" grid of 8 experiences. Then dining teaser (breakfast, lunch & dinner, open BBQ),
guest reviews, FAQ accordion "What makes Yolmo Hotel unique?" / "What are the best experiences at Yolmo Hotel?", newsletter, deep green footer.
Mobile: sticky frosted bottom bar "Check rates".
```

## 2. Rooms list
```
Rooms page. Short intro, filter chips (view, guests), room cards with large photo carousel, room name, size m², bed, view,
max guests, 3 amenity icons, "from NPR 12,500 / night" in gold, "View room" and "Book" buttons. Comparison table below.
```

## 3. Room detail
```
Room detail page: immersive gallery (hero + thumbnails, lightbox), room name, key facts row, description, amenities grid,
rate plans list (Room only / With breakfast / Flexible cancellation) each with price and select button, sticky booking card on
desktop (dates, guests, total incl. taxes), similar rooms slider, FAQs about the room.
```

## 4. Tea lounge & tasting
```
Tea lounge page: hero photo of tea cups in a warm lounge, story of House of Ilam tea lounge, "Tea tasting masterclass" card with
duration, group size, price, and a slot picker (date + time chips), what you'll taste (first flush, second flush, white, oolong) as
visual tiles, host profile, gallery, FAQs.
```

## 5. Experiences / Things to do in Ilam
```
Experiences page: map of Ilam with pins, filter tabs (Tea, Cheese, Nature, Culture), cards: tea tasting, tea lounge masterclass,
cheese tasting, tea factory visit, cheese factory visit, waterfall walk, tea garden visit, Buddha park cycling. Each with duration,
distance from hotel, price or "complimentary", book button.
```

## 6. Dining & private dining/events
```
Dining page: breakfast, lunch & dinner, open BBQ nights sections with photos, hours, sample menu highlights, reserve a table form.
Private dining & events page: venues with capacity, event types (wedding, corporate retreat, birthday, private dinner in the tea garden),
enquiry form with date, guests, type, message.
```

## 7. Booking flow (4 mobile screens)
```
Booking flow screens: (1) results with available rooms and rate plans, (2) add-ons (tea masterclass, airport pickup from Bhadrapur,
BBQ night), (3) guest details form, (4) payment choice: Khalti, eSewa, Card — with order summary, 15-minute hold countdown,
(5) confirmation with booking reference, add to calendar, WhatsApp share. Clean, calm, no glass except the summary over a photo header.
```

## 8. Admin dashboard
```
Hotel admin dashboard, light mist background, deep green sidebar: Dashboard, Bookings, Calendar, Rooms, Rates, Experiences,
Dining, Events, Guests, Reviews, Content, Media, Offers, Settings, Users. Dashboard: stat cards (occupancy today, arrivals,
departures, revenue this month), arrivals table, room calendar grid (rooms × next 14 days with colour states), pending enquiries list.
Simple, tablet-friendly, no glass in tables.
```

## 9. FAQ, Magic of Ilam, Contact/Getting here
```
FAQ page with category tabs and accordions. Magic of Ilam long-form story page with big photos, season calendar table
(best months for tea, views, rhododendrons), and distance table. Contact page with map, WhatsApp, Viber, phone, email,
"Getting here" from Kathmandu (fly to Bhadrapur + 3–4 h drive) and from Siliguri/Darjeeling.
```
