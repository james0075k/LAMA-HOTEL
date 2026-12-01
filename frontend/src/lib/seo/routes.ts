/** Static public pages that may be indexed (dynamic rooms/experiences/posts come from /v1/sitemap). */
export const INDEXABLE_PAGES: { path: string; priority: number; contentPage?: string }[] = [
  { path: "/", priority: 1, contentPage: "home" },
  { path: "/rooms", priority: 0.9 },
  { path: "/experiences", priority: 0.9 },
  { path: "/tea-lounge", priority: 0.8, contentPage: "tea-lounge" },
  { path: "/dining", priority: 0.8, contentPage: "dining" },
  { path: "/private-dining-events", priority: 0.7, contentPage: "private-dining-events" },
  { path: "/magic-of-ilam", priority: 0.8, contentPage: "magic-of-ilam" },
  { path: "/getting-here", priority: 0.8, contentPage: "getting-here" },
  { path: "/faq", priority: 0.7 },
  { path: "/about", priority: 0.6, contentPage: "about" },
  { path: "/contact", priority: 0.6 },
  { path: "/journal", priority: 0.7 },
  { path: "/legal/privacy", priority: 0.2, contentPage: "legal-privacy" },
  { path: "/legal/terms", priority: 0.2, contentPage: "legal-terms" },
  { path: "/legal/cancellation", priority: 0.3, contentPage: "legal-cancellation" },
];

/** Never crawled: staff area, booking flow, personal pages, API, internal pages. */
export const PRIVATE_PATHS = [
  "/admin",
  "/book",
  "/my-booking",
  "/newsletter",
  "/styleguide",
  "/api/",
  "/v1/",
  "/ne/book",
  "/ne/my-booking",
  "/ne/newsletter",
  "/ne/styleguide",
];

/** AI assistants allowed to read the site (GEO — owner decision, default allow). */
export const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "Google-Extended",
  "PerplexityBot",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "Applebot-Extended",
];
