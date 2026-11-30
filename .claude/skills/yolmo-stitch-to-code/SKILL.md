---
name: yolmo-stitch-to-code
description: Use when converting Google Stitch exports (PNG screenshots, HTML/CSS, Figma) in stitch/exports/ into Yolmo Hotel Next.js components and pages, or when the user pastes a Stitch screenshot into Claude Code.
---
# Stitch → code
Stitch output is a **visual reference, not production code**. Never paste Stitch HTML/CSS into the app.

1. Open the PNG(s) and HTML for the screen. List the sections top→bottom, and the components each uses.
2. Map each element to an existing component from DESIGN_SYSTEM §7. Only create a new component if no existing one fits;
   add it to /styleguide.
3. Map Stitch colours/spacing to the nearest token. If Stitch invented a colour, replace it with a token (note it in the PR).
4. Rebuild with semantic HTML (header/nav/main/section/article/footer, one h1, ordered headings), our components, real data from the API.
5. Replace Stitch placeholder copy with brand copy (yolmo-content-voice). Replace stock images with Cloudinary media IDs or marked placeholders.
6. Build mobile layout first exactly as the mobile export, then desktop from the desktop export.
7. Compare side by side (Playwright screenshot at the same width vs export). Fix spacing/type drift > 4px.
8. If Stitch layout conflicts with accessibility or performance, accessibility/performance win — note the change.
