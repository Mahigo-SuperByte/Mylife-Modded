import type { WorldZone } from './types';
import {
  BUILDING_ZONE_OPTIONS,
  type CustomSkeletalMiiSpec,
  type SkeletalMiiAnimationMode,
  type SkeletalMiiBehaviorMode,
  type SkeletalMiiPoseId,
} from './skeletalMiiStore';
import { BUILDINGS, isHomeLikeZone } from './worldData';

export type SkeletalNpcActivity =
  | 'idle'
  | 'walk'
  | 'wave'
  | 'peace'
  | 'dance'
  | 'jump'
  | 'sit'
  | 'dab'
  | 'salute'
  | 'point'
  | 'think'
  | 'cheer'
  | 'bow'
  | 'tpose'
  | 'visit_landmark'
  | 'follow_player';

export interface PlazaDestination {
  label: string;
  x: number;
  z: number;
  quip: string;
  targetZone?: WorldZone;
}

export const SKELETAL_PLAZA_DESTINATIONS: readonly PlazaDestination[] = [
  { label: 'Central Fountain', x: 5.5, z: 4.5, quip: 'Watching the Mahigo Fountain!' },
  { label: 'Central Fountain West', x: -5.5, z: -2.5, quip: 'Cool fountain breeze!' },
  { label: 'Flight Terminal Square', x: 0, z: -6.2, quip: 'Checking international flights!' },
  { label: 'Mahigo Courtyard', x: -18, z: -9.8, quip: 'Enjoying the cozy courtyard breeze!' },
  { label: 'Tilottoma Promenade', x: 0, z: -21.8, quip: 'Visiting Tilottoma Plaza!' },
  { label: 'Capsule Hotel Garden', x: 18, z: -11.2, quip: 'Passing capsule hotel gardens!' },
  { label: 'Shwapno Mart Sidewalk', x: -14.2, z: 10, quip: 'Checking snack deals!' },
  { label: 'Artisan Shop Terrace', x: 14.2, z: 10, quip: 'Checking out new outfits!' },
  { label: 'KFC Patio', x: -14, z: 17.5, quip: 'Smelling fried chicken and fries!' },
  { label: 'Café Amazon Gazebo', x: 0, z: 22.0, quip: 'Love this iced matcha vibe!' },
  { label: 'Muji Station', x: 14, z: 17.5, quip: 'Checking out Muji stationery!' },
  { label: 'Star Cineplex Marquee', x: 29, z: 32.5, quip: 'Seeing what movie is playing!' },
  { label: 'Bangabazar Market Stalls', x: -36, z: 47.0, quip: 'Browsing Bangabazar stalls!' },
  { label: 'Hospital Walkway', x: 28, z: -25.0, quip: 'Sunny stroll by Mahigo Hospital!' },
  { label: 'Academy Plaza', x: -28, z: -25.0, quip: 'Visiting Mahigo Academy!' },
  { label: 'Photo Studio Plaza', x: -25, z: 35.0, quip: 'Taking photos outside Photo Studio!' },
  { label: 'Promenade South', x: 0, z: 14.0, quip: 'Strolling down the avenue!' },
];

export function getBuildingDoorForZone(zone: WorldZone): { x: number; z: number } {
  const b = BUILDINGS.find((item) => item.zone === zone);
  if (b) return { x: b.doorX, z: b.doorZ };
  return { x: 0, z: 14 };
}

export function getInteriorDestinations(zone: WorldZone): PlazaDestination[] {
  const isHome = isHomeLikeZone(zone);
  const zName = BUILDING_ZONE_OPTIONS.find((b) => b.value === zone)?.label ?? zone;
  return [
    { label: `${zName} Center`, x: 0, z: -0.2, quip: `Hanging out inside ${zName}!` },
    {
      label: `${zName} Seating`,
      x: -3.0,
      z: -2.0,
      quip: isHome ? 'Relaxing in the cozy room! 🛋️' : 'Checking out the displays! ✨',
    },
    {
      label: `${zName} Lounge`,
      x: 3.0,
      z: -2.0,
      quip: 'Love the vibe in here! 🎵',
    },
    {
      label: `${zName} Back Area`,
      x: 0,
      z: -4.0,
      quip: isHome ? 'Enjoying the private residence! 🏠' : 'Browsing around the back! 👀',
    },
    {
      label: 'Exit Door Outside',
      x: 0,
      z: 5.2,
      quip: 'Heading toward the exit door! 🚪',
      targetZone: 'plaza',
    },
  ];
}

export interface Waypoint2D {
  x: number;
  z: number;
}

export interface SkeletalMiiAgentState {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  activity: SkeletalNpcActivity;
  activityTimer: number;
  targetX: number;
  targetZ: number;
  targetLabel: string;
  bubbleText: string | null;
  bubbleTimer: number;
  greetCooldown: number;
  stuckCounter: number;
  stepCount: number;
  detourSide: 1 | -1;
  detourTimer: number;
  waypoints?: Waypoint2D[];
  waypointTargetKey?: string;
  replanCooldown?: number;
  zone: WorldZone;
  targetZone?: WorldZone;
}

