import type { Variants } from 'framer-motion'

/** Softer page enter when motion is allowed */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
  },
}

export const staggerContainer: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.06, delayChildren: 0.04 },
  },
}

/** Instant variants for prefers-reduced-motion */
export const fadeUpReduced: Variants = {
  hidden: { opacity: 1, y: 0 },
  show: { opacity: 1, y: 0, transition: { duration: 0 } },
}

export const staggerReduced: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0, delayChildren: 0 } },
}

export function motionVariants(reduced: boolean) {
  return {
    fadeUp: reduced ? fadeUpReduced : fadeUp,
    stagger: reduced ? staggerReduced : staggerContainer,
  }
}
