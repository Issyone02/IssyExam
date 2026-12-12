// True only for people with a mouse/trackpad who have not asked for reduced motion.
// Touch phones and "reduce motion" users get a calm page without the pointer effects.
export function canAnimate() {
  if (typeof window === "undefined") return false;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  return !reduce && finePointer;
}
