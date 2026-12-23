import type {
  CustomSkeletalMiiSpec,
  SkeletalMiiAnimationMode,
  SkeletalMiiBehaviorMode,
  SkeletalMiiPoseId,
} from './skeletalMiiStore';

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
}

export const SKELETAL_PLAZA_DESTINATIONS: readonly PlazaDestination[] = [
  { label: 'Central Fountain', x: 5.8, z: 4.5, quip: 'Watching the Mahigo Fountain!' },
  { label: 'Central Fountain West', x: -5.8, z: -2.5, quip: 'Cool fountain breeze!' },
  { label: 'Flight Terminal Entrance', x: 0, z: -5.8, quip: 'Checking international flights!' },
  { label: 'Mahigo Home Doorway', x: -24.5, z: -22.2, quip: 'Checking out Mahigo Home!' },
  { label: 'KFC Entrance', x: 14.5, z: -17.2, quip: 'Heading toward the KFC door!' },
  { label: 'Café Amazon Entrance', x: -13.5, z: -15.2, quip: 'Love this iced matcha vibe!' },
  { label: 'Kids Playground', x: -24.5, z: 22.5, quip: 'Heading to the Playground!' },
  { label: 'Star Cineplex Entrance', x: 25.5, z: 18.5, quip: 'Seeing what movie is playing!' },
  { label: 'Melody Music Café', x: 20.5, z: -21.5, quip: 'Listening to plaza jazz!' },
  { label: 'Mahigo Academy Door', x: -19.5, z: 11.5, quip: 'Visiting Mahigo Academy!' },
  { label: 'Bangabazar Market', x: 11.5, z: 23.5, quip: 'Browsing Bangabazar stalls!' },
  { label: 'Shwapno Mart Entrance', x: -10.5, z: 24.5, quip: 'Checking snack deals!' },
  { label: 'Capsule Hotel Entrance', x: 26.5, z: -9.5, quip: 'Passing NPC Apartments!' },
  { label: 'Promenade South', x: 0, z: 24.0, quip: 'Strolling down the avenue!' },
];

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
  playerZ: number;
  playerInPlaza: boolean;
  isNight: boolean;
  peers?: SkeletalPeerInfo[];
  followIndex?: number;
  followCount?: number;
  resolveMove: (x: number, z: number, dx: number, dz: number, radius: number) => {
    x: number;
    z: number;
    collided: boolean;
  };
  random?: () => number;
}

export function createSkeletalMiiAgentState(
  spec: Pick<CustomSkeletalMiiSpec, 'id' | 'x' | 'z' | 'yaw' | 'behaviorMode' | 'wanderEnabled'>,
): SkeletalMiiAgentState {
  const initialActivity: SkeletalNpcActivity =
    spec.behaviorMode === 'dance'
      ? 'dance'
      : spec.behaviorMode === 'wave'
        ? 'wave'
        : spec.behaviorMode === 'jump'
          ? 'jump'
          : spec.behaviorMode === 'sit'
            ? 'sit'
            : spec.behaviorMode === 'follow'
              ? 'follow_player'
              : spec.behaviorMode === 'stay' || !spec.wanderEnabled
                ? 'wave'
                : 'walk';

  const dest = SKELETAL_PLAZA_DESTINATIONS[0];
  return {
    id: spec.id,
    x: spec.x,
    y: 0,
    z: spec.z,
    yaw: spec.yaw,
    speed: 0,
    activity: initialActivity,
    activityTimer: 1.5,
    targetX: dest.x,
    targetZ: dest.z,
    targetLabel: dest.label,
    bubbleText: 'Hey! Exploring Mahigo Plaza!',
    bubbleTimer: 3.5,
    greetCooldown: 0,
    stuckCounter: 0,
    stepCount: 0,
    detourSide: 1,
    detourTimer: 0,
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
} {
  const directMag = Math.hypot(dirX, dirZ) || 1;
  const ndx = dirX / directMag;
  const ndz = dirZ / directMag;
  const probeLookahead = Math.max(step * 2.6, 0.8);

  // Check both immediate step and forward corridor so we don't oscillate in/out of walls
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

      // Smallest angle that yields an unobstructed corridor wins immediately!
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

  // Keep committed side while wrapping an obstacle; only test opposite side if no active detour or dead-end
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
    };
  }

  return {
    x: directRes.x,
    z: directRes.z,
    moved: directMoved,
    moveDirX: directRes.x - agent.x,
    moveDirZ: directRes.z - agent.z,
    blockedAll: true,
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
      // Even without steering, let resolveMove enforce circle colliders if overlapped
      const res = ctx.resolveMove(agent.x, agent.z, 0, 0, radius);
      agent.x = res.x;
      agent.z = res.z;
    }
  };

  // Explicit custom pose override (except while walking toward player in follow mode)
  if (explicitPose !== 'auto' && mode !== 'follow') {
    agent.activity = explicitPose;
    agent.speed = 0;
    nudgeApartIfCrowded();
    const distToPlayer = ctx.playerInPlaza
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
    const distToPlayer = ctx.playerInPlaza
      ? Math.hypot(ctx.playerX - agent.x, ctx.playerZ - agent.z)
      : 999;
    if (distToPlayer < 5.5) {
      const lookYaw = Math.atan2(ctx.playerX - agent.x, ctx.playerZ - agent.z);
      agent.yaw = turnToward(agent.yaw, lookYaw, dt, 4.5);
    }
    return;
  }

  // Follow Player mode with multi-NPC formation spacing & obstacle-detour pathfinding
  if (mode === 'follow') {
    agent.activity = explicitPose !== 'auto' ? explicitPose : 'follow_player';
    if (!ctx.playerInPlaza) {
      agent.speed = 0;
      nudgeApartIfCrowded();
      return;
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
      // Single follower keeps ~2.35m from player along current approach vector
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
      const followSpeed = (distToPlayer > 7.5 ? 4.4 : 3.05) * speedScale;
      const maxStep = Math.min(distToSlot, followSpeed * dt);
      const dirX = toSlotX / distToSlot + repulsion.rx * 1.35;
      const dirZ = toSlotZ / distToSlot + repulsion.rz * 1.35;
      const pathRes = moveWithObstaclePathfinding(
        agent,
        dirX,
        dirZ,
        maxStep,
        radius,
        ctx.resolveMove,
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

  // Stay mode OR wander disabled -> stay on spot and cycle friendly idle/wave/dance
  if (mode === 'stay' || !spec.wanderEnabled) {
    agent.speed = 0;
    nudgeApartIfCrowded();
    const distToPlayer = ctx.playerInPlaza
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

  // Auto / Wander mode: walk across Mahigo Plaza, visit landmarks, pause to dance/wave/jump/sit, greet player!
  const isWalkingState = agent.activity === 'walk' || agent.activity === 'visit_landmark';

  // Greet player when passing closely during pauses or walks
  if (ctx.playerInPlaza && agent.greetCooldown <= 0) {
    const pdx = ctx.playerX - agent.x;
    const pdz = ctx.playerZ - agent.z;
    const pDist = Math.hypot(pdx, pdz);
    if (pDist < 3.4) {
      agent.activity = 'wave';
      agent.activityTimer = 2.6;
      agent.speed = 0;
      nudgeApartIfCrowded();
      agent.yaw = turnToward(agent.yaw, Math.atan2(pdx, pdz), dt, 10);
      agent.bubbleText = 'Hi there! Press [E] to command me! 👋';
      agent.bubbleTimer = 3.2;
      agent.greetCooldown = 14;
      return;
    }
  }

  if (isWalkingState) {
    const dx = agent.targetX - agent.x;
    const dz = agent.targetZ - agent.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 1.1) {
      // Arrived! Pick a fun plaza activity
      agent.speed = 0;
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
    const step = Math.min(dist, walkSpeed * dt);
    const steerX = dx / dist + repulsion.rx * 1.25;
    const steerZ = dz / dist + repulsion.rz * 1.25;
    const pathRes = moveWithObstaclePathfinding(
      agent,
      steerX,
      steerZ,
      step,
      radius,
      ctx.resolveMove,
    );

    if (pathRes.blockedAll || pathRes.moved < step * 0.18) {
      agent.stuckCounter += 1;
      if (agent.stuckCounter >= 3) {
        const alt = pickNextPlazaDestination(agent, rand);
        agent.targetX = alt.x;
        agent.targetZ = alt.z;
        agent.targetLabel = alt.label;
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
      // Take a spontaneous activity break mid-stroll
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

  // Gently look toward player if standing nearby while waving/idling
  if (ctx.playerInPlaza && (agent.activity === 'wave' || agent.activity === 'idle')) {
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
    agent.activity = nextDest.label === 'Open Promenade' ? 'walk' : 'visit_landmark';
    agent.activityTimer = 7.0 + rand() * 5.0;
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
