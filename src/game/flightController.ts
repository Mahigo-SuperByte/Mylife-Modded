export const FLIGHT_DOUBLE_TAP_WINDOW_MS = 450;
export const FLIGHT_BASE_SPEED = 7.8;
export const FLIGHT_SPRINT_SPEED = 15.5;
export const FLIGHT_VERTICAL_SPEED = 7.2;
export const FLIGHT_VERTICAL_SPRINT_SPEED = 12.0;
export const FLIGHT_PLAZA_MAX_Y = 55;
export const FLIGHT_INTERIOR_MAX_Y = 4.35;

export interface FlightRuntimeState {
  isFlying: boolean;
  lastSpaceTapMs: number;
  verticalVelocity: number;
}

export function createInitialFlightState(): FlightRuntimeState {
  return {
    isFlying: false,
    lastSpaceTapMs: 0,
    verticalVelocity: 0,
  };
}

export interface FlightToggleContext {
  enabled: boolean;
  isRiding: boolean;
  isPlaying: boolean;
}

/**
 * Minecraft-style double-space toggle detector.
 * Returns whether flying mode toggled on this Space press, updating lastSpaceTapMs.
 */
export function handleSpaceTapForFlight(
  state: FlightRuntimeState,
  nowMs: number,
  ctx: FlightToggleContext,
): { toggled: boolean; nextState: FlightRuntimeState } {
  if (!ctx.enabled || !ctx.isPlaying || ctx.isRiding) {
    return {
      toggled: false,
      nextState: {
        ...state,
        isFlying: false,
        verticalVelocity: 0,
        lastSpaceTapMs: nowMs,
      },
    };
  }

  const delta = nowMs - state.lastSpaceTapMs;
  const isDoubleTap = state.lastSpaceTapMs > 0 && delta >= 20 && delta <= FLIGHT_DOUBLE_TAP_WINDOW_MS;

  if (isDoubleTap) {
    return {
      toggled: true,
      nextState: {
        isFlying: !state.isFlying,
        lastSpaceTapMs: 0, // Consume double-tap so a 3rd tap doesn't instantly flip back
        verticalVelocity: !state.isFlying ? 3.2 : 0,
      },
    };
  }

  return {
    toggled: false,
    nextState: {
      ...state,
      lastSpaceTapMs: nowMs,
    },
  };
}

export interface FlightStepInput {
  spaceHeld: boolean;
  shiftHeld: boolean;
  sprintHeld: boolean;
  y: number;
  isInterior: boolean;
  dt: number;
}

/**
 * Computes next Y altitude and vertical speed while in Minecraft-style flying mode.
 * Touching ground (y <= 0 while descending) automatically lands and exits flight.
 */
export function stepFlightVertical(
  currentVy: number,
  input: FlightStepInput,
): { y: number; vy: number; landed: boolean } {
  const maxY = input.isInterior ? FLIGHT_INTERIOR_MAX_Y : FLIGHT_PLAZA_MAX_Y;
  const climbSpeed = input.sprintHeld ? FLIGHT_VERTICAL_SPRINT_SPEED : FLIGHT_VERTICAL_SPEED;

  let targetVy = 0;
  if (input.spaceHeld && !input.shiftHeld) {
    targetVy = climbSpeed;
  } else if (input.shiftHeld && !input.spaceHeld) {
    targetVy = -climbSpeed;
  }

  const blend = Math.min(1, input.dt * 12);
  const vy = currentVy + (targetVy - currentVy) * blend;
  let y = input.y + vy * input.dt;
  let landed = false;

  if (y <= 0 && input.shiftHeld) {
    y = 0;
    landed = true;
  } else if (y < 0.05 && !input.spaceHeld) {
    y = 0;
    if (vy < -0.5) {
      landed = true;
    }
  }

  if (y > maxY) {
    y = maxY;
  }

  return {
    y,
    vy: landed || y >= maxY ? 0 : vy,
    landed,
  };
}

export function getFlightHorizontalSpeed(isSprinting: boolean): number {
  return isSprinting ? FLIGHT_SPRINT_SPEED : FLIGHT_BASE_SPEED;
}
