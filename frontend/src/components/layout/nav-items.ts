/** Primary navigation. Labels come from messages `nav.<key>`. */
export const primaryNav = [
  { key: "rooms", href: "/rooms" },
  { key: "teaLounge", href: "/tea-lounge" },
  { key: "dining", href: "/dining" },
  { key: "experiences", href: "/experiences" },
  { key: "magicOfIlam", href: "/magic-of-ilam" },
] as const;

/** Extra links shown in the mobile menu and footer. */
export const secondaryNav = [
  { key: "privateDiningEvents", href: "/private-dining-events" },
  { key: "offers", href: "/offers" },
  { key: "journal", href: "/journal" },
  { key: "about", href: "/about" },
  { key: "faq", href: "/faq" },
  { key: "contact", href: "/contact" },
] as const;

/**
 * Routes whose first section is a full-bleed photo/video: the header starts transparent over it.
 * Only list a route once its hero exists — white header text on a plain page fails contrast (axe caught this).
 */
export const overlayRoutes = new Set<string>([
  "/",
  "/tea-lounge",
  "/dining",
  "/private-dining-events",
  "/magic-of-ilam",
  "/styleguide",
]);

export type NavKey = (typeof primaryNav)[number]["key"] | (typeof secondaryNav)[number]["key"];
