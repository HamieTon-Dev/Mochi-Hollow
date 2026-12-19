// Simulation clock. Game time never moves backwards: if the device clock is
// rewound, the game simply waits until wall time catches up (no double income).
// A trusted time source can replace `wallSeconds` later (server or Play Integrity).
export type TimeSource = () => number;
export const wallSeconds: TimeSource = () => Date.now() / 1000;

export type ClockState = { simNow: number; lastWall: number; rewindsDetected: number };

export function newClock(now: number): ClockState { return { simNow: now, lastWall: now, rewindsDetected: 0 }; }

/** Returns how far the sim may advance given the current wall time. */
export function observe(c: ClockState, wall: number): { target: number; rewound: boolean } {
  const rewound = wall < c.lastWall - 2;
  if (rewound) c.rewindsDetected++;
  c.lastWall = wall;
  return { target: Math.max(c.simNow, wall), rewound };
}