export interface SkeletalPeerInfo {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface StepSkeletalAgentContext {
  dt: number;
  elapsed: number;
  playerX: number;
  playerY?: number;
  playerZ: number;
  playerIsFlying?: boolean;
  playerInPlaza: boolean;
  isInteractingWithPlayer?: boolean;
  isNight: boolean;
  peers?: SkeletalPeerInfo[];
  followIndex?: number;
  followCount?: number;
  playerZone?: WorldZone;
  resolveMove: (x: number, z: number, dx: number, dz: number, radius: number) => {
    x: number;
    z: number;
    collided: boolean;
  };
  random?: () => number;
}

export function createSkeletalMiiAgentState(
  spec: Pick<CustomSkeletalMiiSpec, 'id' | 'x' | 'z' | 'yaw' | 'zone' | 'behaviorMode' | 'wanderEnabled'>,
): SkeletalMiiAgentState {
  const zone = spec.zone ?? 'plaza';
  const isPlaza = zone === 'plaza';
  const dest = isPlaza
    ? SKELETAL_PLAZA_DESTINATIONS[0]
    : getInteriorDestinations(zone)[0];

  const initialActivity: SkeletalNpcActivity =
    spec.behaviorMode === 'dance'
      ? 'dance'
      : spec.behaviorMode === 'jump'
        ? 'jump'
        : spec.behaviorMode === 'sit'
          ? 'sit'
          : spec.behaviorMode === 'follow'
            ? 'follow_player'
            : 'wave'; // Greeting wave upon spawn so the user clearly sees the newly added Rigged Mii greeting them!

  return {
    id: spec.id,
    x: spec.x,
    y: 0,
    z: spec.z,
    yaw: spec.yaw,
    speed: 0,
    activity: initialActivity,
    activityTimer: 4.0,
    targetX: dest.x,
    targetZ: dest.z,
    targetLabel: dest.label,
    zone,
    targetZone: dest.targetZone,
    bubbleText: isPlaza
      ? "Hey! I'm here in Mahigo Plaza! 👋"
      : 'Welcome! Great to meet you inside here! 👋',
    bubbleTimer: 4.0,
    greetCooldown: 0,
    stuckCounter: 0,
    stepCount: 0,
    detourSide: 1,
    detourTimer: 0,
    waypoints: [],
    waypointTargetKey: '',
    replanCooldown: 0,
  };
}

function normalizeAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function turnToward(currentYaw: number, targetYaw: number, dt: number, rate = 7.5): number {
  const diff = normalizeAngleDiff(targetYaw, currentYaw);
  const maxStep = rate * dt;
  if (Math.abs(diff) <= maxStep) return targetYaw;
  return currentYaw + Math.sign(diff) * maxStep;
}

function pickNextPlazaDestination(
  agent: SkeletalMiiAgentState,
  rand: () => number,
): PlazaDestination {
  if (agent.zone !== 'plaza') {
    const interiorList = getInteriorDestinations(agent.zone).filter(
      (d) => d.targetZone !== 'plaza' || rand() < 0.15,
    );
    const idx = Math.floor(rand() * interiorList.length);
    return interiorList[idx] ?? interiorList[0];
  }
  if (rand() < 0.68) {
    const idx = Math.floor(rand() * SKELETAL_PLAZA_DESTINATIONS.length);
    return SKELETAL_PLAZA_DESTINATIONS[idx] ?? SKELETAL_PLAZA_DESTINATIONS[0];
  }
  const angle = rand() * Math.PI * 2;
  const rad = 6 + rand() * 24;
  return {
    label: 'Open Promenade',
    x: Math.max(-31, Math.min(31, Math.cos(angle) * rad)),
    z: Math.max(-28, Math.min(28, Math.sin(angle) * rad)),
    quip: 'Taking in the plaza sights!',
  };
}

function pickPauseActivity(rand: () => number, isNight: boolean): {
  activity: SkeletalNpcActivity;
  duration: number;
  bubble: string;
} {
  const r = rand();
  if (r < 0.28) {
    return {
      activity: 'dance',
      duration: 4.0 + rand() * 2.5,
      bubble: isNight ? 'Dancing under plaza lights! 🎶✨' : 'Vibing to the Plaza OST! 🎵',
    };
  }
  if (r < 0.5) {
    return {
      activity: 'wave',
      duration: 3.0 + rand() * 1.5,
      bubble: 'Hey everyone! Come hang out! 👋',
    };
  }
  if (r < 0.68) {
    return {
      activity: 'jump',
      duration: 2.6 + rand() * 1.2,
      bubble: 'Woohoo! Feeling energetic! ⭐',
    };
  }
  if (r < 0.84) {
    return {
      activity: 'sit',
      duration: 3.8 + rand() * 2.0,
      bubble: 'Catching a quick breather~ ☁️',
    };
  }
  return {
    activity: 'idle',
    duration: 2.2 + rand() * 1.5,
    bubble: isNight ? 'Love watching the fireflies! ✨' : 'Mahigo Plaza looks awesome today!',
  };
}

function computePeerRepulsion(
  agent: SkeletalMiiAgentState,
  selfRadius: number,
  peers: SkeletalPeerInfo[] | undefined,
  extraBuffer = 0.45,
): { rx: number; rz: number; nearestDist: number } {
  if (!peers || peers.length === 0) {
    return { rx: 0, rz: 0, nearestDist: Infinity };
  }
  let rx = 0;
  let rz = 0;
  let nearestDist = Infinity;

  for (const peer of peers) {
    if (peer.id === agent.id) continue;
    const dx = agent.x - peer.x;
    const dz = agent.z - peer.z;
    const dist = Math.hypot(dx, dz);
    if (dist < nearestDist) nearestDist = dist;
    const desiredMin = selfRadius + peer.radius + extraBuffer;
    if (dist < desiredMin) {
      const strength = (desiredMin - dist) / desiredMin;
      if (dist > 0.001) {
        rx += (dx / dist) * strength;
        rz += (dz / dist) * strength;
      } else {
        // Deterministic spread if coincident
        const hash = agent.id.charCodeAt(agent.id.length - 1) || 1;
        const ang = (hash % 8) * (Math.PI / 4);
        rx += Math.cos(ang);
        rz += Math.sin(ang);
      }
    }
  }
  return { rx, rz, nearestDist };
}

const DETOUR_ANGLES_RAD = [
  0.42, // ~24 deg
  0.82, // ~47 deg
  1.22, // ~70 deg
  Math.PI / 2, // 90 deg parallel wall slide
  1.92, // ~110 deg slight peel
  2.28, // ~131 deg
  2.65, // ~152 deg
];

/**
 * Plans a bounded 2D grid A* detour around wide buildings, fountains, walls, and benches
 * using `resolveMove` collision checks so Rigged NPCs cleanly find open routes into
 * building doorways or around obstacles.
 */
export function planObstacleDetourPath(
  startX: number,
  startZ: number,
  goalX: number,
  goalZ: number,
  radius: number,
  resolveMove: StepSkeletalAgentContext['resolveMove'],
  gridStep = 1.4,
): Waypoint2D[] {
  const distToGoal = Math.hypot(goalX - startX, goalZ - startZ);
  if (distToGoal < 1.2) return [{ x: goalX, z: goalZ }];

  const minX = Math.max(-74, Math.min(startX, goalX) - 16);
  const maxX = Math.min(74, Math.max(startX, goalX) + 16);
  const minZ = Math.max(-74, Math.min(startZ, goalZ) - 16);
  const maxZ = Math.min(74, Math.max(startZ, goalZ) + 16);

  const cols = Math.max(3, Math.floor((maxX - minX) / gridStep) + 1);
  const rows = Math.max(3, Math.floor((maxZ - minZ) / gridStep) + 1);
  if (cols * rows > 4000) return [];

  const toCol = (wx: number) => Math.max(0, Math.min(cols - 1, Math.round((wx - minX) / gridStep)));
  const toRow = (wz: number) => Math.max(0, Math.min(rows - 1, Math.round((wz - minZ) / gridStep)));
  const toWorldX = (c: number) => minX + c * gridStep;
  const toWorldZ = (r: number) => minZ + r * gridStep;

  const isCellFree = (wx: number, wz: number) => {
    const res = resolveMove(wx, wz, 0, 0, radius * 0.92);
    return Math.hypot(res.x - wx, res.z - wz) < 0.12 && !res.collided;
  };

  const canStep = (ax: number, az: number, bx: number, bz: number) => {
    const res = resolveMove(ax, az, bx - ax, bz - az, radius * 0.9);
    return !res.collided && Math.hypot(res.x - bx, res.z - bz) < 0.32;
  };

  let sc = toCol(startX);
  let sr = toRow(startZ);
  let gc = toCol(goalX);
  let gr = toRow(goalZ);

  // Snap goal to nearest free cell if doorway sits very close to collider threshold
  if (!isCellFree(toWorldX(gc), toWorldZ(gr))) {
    let snapped = false;
    for (let rad = 1; rad <= 2 && !snapped; rad++) {
      for (let dc = -rad; dc <= rad && !snapped; dc++) {
        for (let dr = -rad; dr <= rad && !snapped; dr++) {
          const nc = gc + dc;
          const nr = gr + dr;
          if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && isCellFree(toWorldX(nc), toWorldZ(nr))) {
            gc = nc;
            gr = nr;
            snapped = true;
          }
        }
      }
    }
  }

