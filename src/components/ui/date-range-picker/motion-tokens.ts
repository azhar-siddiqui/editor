// Motion curves and springs the picker animates with (from beUI's shared tokens).

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

/** Press feedback on day and month/year buttons. */
export const SPRING_PRESS = { type: "spring", stiffness: 500, damping: 30, mass: 0.6 } as const;

/** Trigger content gliding as its label changes width. */
export const SPRING_LAYOUT = { type: "spring", stiffness: 360, damping: 32, mass: 0.6 } as const;
