/** Motion tokens in JS form — mirror of tokens.css (DESIGN_SYSTEM §6: drift, settle, steep). */
export const ease = {
  mist: [0.22, 1, 0.36, 1] as const, // entrances
  steep: [0.65, 0, 0.35, 1] as const, // state changes
};

export const duration = {
  hover: 0.15,
  menu: 0.25,
  sheet: 0.45,
  hero: 1.2,
} as const;

/** No visible overshoot: things settle, nothing bounces. */
export const spring = { type: "spring", stiffness: 260, damping: 30 } as const;

/** "Mist" entrance: a touch of blur + a small rise. Blur ≤ 8px per the performance rules. */
export const mistIn = {
  hidden: { opacity: 0, y: 12, filter: "blur(6px)" },
  visible: { opacity: 1, y: 0, filter: "blur(0px)" },
} as const;
