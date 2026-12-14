// Panel-switching thresholds (spec §6.3). All tunable by feel.

/** Peak pointer speed (px/ms) that counts as a fling. */
export const FLING_PX_PER_MS = 1.2
/** Speed (px/ms) at or under which the pointer counts as stopped. */
export const STOP_PX_PER_MS = 0.15
/** How long the pointer must be (nearly) still to count as stopped. */
export const STOP_WINDOW_MS = 120
/** How long a drift must stay in a strip before it opens. */
export const DWELL_MS = 1000
/** Accumulated |deltaX| at which a trackpad push breaks through. */
export const WHEEL_BREAK = 220

/** A fling's peak must fall within this many ms before now. */
export const FLING_LOOKBACK_MS = 200
/** Pointer samples kept (ring buffer span). */
export const SAMPLE_WINDOW_MS = 250
/** A wheel gap this long ends a push and resets its accumulator. */
export const WHEEL_IDLE_MS = 150
/** How long a splash is reported to the WebGL layer. */
export const SPLASH_MS = 500

/** Phone: horizontal travel (px) a touch swipe needs to change panel. */
export const SWIPE_MIN_PX = 60
