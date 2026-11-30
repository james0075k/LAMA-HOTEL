"use client";

import { useState } from "react";

/** Tracks hover OR keyboard focus on a parent, to drive an animated icon inside it. */
export function useHoverActive() {
  const [active, setActive] = useState(false);
  const on = () => {
    setActive(true);
  };
  const off = () => {
    setActive(false);
  };
  return {
    active,
    bind: { onPointerEnter: on, onPointerLeave: off, onFocus: on, onBlur: off },
  };
}