  const keyOf = (c: number, r: number) => r * cols + c;
  const startKey = keyOf(sc, sr);
  const goalKey = keyOf(gc, gr);

  const gScore = new Map<number, number>([[startKey, 0]]);
  const parent = new Map<number, number>();
  const closed = new Set<number>();
  const freeCache = new Map<number, boolean>();
  const checkFree = (c: number, r: number) => {
    const k = keyOf(c, r);
    if (k === startKey) return true;
    let ok = freeCache.get(k);
    if (ok === undefined) {
      ok = isCellFree(toWorldX(c), toWorldZ(r));
      freeCache.set(k, ok);
    }
    return ok;
  };

  const open: Array<{ key: number; c: number; r: number; f: number }> = [
    { key: startKey, c: sc, r: sr, f: Math.hypot(gc - sc, gr - sr) },
  ];

  const DIRS: ReadonlyArray<[number, number, number]> = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [-1, -1, 1.414],
  ];

  let expansions = 0;
  let reachedGoalKey = -1;
  let closestKey = startKey;
  let closestDist = Math.hypot(gc - sc, gr - sr);

  while (open.length > 0 && expansions < 650) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const cur = open[bestIdx];
    open.splice(bestIdx, 1);

    if (closed.has(cur.key)) continue;
    closed.add(cur.key);
    expansions++;

    const hCur = Math.hypot(gc - cur.c, gr - cur.r);
    if (hCur < closestDist) {
      closestDist = hCur;
      closestKey = cur.key;
    }

    if (cur.key === goalKey || hCur <= 1.1) {
      reachedGoalKey = cur.key;
      break;
    }

    const curG = gScore.get(cur.key) ?? 0;
    const wx = toWorldX(cur.c);
    const wz = toWorldZ(cur.r);

    for (const [dc, dr, cost] of DIRS) {
      const nc = cur.c + dc;
      const nr = cur.r + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nk = keyOf(nc, nr);
      if (closed.has(nk)) continue;
      if (!checkFree(nc, nr)) continue;
      if (dc !== 0 && dr !== 0) {
        // Prevent corner clipping through walls on diagonal moves
        if (!checkFree(cur.c + dc, cur.r) || !checkFree(cur.c, cur.r + dr)) continue;
      }
      const nwx = toWorldX(nc);
      const nwz = toWorldZ(nr);
      if (!canStep(wx, wz, nwx, nwz)) continue;

      const tentG = curG + cost;
      if (tentG < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, tentG);
        parent.set(nk, cur.key);
        const h = Math.hypot(gc - nc, gr - nr) * 1.15;
        open.push({ key: nk, c: nc, r: nr, f: tentG + h });
      }
    }
  }

  const endKey = reachedGoalKey >= 0 ? reachedGoalKey : closestKey !== startKey ? closestKey : -1;
  if (endKey < 0) return [];

  const rawPts: Waypoint2D[] = [];
  let trace: number | undefined = endKey;
  while (trace !== undefined && trace !== startKey) {
    const c = trace % cols;
    const r = Math.floor(trace / cols);
    rawPts.push({ x: toWorldX(c), z: toWorldZ(r) });
    trace = parent.get(trace);
  }
  rawPts.reverse();
  if (reachedGoalKey >= 0) {
    rawPts.push({ x: goalX, z: goalZ });
  }

  // Keep only turn corners + final goal so motion stays natural & smooth
  if (rawPts.length <= 2) return rawPts;
  const simplified: Waypoint2D[] = [];
  for (let i = 0; i < rawPts.length; i++) {
    if (i === 0 || i === rawPts.length - 1) {
      simplified.push(rawPts[i]);
      continue;
    }
    const prev = simplified[simplified.length - 1];
    const curr = rawPts[i];
    const next = rawPts[i + 1];
    const dx1 = curr.x - prev.x;
    const dz1 = curr.z - prev.z;
    const dx2 = next.x - curr.x;
    const dz2 = next.z - curr.z;
    const cross = Math.abs(dx1 * dz2 - dz1 * dx2);
    if (cross > 0.05 || Math.hypot(curr.x - prev.x, curr.z - prev.z) >= 4.2) {
      simplified.push(curr);
    }
  }
  return simplified;
}

