/**
 * After Effects-inspired easing & interpolation utilities.
 * Zero external dependencies — pure math for deterministic canvas rendering.
 */

/**
 * Clamp a number between 0 and 1.
 * @param {number} v
 * @returns {number}
 */
export function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Linear interpolation.
 * @param {number} a
 * @param {number} b
 * @param {number} t
 * @returns {number}
 */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Normalized progress between start and end timestamps.
 * @param {number} time
 * @param {number} start
 * @param {number} end
 * @returns {number}
 */
export function progressBetween(time, start, end) {
  if (end <= start) return time >= end ? 1 : 0;
  return clamp01((time - start) / (end - start));
}

/**
 * Exponential ease out — crisp After Effects deceleration.
 * @param {number} t
 * @returns {number}
 */
export function easeOutExpo(t) {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

/**
 * Smooth cubic ease in-out.
 * @param {number} t
 * @returns {number}
 */
export function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Quartic ease out.
 * @param {number} t
 * @returns {number}
 */
export function easeOutQuart(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 4);
}

/**
 * Subtle overshoot ease out.
 * @param {number} t
 * @returns {number}
 */
export function easeOutBack(t) {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/**
 * Analytical damped spring curve (0 -> 1 with crisp overshoot).
 * @param {number} t Normalized time [0..1]
 * @param {number} [damping=0.68] Lower = more bounce
 * @param {number} [stiffness=11] Higher = snappier settle
 * @returns {number}
 */
export function spring(t, damping = 0.68, stiffness = 11) {
  const x = clamp01(t);
  if (x === 0) return 0;
  if (x === 1) return 1;
  const decay = Math.exp(-damping * stiffness * x);
  const osc = Math.cos(stiffness * Math.sqrt(Math.max(0.01, 1 - damping * damping)) * x);
  return 1 - decay * osc;
}

/**
 * CSS-compatible cubic-bezier(x1, y1, x2, y2) solver using Newton-Raphson.
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @returns {(t: number) => number}
 */
export function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;

  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  const sampleX = (u) => ((ax * u + bx) * u + cx) * u;
  const sampleY = (u) => ((ay * u + by) * u + cy) * u;
  const sampleDerivX = (u) => (3 * ax * u + 2 * bx) * u + cx;

  return (t) => {
    const x = clamp01(t);
    if (x === 0 || x === 1) return x;
    let u = x;
    for (let i = 0; i < 6; i++) {
      const dx = sampleX(u) - x;
      const d = sampleDerivX(u);
      if (Math.abs(dx) < 1e-5) break;
      if (Math.abs(d) < 1e-5) break;
      u = clamp01(u - dx / d);
    }
    return sampleY(u);
  };
}

/** Smooth signature AE motion curve. */
export const aeSmooth = cubicBezier(0.16, 1, 0.3, 1);

/** Snappy podcast pop curve. */
export const aePop = cubicBezier(0.22, 1.25, 0.36, 1);

/**
 * Get an easing function by name.
 * @param {string} name
 * @returns {(t: number) => number}
 */
export function getEasing(name) {
  switch (name) {
    case 'spring':
      return spring;
    case 'easeOutExpo':
      return easeOutExpo;
    case 'easeOutQuart':
      return easeOutQuart;
    case 'easeOutBack':
      return easeOutBack;
    case 'easeInOutCubic':
      return easeInOutCubic;
    case 'aePop':
      return aePop;
    case 'aeSmooth':
    default:
      return aeSmooth;
  }
}
