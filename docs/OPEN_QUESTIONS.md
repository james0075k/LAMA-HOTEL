# Open questions — fill these in (Claude: ask about any blank before it blocks you)

## Business facts
- [ ] Exact hotel name for legal/footer + registration/PAN number:
- [ ] Exact address in Ilam (ward, municipality) + Google Maps pin:
- [ ] Phone / WhatsApp / Viber / email for reservations:
- [ ] Number of rooms, and room types (name, bed, size m², view, max guests, count of each):
- [ ] Rack rates per room type in NPR (and seasonal changes — first flush Mar–Apr, Dashain/Tihar, winter):
- [ ] Check-in / check-out times, child policy, pet policy, cancellation policy, VAT 13% + service charge 10%?
- [ ] Tea tasting / masterclass: duration, price, max group size, daily slots, language:
- [ ] Cheese tasting / factory visit: partner name, price, days available:
- [ ] Which activities are hotel-run vs arranged with partners (waterfall, Buddha park, cycling, tea garden)?
- [ ] Private dining & events: capacities (seated / standing), venues, minimum spend:
- [ ] Dining hours (breakfast, lunch, dinner, open BBQ nights):
- [ ] Real photos/video available? (drone footage of tea gardens is gold) — if not: placeholders + shot list.

## Technical
- [ ] Domain (e.g. yolmohotel.com / yolmohotel.com.np) — registered on Hostinger?
- [ ] Hostinger VPS plan (KVM 2 or higher needed — it runs production + staging full stack). Already bought? VPS IP:
- [ ] Vercel for client preview: Pro seat, or use staging.yolmohotel.com as the client link instead (Hobby plan is non-commercial)?
- [ ] Off-site backup storage: Backblaze B2 or Cloudflare R2 account?
- [ ] Payment accounts: Khalti merchant? eSewa merchant? International cards: Stripe (needs non-Nepal entity) or a Nepali bank gateway (Fonepay / NIC Asia / Nabil)?
  - Decided 2026-12-01: guests pay the **full amount** online at booking. Khalti + eSewa built; **card gateway still open** (Stripe needs a non-Nepal entity; Nepali bank gateway otherwise) — cards run against a mock gateway until chosen. Still needed: Khalti + eSewa merchant (live) keys.
- [ ] Admin roles needed: owner, manager, front desk — anyone else?
- [ ] Languages: EN + NE at launch; HI / ZH later?
- [ ] Analytics: GA4 + Microsoft Clarity OK?