/**
 * Resolves movement along `(dirX, dirZ)` using Tangent-Bug boundary following:
 * probes a forward corridor first and, when blocked, wraps cleanly around the
 * obstacle on a committed side until the path to the goal opens up.
 */
function moveWithObstaclePathfinding(
  agent: SkeletalMiiAgentState,
  dirX: number,
  dirZ: number,
  step: number,
  radius: number,
  resolveMove: StepSkeletalAgentContext['resolveMove'],
): {
  x: number;
  z: number;
  moved: number;
  moveDirX: number;
  moveDirZ: number;
  blockedAll: boolean;
  hitObstacle: boolean;
} {
  const directMag = Math.hypot(dirX, dirZ) || 1;
  const ndx = dirX / directMag;
  const ndz = dirZ / directMag;
  const probeLookahead = Math.max(step * 2.6, 0.95);

  const directRes = resolveMove(agent.x, agent.z, ndx * step, ndz * step, radius);
  const directMoved = Math.hypot(directRes.x - agent.x, directRes.z - agent.z);
  const forwardProbe = resolveMove(
    agent.x,
    agent.z,
    ndx * probeLookahead,
    ndz * probeLookahead,
    radius,
  );

  if (!directRes.collided && !forwardProbe.collided && directMoved >= step * 0.72) {
    return {
      x: directRes.x,
      z: directRes.z,
      moved: directMoved,
      moveDirX: directRes.x - agent.x,
      moveDirZ: directRes.z - agent.z,
      blockedAll: false,
      hitObstacle: false,
    };
  }

  const probeSideCorridor = (side: 1 | -1) => {
    type DetourCandidate = {
      x: number;
      z: number;
      moved: number;
      moveDirX: number;
      moveDirZ: number;
      side: 1 | -1;
      ang: number;
    };
    let bestClear: DetourCandidate | null = null;
    let bestFallbackScore = -Infinity;
    let bestFallback: DetourCandidate | null = null;

    for (const ang of DETOUR_ANGLES_RAD) {
      const theta = ang * side;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const cx = ndx * cos - ndz * sin;
      const cz = ndx * sin + ndz * cos;

      const probeRes = resolveMove(
        agent.x,
        agent.z,
        cx * probeLookahead,
        cz * probeLookahead,
        radius,
      );
      const probeMoved = Math.hypot(probeRes.x - agent.x, probeRes.z - agent.z);
      if (probeMoved < step * 0.35) continue;

      const stepRes = resolveMove(agent.x, agent.z, cx * step, cz * step, radius);
      const stepMoved = Math.hypot(stepRes.x - agent.x, stepRes.z - agent.z);
      if (stepMoved < step * 0.3) continue;

      const candidate = {
        x: stepRes.x,
        z: stepRes.z,
        moved: stepMoved,
        moveDirX: stepRes.x - agent.x,
        moveDirZ: stepRes.z - agent.z,
        side,
        ang,
      };

      if (!probeRes.collided && !stepRes.collided) {
        bestClear = candidate;
        break;
      }

      const fallbackScore = probeMoved / probeLookahead + Math.cos(ang) * 0.35;
      if (fallbackScore > bestFallbackScore) {
        bestFallbackScore = fallbackScore;
        bestFallback = candidate;
      }
    }
    return { bestClear, bestFallback };
  };

  const currentSide = agent.detourSide;
  const oppSide = (currentSide * -1) as 1 | -1;
  const primary = probeSideCorridor(currentSide);

  let chosen = primary.bestClear;
  if (!chosen && agent.detourTimer <= 0) {
    const secondary = probeSideCorridor(oppSide);
    if (secondary.bestClear && (!primary.bestFallback || secondary.bestClear.ang <= 2.35)) {
      chosen = secondary.bestClear;
    }
  }
  if (!chosen) {
    const secondary = probeSideCorridor(oppSide);
    if (primary.bestFallback && (!secondary.bestClear || agent.detourTimer > 0)) {
      chosen = primary.bestFallback;
    } else {
      chosen = secondary.bestClear ?? primary.bestFallback ?? secondary.bestFallback;
    }
  }

  if (chosen) {
    agent.detourSide = chosen.side;
    agent.detourTimer = 2.0;
    return {
      x: chosen.x,
      z: chosen.z,
      moved: chosen.moved,
      moveDirX: chosen.moveDirX,
      moveDirZ: chosen.moveDirZ,
      blockedAll: false,
      hitObstacle: true,
    };
  }

  if (directMoved >= step * 0.45) {
    return {
      x: directRes.x,
      z: directRes.z,
      moved: directMoved,
      moveDirX: directRes.x - agent.x,
      moveDirZ: directRes.z - agent.z,
      blockedAll: false,
      hitObstacle: true,
    };
  }

  return {
    x: directRes.x,
    z: directRes.z,
    moved: directMoved,
    moveDirX: directRes.x - agent.x,
    moveDirZ: directRes.z - agent.z,
    blockedAll: true,
    hitObstacle: true,
  };
}

/**
 * Advances autonomous NPC behavior (wandering, landmark visiting, dancing, waving,
 * jumping, sitting, following player, custom poses, and obstacle-avoiding pathfinding)
 * while preserving solid personal space between multiple Rigged NPCs.
 */
export function stepSkeletalMiiAgent(
  agent: SkeletalMiiAgentState,
  spec: Pick<
    CustomSkeletalMiiSpec,
    'scale' | 'behaviorMode' | 'wanderEnabled' | 'playSpeed' | 'pose'
  >,
  ctx: StepSkeletalAgentContext,
): void {
  const dt = Math.max(0, Math.min(ctx.dt, 0.1));
  const rand = ctx.random ?? Math.random;
  const radius = Math.max(0.55, 0.68 * spec.scale);
  const speedScale = Math.max(0.4, Math.min(2.2, spec.playSpeed || 1));

  if (agent.bubbleTimer > 0) {
    agent.bubbleTimer = Math.max(0, agent.bubbleTimer - dt);
    if (agent.bubbleTimer <= 0) {
      agent.bubbleText = null;
    }
  }
  if (agent.greetCooldown > 0) {
    agent.greetCooldown = Math.max(0, agent.greetCooldown - dt);
  }
  if (agent.detourTimer > 0) {
    agent.detourTimer = Math.max(0, agent.detourTimer - dt);
  }
  if ((agent.replanCooldown ?? 0) > 0) {
    agent.replanCooldown = Math.max(0, (agent.replanCooldown ?? 0) - dt);
  }

  const mode: SkeletalMiiBehaviorMode = spec.behaviorMode;
  const explicitPose: SkeletalMiiPoseId = spec.pose && spec.pose !== 'auto' ? spec.pose : 'auto';
  const repulsion = computePeerRepulsion(agent, radius, ctx.peers, 0.55);

  const nudgeApartIfCrowded = () => {
    if (repulsion.rx !== 0 || repulsion.rz !== 0) {
      const mag = Math.hypot(repulsion.rx, repulsion.rz) || 1;
      const pushStep = Math.min(2.2 * dt, 0.4);
      const res = ctx.resolveMove(
        agent.x,
        agent.z,
        (repulsion.rx / mag) * pushStep,
        (repulsion.rz / mag) * pushStep,
        radius,
      );
      agent.x = res.x;
      agent.z = res.z;
    } else {
      const res = ctx.resolveMove(agent.x, agent.z, 0, 0, radius);
      agent.x = res.x;
      agent.z = res.z;
    }
  };

  // Helper: advance along active waypoint queue or straight goal with A* detour replanning
  const stepTowardWithPathfinding = (
    goalX: number,
    goalZ: number,
    walkSpeed: number,
    extraSteerX: number,
    extraSteerZ: number,
  ) => {
    const tKey = `${goalX.toFixed(1)},${goalZ.toFixed(1)}`;
    if (agent.waypointTargetKey !== tKey) {
      agent.waypoints = [];
      agent.waypointTargetKey = tKey;
    }

    // Pop reached intermediate waypoints
    while (agent.waypoints && agent.waypoints.length > 0) {
      const wp = agent.waypoints[0];
      if (Math.hypot(wp.x - agent.x, wp.z - agent.z) < 1.1) {
        agent.waypoints.shift();
      } else {
        break;
      }
    }

    const activeTarget =
      agent.waypoints && agent.waypoints.length > 0
        ? agent.waypoints[0]
        : { x: goalX, z: goalZ };

    const toWpX = activeTarget.x - agent.x;
    const toWpZ = activeTarget.z - agent.z;
    const wpDist = Math.hypot(toWpX, toWpZ) || 0.001;
    const step = Math.min(wpDist, walkSpeed * dt);
    const steerX = toWpX / wpDist + extraSteerX;
    const steerZ = toWpZ / wpDist + extraSteerZ;

    const res = moveWithObstaclePathfinding(
      agent,
      steerX,
      steerZ,
      step,
      radius,
      ctx.resolveMove,
    );

    if (
      (res.hitObstacle || res.blockedAll) &&
      (!agent.waypoints || agent.waypoints.length === 0) &&
      (agent.replanCooldown ?? 0) <= 0
    ) {
      const planned = planObstacleDetourPath(
        agent.x,
        agent.z,
        goalX,
        goalZ,
        radius,
        ctx.resolveMove,
      );
      if (planned.length > 0) {
        agent.waypoints = planned;
      }
      agent.replanCooldown = 0.7;
    }
    return { res, step };
  };

  const playerActiveZone: WorldZone =
    ctx.playerZone ?? (ctx.playerInPlaza ? 'plaza' : agent.zone);
  const sameZoneAsPlayer = (agent.zone ?? 'plaza') === playerActiveZone;

  // Player currently has the [E] command/pose modal open on this Mii: stand still & face player!
  if (ctx.isInteractingWithPlayer) {
    agent.speed = 0;
    nudgeApartIfCrowded();
    if (explicitPose !== 'auto') {
      agent.activity = explicitPose;
    } else if (mode === 'dance' || mode === 'wave' || mode === 'jump' || mode === 'sit') {
      agent.activity = mode;
    } else if (
      agent.activity === 'walk' ||
      agent.activity === 'visit_landmark' ||
      agent.activity === 'follow_player'
    ) {
      agent.activity = 'wave';
    }
    if (sameZoneAsPlayer && explicitPose !== 'tpose') {
      const lookYaw = Math.atan2(ctx.playerX - agent.x, ctx.playerZ - agent.z);
      agent.yaw = turnToward(agent.yaw, lookYaw, dt, 7.5);
    }
    return;
  }

  // Explicit custom pose override (except while walking toward player in follow mode)
  if (explicitPose !== 'auto' && mode !== 'follow') {
    agent.activity = explicitPose;
    agent.speed = 0;
    nudgeApartIfCrowded();
    const distToPlayer = sameZoneAsPlayer
      ? Math.hypot(ctx.playerX - agent.x, ctx.playerZ - agent.z)
      : 999;
    if (distToPlayer < 5.5 && explicitPose !== 'tpose') {
      const lookYaw = Math.atan2(ctx.playerX - agent.x, ctx.playerZ - agent.z);
      agent.yaw = turnToward(agent.yaw, lookYaw, dt, 4.5);
    }
    return;
  }

  // Forced single-activity modes requested by player/dev tools
  if (mode === 'dance' || mode === 'wave' || mode === 'jump' || mode === 'sit') {
    agent.activity = mode;
    agent.speed = 0;
    nudgeApartIfCrowded();
    const distToPlayer = sameZoneAsPlayer
      ? Math.hypot(ctx.playerX - agent.x, ctx.playerZ - agent.z)
      : 999;
    if (distToPlayer < 5.5) {
      const lookYaw = Math.atan2(ctx.playerX - agent.x, ctx.playerZ - agent.z);
      agent.yaw = turnToward(agent.yaw, lookYaw, dt, 4.5);
    }
    return;
  }

  // Follow Player mode with multi-NPC formation spacing, flight altitude following & A* pathfinding
  if (mode === 'follow') {
    agent.activity = explicitPose !== 'auto' ? explicitPose : 'follow_player';

    // If player entered a building or walked back outside, follower transitions seamlessly!
    if (playerActiveZone !== agent.zone) {
      if (playerActiveZone !== 'plaza') {
        agent.zone = playerActiveZone;
        agent.x = 0.3 + (ctx.followIndex ?? 0) * 0.3;
        agent.z = 2.0;
        agent.yaw = Math.PI;
        agent.waypoints = [];
        agent.bubbleText = 'Following you inside! 🚪';
        agent.bubbleTimer = 2.5;
      } else {
        agent.zone = 'plaza';
        agent.x = ctx.playerX + 0.8 + (ctx.followIndex ?? 0) * 0.4;
        agent.z = ctx.playerZ + 0.8;
        agent.yaw = 0;
        agent.waypoints = [];
        agent.bubbleText = 'Following you outside! 🏙️';
        agent.bubbleTimer = 2.5;
      }
    }

    // 3D Hitbox altitude flight tracking
    const targetY =
      ctx.playerIsFlying || (ctx.playerY && ctx.playerY > 0.35)
        ? (ctx.playerY ?? 0)
        : 0;

    if (targetY > 0) {
      agent.y += (targetY - agent.y) * Math.min(1, dt * 5.0);
      if (agent.y > 0.6 && agent.greetCooldown <= 0) {
        agent.bubbleText = 'Flying with you through the sky! ✈️✨';
        agent.bubbleTimer = 2.8;
        agent.greetCooldown = 12;
      }
    } else if (agent.y > 0) {
      agent.y += (0 - agent.y) * Math.min(1, dt * 6.5);
      if (agent.y < 0.01) agent.y = 0;
    }

    const followCount = Math.max(1, ctx.followCount ?? 1);
    const followIndex = Math.max(0, Math.min(followCount - 1, ctx.followIndex ?? 0));

    let targetX = ctx.playerX;
    let targetZ = ctx.playerZ;
    if (followCount > 1) {
      const ringRadius = Math.max(2.6, 2.25 + followCount * 0.45);
      const slotAngle = (followIndex / followCount) * Math.PI * 2 + Math.PI * 0.25;
      targetX = ctx.playerX + Math.cos(slotAngle) * ringRadius;
      targetZ = ctx.playerZ + Math.sin(slotAngle) * ringRadius;
    } else {
      const pdx = agent.x - ctx.playerX;
      const pdz = agent.z - ctx.playerZ;
      const pDist = Math.hypot(pdx, pdz);
      if (pDist > 0.05) {
        targetX = ctx.playerX + (pdx / pDist) * 2.35;
        targetZ = ctx.playerZ + (pdz / pDist) * 2.35;
      } else {
        targetZ = ctx.playerZ + 2.35;
      }
    }

    const toSlotX = targetX - agent.x;
    const toSlotZ = targetZ - agent.z;
    const distToSlot = Math.hypot(toSlotX, toSlotZ);
    const distToPlayer = Math.hypot(ctx.playerX - agent.x, ctx.playerZ - agent.z);

    if (distToSlot > 0.45 && (followCount > 1 || distToPlayer > 2.4)) {
      const followSpeed = (distToPlayer > 7.5 ? 5.2 : 3.8) * speedScale;
      if (agent.y > 1.2) {
        // High in the sky: fly smoothly directly toward target slot without ground obstacle pushing
        const moveStep = Math.min(distToSlot, followSpeed * dt);
        const dirX = toSlotX / distToSlot;
        const dirZ = toSlotZ / distToSlot;
        agent.x = Math.max(-33, Math.min(33, agent.x + dirX * moveStep));
        agent.z = Math.max(-33, Math.min(33, agent.z + dirZ * moveStep));
        agent.speed = followSpeed;
        agent.activity = 'follow_player';
        agent.yaw = turnToward(agent.yaw, Math.atan2(dirX, dirZ), dt, 8.5);
      } else {
        const { res: pathRes } = stepTowardWithPathfinding(
          targetX,
          targetZ,
          followSpeed,
          repulsion.rx * 1.35,
          repulsion.rz * 1.35,
        );
        agent.x = pathRes.x;
        agent.z = pathRes.z;
        agent.speed = dt > 1e-4 ? Math.min(5.2, pathRes.moved / dt) : followSpeed;
        if (pathRes.moved > 0.002) {
          agent.activity = 'follow_player';
          const moveYaw = Math.atan2(pathRes.moveDirX, pathRes.moveDirZ);
          agent.yaw = turnToward(agent.yaw, moveYaw, dt, 8.5);
        } else {
          agent.yaw = turnToward(
            agent.yaw,
            Math.atan2(ctx.playerX - agent.x, ctx.playerZ - agent.z),
            dt,
            6.0,
          );
        }
      }
    } else {
      agent.speed = 0;
      nudgeApartIfCrowded();
      const desiredYaw = Math.atan2(ctx.playerX - agent.x, ctx.playerZ - agent.z);
      agent.yaw = turnToward(agent.yaw, desiredYaw, dt, 6.0);
      if (agent.greetCooldown <= 0) {
        agent.bubbleText = followCount > 1 ? 'Squad following you! 👍' : 'Right behind you! 👍';
        agent.bubbleTimer = 2.5;
        agent.greetCooldown = 9;
      }
    }
    return;
  }

  // If not following, ensure agent smoothly descends back to ground
  if (agent.y > 0) {
    agent.y += (0 - agent.y) * Math.min(1, dt * 6.5);
    if (agent.y < 0.01) agent.y = 0;
  }

  // Stay mode OR wander disabled -> stay on spot and cycle friendly idle/wave/dance
  if (mode === 'stay' || !spec.wanderEnabled) {
    agent.speed = 0;
    nudgeApartIfCrowded();
    const distToPlayer = sameZoneAsPlayer
      ? Math.hypot(ctx.playerX - agent.x, ctx.playerZ - agent.z)
      : 999;
    if (distToPlayer < 4.5) {
      const lookYaw = Math.atan2(ctx.playerX - agent.x, ctx.playerZ - agent.z);
      agent.yaw = turnToward(agent.yaw, lookYaw, dt, 5.5);
      if (agent.greetCooldown <= 0) {
        agent.activity = 'wave';
        agent.activityTimer = 3.0;
        agent.bubbleText = 'Hey! Press [E] to hang out! 👋';
        agent.bubbleTimer = 3.2;
        agent.greetCooldown = 10;
      }
    } else {
      agent.activityTimer -= dt;
      if (agent.activityTimer <= 0) {
        const next = pickPauseActivity(rand, ctx.isNight);
        agent.activity = next.activity;
        agent.activityTimer = next.duration;
        agent.bubbleText = next.bubble;
        agent.bubbleTimer = 3.0;
      }
    }
    return;
  }

  // Auto / Wander mode: pause attentively whenever player comes up close in the same room/zone
  // so player can press [E] to change pose / dance without the Mii walking away!
  const isWalkingState = agent.activity === 'walk' || agent.activity === 'visit_landmark';
  if (sameZoneAsPlayer) {
    const pdx = ctx.playerX - agent.x;
    const pdz = ctx.playerZ - agent.z;
    const pDist = Math.hypot(pdx, pdz);
    if (pDist < 3.5) {
      agent.speed = 0;
      nudgeApartIfCrowded();
      agent.yaw = turnToward(agent.yaw, Math.atan2(pdx, pdz), dt, 9.5);
      if (isWalkingState || agent.greetCooldown <= 0) {
        if (isWalkingState || agent.activity === 'idle') {
          agent.activity = 'wave';
        }
        if (agent.greetCooldown <= 0) {
          agent.bubbleText = 'Hi there! Press [E] to pose or dance! 👋';
          agent.bubbleTimer = 3.2;
          agent.greetCooldown = 12;
        }
      }
      agent.activityTimer = Math.max(agent.activityTimer, 1.5);
      return;
    }
  }

  if (isWalkingState) {
    const dx = agent.targetX - agent.x;
    const dz = agent.targetZ - agent.z;
    const dist = Math.hypot(dx, dz);

    // Doorway transition: Plaza -> Building Interior
    if (dist < 1.4 && agent.zone === 'plaza' && agent.targetZone && agent.targetZone !== 'plaza') {
      agent.speed = 0;
      agent.zone = agent.targetZone;
      agent.x = 0;
      agent.z = 4.8;
      agent.yaw = Math.PI;
      agent.waypoints = [];
      agent.targetZone = undefined;
      const interiorDest = pickNextPlazaDestination(agent, rand);
      agent.targetX = interiorDest.x;
      agent.targetZ = interiorDest.z;
      agent.targetLabel = interiorDest.label;
      agent.targetZone = interiorDest.targetZone;
      agent.activity = 'visit_landmark';
      agent.activityTimer = 18.0 + rand() * 12.0;
      const bName = BUILDING_ZONE_OPTIONS.find((b) => b.value === agent.zone)?.label ?? agent.zone;
      agent.bubbleText = `Exploring inside ${bName}! ✨`;
      agent.bubbleTimer = 3.5;
      agent.stuckCounter = 0;
      return;
    }

    // Doorway transition: Building Interior -> Plaza Outside
    if (
      dist < 1.4 &&
      agent.zone !== 'plaza' &&
      (agent.targetZone === 'plaza' || agent.targetLabel.includes('Exit Door'))
    ) {
      agent.speed = 0;
      const exteriorDoor = getBuildingDoorForZone(agent.zone);
      agent.zone = 'plaza';
      agent.x = exteriorDoor.x;
      agent.z = exteriorDoor.z;
      agent.yaw = 0;
      agent.waypoints = [];
      agent.targetZone = undefined;
      const nextDest = pickNextPlazaDestination(agent, rand);
      agent.targetX = nextDest.x;
      agent.targetZ = nextDest.z;
      agent.targetLabel = nextDest.label;
      agent.targetZone = nextDest.targetZone;
      agent.activity = 'walk';
      agent.activityTimer = 12.0 + rand() * 6.0;
      agent.bubbleText = 'Back outside in Mahigo Plaza! 🏙️';
      agent.bubbleTimer = 3.2;
      agent.stuckCounter = 0;
      return;
    }

    if (dist < 1.1) {
      agent.speed = 0;
      agent.waypoints = [];
      const pause = pickPauseActivity(rand, ctx.isNight);
      agent.activity = pause.activity;
      agent.activityTimer = pause.duration;
      agent.bubbleText =
        agent.activity === 'visit_landmark'
          ? `Made it to ${agent.targetLabel}!`
          : pause.bubble;
      agent.bubbleTimer = 3.2;
      agent.stuckCounter = 0;
      return;
    }

    const walkSpeed = 2.25 * speedScale;
    const { res: pathRes, step } = stepTowardWithPathfinding(
      agent.targetX,
      agent.targetZ,
      walkSpeed,
      repulsion.rx * 1.25,
      repulsion.rz * 1.25,
    );

    if (pathRes.blockedAll || pathRes.moved < step * 0.14) {
      agent.stuckCounter += 1;
      if (agent.stuckCounter === 5) {
        agent.waypoints = [];
        agent.replanCooldown = 0;
      }
      if (agent.stuckCounter >= 18) {
        const alt = pickNextPlazaDestination(agent, rand);
        agent.targetX = alt.x;
        agent.targetZ = alt.z;
        agent.targetLabel = alt.label;
        agent.targetZone = alt.targetZone;
        agent.waypoints = [];
        agent.stuckCounter = 0;
        agent.detourSide = (agent.detourSide * -1) as 1 | -1;
      }
      agent.speed = 0;
    } else {
      agent.stuckCounter = 0;
      agent.x = pathRes.x;
      agent.z = pathRes.z;
      agent.speed = dt > 1e-4 ? Math.min(3.8, pathRes.moved / dt) : walkSpeed;
      const walkYaw = Math.atan2(pathRes.moveDirX, pathRes.moveDirZ);
      agent.yaw = turnToward(agent.yaw, walkYaw, dt, 7.5);
    }

    agent.activityTimer -= dt;
    if (agent.activityTimer <= 0) {
      agent.speed = 0;
      const pause = pickPauseActivity(rand, ctx.isNight);
      agent.activity = pause.activity;
      agent.activityTimer = pause.duration;
      agent.bubbleText = pause.bubble;
      agent.bubbleTimer = 2.8;
    }
    return;
  }

  // Currently pausing / dancing / waving / jumping / sitting
  agent.speed = 0;
  nudgeApartIfCrowded();
  agent.activityTimer -= dt;

  if (sameZoneAsPlayer && (agent.activity === 'wave' || agent.activity === 'idle')) {
    const pdx = ctx.playerX - agent.x;
    const pdz = ctx.playerZ - agent.z;
    if (Math.hypot(pdx, pdz) < 5.2) {
      agent.yaw = turnToward(agent.yaw, Math.atan2(pdx, pdz), dt, 4.5);
    }
  }

  if (agent.activityTimer <= 0) {
    const nextDest = pickNextPlazaDestination(agent, rand);
    agent.targetX = nextDest.x;
    agent.targetZ = nextDest.z;
    agent.targetLabel = nextDest.label;
    agent.targetZone = nextDest.targetZone;
    agent.waypoints = [];
    agent.activity = nextDest.label === 'Open Promenade' ? 'walk' : 'visit_landmark';
    agent.activityTimer = 9.0 + rand() * 5.0;
    if (rand() < 0.65) {
      agent.bubbleText = nextDest.quip;
      agent.bubbleTimer = 3.0;
    }
  }
}

/**
 * Selects the best embedded .glb AnimationClip for the current activity,
 * or returns `null` when procedural skeletal animation should drive the rig.
 */
export function resolveClipNameForSkeletalActivity(
  animationNames: readonly string[],
  activity: SkeletalNpcActivity,
  speed: number,
  preferredClip: string,
  animationMode: SkeletalMiiAnimationMode,
): string | null {
  if (animationMode === 'procedural') {
    return null;
  }
  if (animationMode === 'clip') {
    if (preferredClip && animationNames.includes(preferredClip)) return preferredClip;
    return animationNames[0] ?? null;
  }

  // 'auto' mode: intelligently blend embedded clips + procedural rig!
  if (animationNames.length === 0) return null;

  const isActuallyMoving = speed > 0.18;

  if (isActuallyMoving) {
    const walkMatch = animationNames.find((n) =>
      /walk|run|jog|stride|move|locomot/i.test(n),
    );
    return walkMatch ?? null; // If .glb has no walk clip, procedural bone walk takes over smoothly!
  }

  if (activity === 'wave') {
    const waveMatch = animationNames.find((n) => /wave|greet|hello|hi/i.test(n));
    return waveMatch ?? null;
  }

  if (activity === 'dance') {
    const danceMatch = animationNames.find((n) => /dance|groove|party|boogie/i.test(n));
    return danceMatch ?? null;
  }

  if (activity === 'jump') {
    const jumpMatch = animationNames.find((n) => /jump|hop|cheer|leap/i.test(n));
    return jumpMatch ?? null;
  }

  if (activity === 'sit') {
    const sitMatch = animationNames.find((n) => /sit|chair|rest|bench/i.test(n));
    return sitMatch ?? null;
  }

  // Explicit custom poses use procedural skeletal kinematics unless an exact clip matches
  if (
    activity === 'peace' ||
    activity === 'dab' ||
    activity === 'salute' ||
    activity === 'point' ||
    activity === 'think' ||
    activity === 'cheer' ||
    activity === 'bow' ||
    activity === 'tpose'
  ) {
    if (activity === 'tpose') return null;
    const poseMatch = animationNames.find((n) => n.toLowerCase().includes(activity));
    return poseMatch ?? null;
  }

  // Standing still ('idle', or stationary 'follow_player' / blocked 'walk'):
  // Never play a walk/run clip while standing in place!
  const isMotionOrActionClip = (n: string) =>
    /walk|run|jog|stride|move|locomot|jump|hop|dance|wave|greet|sit/i.test(n);

  if (
    preferredClip &&
    animationNames.includes(preferredClip) &&
    !isMotionOrActionClip(preferredClip)
  ) {
    return preferredClip;
  }
  const idleMatch = animationNames.find(
    (n) => /idle|stand|breath/i.test(n) && !isMotionOrActionClip(n),
  );
  return idleMatch ?? null;
}
