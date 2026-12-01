// Loaded asynchronously by LazyMotion (site + admin providers) so the animation engine is not in the first-load JS.
// `m.*` components render their initial state immediately and start animating once this arrives.
import { domAnimation } from "motion/react";

export default domAnimation;
