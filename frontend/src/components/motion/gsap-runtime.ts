"use client";

// Loaded ONLY via dynamic import from GsapSection → GSAP never lands in a route's initial bundle.
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };
