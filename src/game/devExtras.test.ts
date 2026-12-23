import assert from 'node:assert/strict';
import test from 'node:test';
import { WORLD_SHADERS, isValidWorldShaderId, getWorldShaderById } from './visualPacks';
import {
  CHASSIS_PRESETS,
  computeChassisCollisionRadius,
  computeChassisWheelPositions,
  createChassisFromPreset,
  sanitizeChassisSpec,
} from './chassisCreator';
import {
  SKELETAL_MII_POSES,
  validateGlbHeader,
  sanitizeSkeletalMiiSpec,
  formatBytesCompact,
  mergeSkeletalMiiLists,
  packSkeletalMiisZip,
  unpackSkeletalMiisZip,
} from './skeletalMiiStore';
import { SKELETAL_PLAZA_DESTINATIONS } from './skeletalMiiBehavior';
import {
  FLIGHT_INTERIOR_MAX_Y,
  FLIGHT_PLAZA_MAX_Y,
  createInitialFlightState,
  getFlightHorizontalSpeed,
  handleSpaceTapForFlight,
  stepFlightVertical,
} from './flightController';

test('World shaders include Phong, Bliss, Viridescent, Lambert, and Wireframe', () => {
  const ids = WORLD_SHADERS.map((s) => s.id);
  for (const required of ['phong', 'bliss', 'viridescent', 'lambert', 'wireframe'] as const) {
    assert.equal(ids.includes(required), true, `Missing shader preset: ${required}`);
    assert.equal(isValidWorldShaderId(required), true);
  }
  assert.equal(getWorldShaderById('phong').materialMode, 'phong');
  assert.equal(getWorldShaderById('lambert').materialMode, 'lambert');
  assert.equal(getWorldShaderById('wireframe').materialMode, 'wireframe');
  assert.equal(getWorldShaderById('bliss').badge, 'Bliss Dream');
  assert.equal(getWorldShaderById('viridescent').badge, 'Viridescent');
});

test('Chassis Creator presets sanitize cleanly and compute 4/6 wheel positions', () => {
  assert.ok(CHASSIS_PRESETS.length >= 5);
  const sport = createChassisFromPreset(0);
  assert.equal(computeChassisWheelPositions(sport).length, 4);
  assert.ok(computeChassisCollisionRadius(sport) >= 1.15);

  const sixWheeler = sanitizeChassisSpec({
    name: '  Heavy 6x6  ',
    baseShape: 'pickup',
    wheelCount: 6,
    length: 99, // clamped to 7.2
    bodyColor: 'not-a-color', // fallback
  });
  assert.equal(sixWheeler.name, 'Heavy 6x6');
  assert.equal(sixWheeler.wheelCount, 6);
  assert.equal(sixWheeler.length, 7.2);
  assert.match(sixWheeler.bodyColor, /^#[0-9a-f]{6}$/);
  assert.equal(computeChassisWheelPositions(sixWheeler).length, 6);
});

test('Skeletal GLB validator accepts valid glTF v2 header and rejects invalid files', () => {
  // Valid 12-byte GLB header: magic 'glTF' (0x46546C67), version 2, length 12
  const valid = new Uint8Array(12);
  const view = new DataView(valid.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, 12, true);
  assert.equal(validateGlbHeader(valid).ok, true);
  assert.equal(validateGlbHeader(valid).version, 2);

  // Bad magic
  const bad = new Uint8Array(16).fill(1);
  assert.equal(validateGlbHeader(bad).ok, false);

  // Too small
  assert.equal(validateGlbHeader(new Uint8Array(4)).ok, false);

  // Metadata sanitization
  const clean = sanitizeSkeletalMiiSpec({
    id: 'My Rig #1',
    name: 'Josh Mii',
    boneCount: 18,
    scale: 50,
    hasSkeleton: true,
    boneNames: ['Hips', 'Spine', 'Head'],
  });
  assert.ok(clean);
  assert.equal(clean.scale, 4.0);
  assert.equal(clean.boneCount, 18);
  assert.equal(formatBytesCompact(2048), '2.0 KB');
});

test('Mii Flying toggles only on double-space when enabled and lands cleanly on ground', () => {
  let state = createInitialFlightState();

  // Disabled -> never toggles
  const disabledRes = handleSpaceTapForFlight(state, 1000, {
    enabled: false,
    isRiding: false,
    isPlaying: true,
  });
  assert.equal(disabledRes.toggled, false);
  assert.equal(disabledRes.nextState.isFlying, false);

  // First tap
  const tap1 = handleSpaceTapForFlight(state, 1000, {
    enabled: true,
    isRiding: false,
    isPlaying: true,
  });
  assert.equal(tap1.toggled, false);
  state = tap1.nextState;

  // Second tap within 320ms -> starts flying!
  const tap2 = handleSpaceTapForFlight(state, 1200, {
    enabled: true,
    isRiding: false,
    isPlaying: true,
  });
  assert.equal(tap2.toggled, true);
  assert.equal(tap2.nextState.isFlying, true);
  state = tap2.nextState;

  // 3rd tap immediately should NOT toggle back (double-tap consumed)
  const tap3 = handleSpaceTapForFlight(state, 1300, {
    enabled: true,
    isRiding: false,
    isPlaying: true,
  });
  assert.equal(tap3.toggled, false);
  assert.equal(tap3.nextState.isFlying, true);

  // Ascend & ceiling clamp
  const up = stepFlightVertical(0, {
    spaceHeld: true,
    shiftHeld: false,
    sprintHeld: true,
    y: FLIGHT_PLAZA_MAX_Y - 0.1,
    isInterior: false,
    dt: 0.1,
  });
  assert.equal(up.y, FLIGHT_PLAZA_MAX_Y);

  const interiorUp = stepFlightVertical(0, {
    spaceHeld: true,
    shiftHeld: false,
    sprintHeld: false,
    y: FLIGHT_INTERIOR_MAX_Y,
    isInterior: true,
    dt: 0.1,
  });
  assert.equal(interiorUp.y, FLIGHT_INTERIOR_MAX_Y);

  // Descend with Shift to ground -> lands cleanly
  const down = stepFlightVertical(-6, {
    spaceHeld: false,
    shiftHeld: true,
    sprintHeld: false,
    y: 0.05,
    isInterior: false,
    dt: 0.05,
  });
  assert.equal(down.y, 0);
  assert.equal(down.landed, true);

  assert.ok(getFlightHorizontalSpeed(true) > getFlightHorizontalSpeed(false));
});

import {
  createSkeletalMiiAgentState,
  resolveClipNameForSkeletalActivity,
  stepSkeletalMiiAgent,
} from './skeletalMiiBehavior';

test('Rigged GLB Mii defaults to wandering & auto animation and explores plaza autonomously', () => {
  const clean = sanitizeSkeletalMiiSpec({
    id: 'rig-wander-1',
    name: 'Wander Rig',
    x: 2,
    z: 4,
    hasSkeleton: true,
    boneCount: 14,
  });
  assert.ok(clean);
  assert.equal(clean.wanderEnabled, true);
  assert.equal(clean.behaviorMode, 'auto');
  assert.equal(clean.animationMode, 'auto');

  const agent = createSkeletalMiiAgentState({
    id: clean.id,
    x: 2,
    z: 4,
    yaw: 0,
    behaviorMode: 'auto',
    wanderEnabled: true,
  });
  // Force immediate movement leg toward a landmark
  agent.activity = 'walk';
  agent.targetX = 12;
  agent.targetZ = 4;
  agent.activityTimer = 5;

  const startX = agent.x;
  stepSkeletalMiiAgent(
    agent,
    { scale: 1.0, behaviorMode: 'auto', wanderEnabled: true, playSpeed: 1.0 },
    {
      dt: 0.1,
      elapsed: 1.0,
      playerX: -20,
      playerZ: -20,
      playerInPlaza: true,
      isNight: false,
      resolveMove: (x, z, dx, dz) => ({ x: x + dx, z: z + dz, collided: false }),
      random: () => 0.1,
    },
  );
  assert.ok(agent.x > startX, 'Rigged Mii should walk toward target');
  assert.ok(agent.speed > 0.5);

  // Obstacle collision recovery picks a new destination cleanly after 18 blocked steps
  agent.stuckCounter = 17;
  agent.targetX = 25;
  agent.targetZ = 25;
  stepSkeletalMiiAgent(
    agent,
    { scale: 1.0, behaviorMode: 'auto', wanderEnabled: true, playSpeed: 1.0 },
    {
      dt: 0.1,
      elapsed: 2.0,
      playerX: -20,
      playerZ: -20,
      playerInPlaza: true,
      isNight: false,
      resolveMove: (x, z) => ({ x, z, collided: true }),
      random: () => 0.25,
    },
  );
  assert.equal(agent.stuckCounter, 0);

  // Follow player mode steers toward player when far
  stepSkeletalMiiAgent(
    agent,
    { scale: 1.0, behaviorMode: 'follow', wanderEnabled: true, playSpeed: 1.0 },
    {
      dt: 0.1,
      elapsed: 3.0,
      playerX: 25,
      playerZ: 10,
      playerInPlaza: true,
      isNight: false,
      resolveMove: (x, z, dx, dz) => ({ x: x + dx, z: z + dz, collided: false }),
    },
  );
  assert.equal(agent.activity, 'follow_player');
  assert.ok(agent.speed > 0.5);

  // Forced dance mode sets dance & zero horizontal speed
  stepSkeletalMiiAgent(
    agent,
    { scale: 1.0, behaviorMode: 'dance', wanderEnabled: true, playSpeed: 1.0 },
    {
      dt: 0.1,
      elapsed: 4.0,
      playerX: 0,
      playerZ: 0,
      playerInPlaza: true,
      isNight: false,
      resolveMove: (x, z, dx, dz) => ({ x: x + dx, z: z + dz, collided: false }),
    },
  );
  assert.equal(agent.activity, 'dance');
  assert.equal(agent.speed, 0);
});

test('Skeletal clip resolver pairs .glb clips by activity or yields null for procedural rig', () => {
  const clips = ['Idle_Breathing', 'Walk_Cycle', 'Dance_Groove'];
  assert.equal(
    resolveClipNameForSkeletalActivity(clips, 'walk', 2.0, 'Idle_Breathing', 'auto'),
    'Walk_Cycle',
  );
  assert.equal(
    resolveClipNameForSkeletalActivity(clips, 'dance', 0, 'Walk_Cycle', 'auto'),
    'Dance_Groove',
  );
  // Unmatched activity ('sit') in auto mode falls back cleanly to procedural skeleton animator (null)
  assert.equal(
    resolveClipNameForSkeletalActivity(clips, 'sit', 0, 'Walk_Cycle', 'auto'),
    null,
  );
  // Explicit procedural always uses procedural rig
  assert.equal(
    resolveClipNameForSkeletalActivity(clips, 'walk', 2.0, 'Walk_Cycle', 'procedural'),
    null,
  );
  // Explicit clip mode honors pinned clip
  assert.equal(
    resolveClipNameForSkeletalActivity(clips, 'walk', 2.0, 'Dance_Groove', 'clip'),
    'Dance_Groove',
  );
});

import * as THREE from 'three';
import { createSkeletalMiiActor } from '../three/skeletalMiiLoader';

function buildTestHumanoidScene(mode: 'standard' | 'flipped' | 'tpose') {
  const root = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'Hips';
  hips.position.set(0, 0.85, 0);

  const chest = new THREE.Bone();
  chest.name = 'Chest';
  chest.position.set(0, 0.5, 0);
  hips.add(chest);

  const head = new THREE.Bone();
  head.name = 'Head';
  head.position.set(0, 0.35, 0);
  chest.add(head);

  const lSign = mode === 'flipped' ? -1 : 1;
  const leftArm = new THREE.Bone();
  leftArm.name = 'LeftArm';
  leftArm.position.set(0.28 * lSign, 0.08, 0);
  chest.add(leftArm);

  const rightArm = new THREE.Bone();
  rightArm.name = 'RightArm';
  rightArm.position.set(-0.28 * lSign, 0.08, 0);
  chest.add(rightArm);

  // Give bones child tip markers (same shape as real GLB limbs/forearms)
  const lTip = new THREE.Bone();
  lTip.name = 'LeftForeArm';
  const rTip = new THREE.Bone();
  rTip.name = 'RightForeArm';
  if (mode === 'tpose') {
    lTip.position.set(0.32 * lSign, 0, 0);
    rTip.position.set(-0.32 * lSign, 0, 0);
  } else {
    lTip.position.set(0, -0.32, 0);
    rTip.position.set(0, -0.32, 0);
  }
  leftArm.add(lTip);
  rightArm.add(rTip);

  const leftLeg = new THREE.Bone();
  leftLeg.name = 'LeftLeg';
  leftLeg.position.set(0.12 * lSign, -0.05, 0);
  hips.add(leftLeg);

  const rightLeg = new THREE.Bone();
  rightLeg.name = 'RightLeg';
  rightLeg.position.set(-0.12 * lSign, -0.05, 0);
  hips.add(rightLeg);

  const footMarker = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.8, 0.2));
  footMarker.position.set(0, -0.45, 0);
  leftLeg.add(footMarker);
  const headMarker = new THREE.Mesh(new THREE.SphereGeometry(0.2));
  head.add(headMarker);

  root.add(hips);
  return root;
}

test('Wave (Hello) and Jump keep both Left and Right hands outward and clearly visible on standard, flipped, and T-pose rigs', () => {
  for (const rigMode of ['standard', 'flipped', 'tpose'] as const) {
    const scene = buildTestHumanoidScene(rigMode);
    const actor = createSkeletalMiiActor(
      {
        scene,
        animations: [],
        hasSkeleton: true,
        boneCount: 9,
        boneNames: ['Hips', 'Chest', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftLeg', 'RightLeg'],
        mappedRoles: ['hips', 'chest', 'head', 'leftArm', 'rightArm', 'leftForeArm', 'rightForeArm', 'leftLeg', 'rightLeg'],
        animationNames: [],
        meshCount: 2,
      },
      { scale: 1, animationMode: 'procedural' },
    );

    const getTip = (name: string) => {
      actor.group.updateMatrixWorld(true);
      const obj = actor.group.getObjectByName(name);
      assert.ok(obj, `Missing ${name}`);
      return new THREE.Vector3().setFromMatrixPosition(obj.matrixWorld);
    };
    const expectedLSide = rigMode === 'flipped' ? -1 : 1;

    // 1. Test Jump pose (run 12 ticks to converge slerp)
    for (let i = 0; i < 12; i++) {
      actor.update(0.05, { elapsed: 0.35 + i * 0.02, activity: 'jump', speed: 0, animationMode: 'procedural' });
    }
    const chestJump = getTip('Chest');
    const lArmJump = getTip('LeftForeArm');
    const rArmJump = getTip('RightForeArm');

    // Left arm & hand must stay OUTSIDE torso on its own side (never cross into chest!) and raised high
    assert.ok(
      (lArmJump.x - chestJump.x) * expectedLSide > 0.25,
      `[${rigMode}] Jump LeftArm crossed/clipped inside torso! dx=${lArmJump.x - chestJump.x}`,
    );
    assert.ok(
      (rArmJump.x - chestJump.x) * -expectedLSide > 0.25,
      `[${rigMode}] Jump RightArm crossed/clipped inside torso! dx=${rArmJump.x - chestJump.x}`,
    );
    assert.ok(lArmJump.y > chestJump.y, `[${rigMode}] Jump LeftArm should be raised above chest`);
    assert.ok(rArmJump.y > chestJump.y, `[${rigMode}] Jump RightArm should be raised above chest`);

    // 2. Test Wave (Hello) pose
    for (let i = 0; i < 15; i++) {
      actor.update(0.05, { elapsed: 0.2 + i * 0.05, activity: 'wave', speed: 0, animationMode: 'procedural' });
    }
    const chestWave = getTip('Chest');
    const lArmWave = getTip('LeftForeArm');
    const rArmWave = getTip('RightForeArm');
    // Non-waving Left arm rests cleanly outside torso on its own side & downward
    assert.ok((lArmWave.x - chestWave.x) * expectedLSide > 0.2, `[${rigMode}] Wave LeftArm should stay outside torso`);
    assert.ok(lArmWave.y < chestWave.y, `[${rigMode}] Wave LeftArm should hang relaxed down`);
    // Waving Right arm is raised outward cleanly (not crossed behind torso!)
    assert.ok((rArmWave.x - chestWave.x) * -expectedLSide > 0.25, `[${rigMode}] Wave RightArm should stay on right side`);
    assert.ok(rArmWave.y > chestWave.y, `[${rigMode}] Wave RightArm should lift comfortably to wave`);

    actor.dispose();
  }
});

import { resolveMovement } from './worldData';

test('Multiple Rigged NPCs in follow mode collide solidly and keep clean space around player and each other', () => {
  // Spawn 3 Rigged NPCs very close to each other at (3.5, 6.5) while player stands at (0, 14)
  const specs = ['rig-a', 'rig-b', 'rig-c'].map((id) => ({
    id,
    x: 3.5,
    z: 6.5,
    yaw: 0,
    scale: 1.0,
    behaviorMode: 'follow' as const,
    wanderEnabled: true,
    playSpeed: 1.0,
  }));
  const agents = specs.map((s) => createSkeletalMiiAgentState(s));
  // Slight initial offset as worldBuilder does when spawning
  agents[1].x = 3.5;
  agents[1].z = 7.1;
  agents[2].x = 4.1;
  agents[2].z = 6.5;

  const playerX = 0;
  const playerZ = 14;

  // Step 45 frames (~3.6s)
  for (let tick = 0; tick < 45; tick++) {
    for (let i = 0; i < agents.length; i++) {
      const peers = agents
        .filter((_, j) => j !== i)
        .map((other) => ({ id: other.id, x: other.x, z: other.z, radius: 0.68 }));
      const dynamicObstacles = [
        ...peers.map((p) => ({ x: p.x, z: p.z, radius: p.radius })),
        { x: playerX, z: playerZ, radius: 0.6 },
      ];
      stepSkeletalMiiAgent(agents[i], specs[i], {
        dt: 0.08,
        elapsed: tick * 0.08,
        playerX,
        playerZ,
        playerInPlaza: true,
        isNight: false,
        peers,
        followIndex: i,
        followCount: agents.length,
        resolveMove: (x, z, dx, dz, radius) =>
          resolveMovement(x, z, dx, dz, 'plaza', radius, dynamicObstacles),
      });
    }
  }

  // Every pair of Rigged NPCs must maintain solid separation (>= 1.25m apart) AND space from player (>= 1.2m)
  for (let i = 0; i < agents.length; i++) {
    const dPlayer = Math.hypot(agents[i].x - playerX, agents[i].z - playerZ);
    assert.ok(dPlayer >= 1.2 && dPlayer <= 5.5, `Follower ${i} distance from player out of range: ${dPlayer}`);
    for (let j = i + 1; j < agents.length; j++) {
      const dPair = Math.hypot(agents[i].x - agents[j].x, agents[i].z - agents[j].z);
      assert.ok(
        dPair >= 1.25,
        `Followers ${i} & ${j} overlapped instead of giving space! dist=${dPair.toFixed(2)}m`,
      );
    }
  }
});

test('Standing Rigged NPCs never play walking pose or walk clip when speed is 0', () => {
  // Even when a GLB only has Walk_Cycle & Idle_Wave (no calm idle clip) and preferredClip is Walk_Cycle,
  // standing still (speed = 0) must NEVER pick Walk_Cycle!
  const sampleClips = ['Idle_Wave', 'Walk_Cycle'];
  assert.equal(
    resolveClipNameForSkeletalActivity(sampleClips, 'follow_player', 0, 'Walk_Cycle', 'auto'),
    null,
  );
  assert.equal(
    resolveClipNameForSkeletalActivity(sampleClips, 'walk', 0, 'Walk_Cycle', 'auto'),
    null,
  );
  assert.equal(
    resolveClipNameForSkeletalActivity(sampleClips, 'idle', 0, 'Walk_Cycle', 'auto'),
    null,
  );
  // Only when actively moving (speed > 0.18) should Walk_Cycle be selected
  assert.equal(
    resolveClipNameForSkeletalActivity(sampleClips, 'follow_player', 2.4, 'Idle_Wave', 'auto'),
    'Walk_Cycle',
  );

  // Verify 3D procedural pose keeps legs straight/standing (near-zero Z forward/back swing) when speed = 0
  const scene = buildTestHumanoidScene('standard');
  const actor = createSkeletalMiiActor(
    {
      scene,
      animations: [],
      hasSkeleton: true,
      boneCount: 9,
      boneNames: ['Hips', 'Chest', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftLeg', 'RightLeg'],
      mappedRoles: ['hips', 'chest', 'head', 'leftArm', 'rightArm', 'leftForeArm', 'rightForeArm', 'leftLeg', 'rightLeg'],
      animationNames: [],
      meshCount: 2,
    },
    { scale: 1, animationMode: 'procedural' },
  );

  for (let i = 0; i < 16; i++) {
    actor.update(0.05, { elapsed: 1.25 + i * 0.05, activity: 'follow_player', speed: 0, animationMode: 'procedural' });
  }
  actor.group.updateMatrixWorld(true);
  const leftLeg = actor.group.getObjectByName('LeftLeg')!;
  const rightLeg = actor.group.getObjectByName('RightLeg')!;
  // Neither leg should have tilted forward/back into a mid-stride walking split
  const lPos = new THREE.Vector3();
  const rPos = new THREE.Vector3();
  leftLeg.localToWorld(lPos.set(0, -0.5, 0));
  rightLeg.localToWorld(rPos.set(0, -0.5, 0));
  assert.ok(
    Math.abs(lPos.z - rPos.z) < 0.08,
    `Standing legs stayed in walking stride! legDZ=${Math.abs(lPos.z - rPos.z).toFixed(3)}`,
  );
  actor.dispose();
});

test('First spawned Rigged GLB Mii hides debug SkeletonHelper by default, cleans legacy saves, and Switch OST uses open hi-fi mastering', async () => {
  const firstRig = sanitizeSkeletalMiiSpec({
    id: 'first-rig-default',
    name: 'First Rigged Mii',
    hasSkeleton: true,
    boneCount: 9,
  });
  assert.ok(firstRig);
  assert.equal(firstRig.showSkeletonHelper, false);

  // Legacy saved spec with showSkeletonHelper: true but without skeletonHelperExplicit must auto-hide
  const legacyRig = sanitizeSkeletalMiiSpec({
    id: 'legacy-rig',
    name: 'Legacy Saved Mii',
    hasSkeleton: true,
    boneCount: 9,
    showSkeletonHelper: true,
  });
  assert.ok(legacyRig);
  assert.equal(legacyRig.showSkeletonHelper, false);

  // Explicitly toggled skeleton helper persists as true
  const explicitRig = sanitizeSkeletalMiiSpec({
    id: 'explicit-rig',
    name: 'Explicit Bones Mii',
    hasSkeleton: true,
    boneCount: 9,
    showSkeletonHelper: true,
    skeletonHelperExplicit: true,
  });
  assert.ok(explicitRig);
  assert.equal(explicitRig.showSkeletonHelper, true);
  assert.equal(explicitRig.skeletonHelperExplicit, true);

  // Lazy SkeletonHelper in 3D actor: null by default, constructed only when enabled
  const scene = buildTestHumanoidScene('standard');
  const actor = createSkeletalMiiActor(
    {
      scene,
      animations: [],
      hasSkeleton: true,
      boneCount: 9,
      boneNames: ['Hips', 'Chest', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftLeg', 'RightLeg'],
      mappedRoles: ['hips', 'chest', 'head', 'leftArm', 'rightArm', 'leftForeArm', 'rightForeArm', 'leftLeg', 'rightLeg'],
      animationNames: [],
      meshCount: 2,
    },
    { scale: 1, showSkeletonHelper: false },
  );
  const getHelper = (): THREE.SkeletonHelper | null => actor.skeletonHelper;
  assert.equal(getHelper(), null);
  actor.setShowSkeleton(true);
  const helperAfterOn = getHelper();
  assert.ok(helperAfterOn !== null && helperAfterOn.visible === true);
  actor.setShowSkeleton(false);
  assert.equal(getHelper(), null);
  actor.dispose();

  const { switchAudio } = await import('../audio/switchAudio');
  const info = switchAudio.getMasteringInfo();
  assert.ok(info.lowpassHz >= 12000, `OST lowpass bottleneck too low: ${info.lowpassHz} Hz`);
  assert.equal(info.hasStereoPingPong, true);
  assert.equal(info.hasHallReverb, true);
});

test('Any Rigged NPC supports changing between all 14 poses with clean finite 3D bone transforms', () => {
  assert.equal(SKELETAL_MII_POSES.length, 14);
  for (const pose of SKELETAL_MII_POSES) {
    const spec = sanitizeSkeletalMiiSpec({
      id: `pose-${pose.id}`,
      name: `Pose ${pose.id}`,
      hasSkeleton: true,
      boneCount: 9,
      behaviorMode: 'auto',
      pose: pose.id,
    });
    assert.ok(spec);
    assert.equal(spec.pose, pose.id);

    if (pose.id !== 'auto') {
      const agent = createSkeletalMiiAgentState(spec);
      stepSkeletalMiiAgent(agent, spec, {
        dt: 0.05,
        elapsed: 1.5,
        playerX: 0,
        playerZ: 6,
        playerInPlaza: true,
        isNight: false,
        resolveMove: (x, z, dx, dz) => ({ x: x + dx, z: z + dz, collided: false }),
      });
      assert.equal(agent.activity, pose.id);
      assert.equal(agent.speed, 0);
    }
  }

  for (const mode of ['standard', 'flipped', 'tpose'] as const) {
    const scene = buildTestHumanoidScene(mode);
    const actor = createSkeletalMiiActor(
      {
        scene,
        animations: [],
        hasSkeleton: true,
        boneCount: 9,
        boneNames: ['Hips', 'Chest', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftLeg', 'RightLeg'],
        mappedRoles: ['hips', 'chest', 'head', 'leftArm', 'rightArm', 'leftForeArm', 'rightForeArm', 'leftLeg', 'rightLeg'],
        animationNames: [],
        meshCount: 2,
      },
      { scale: 1, animationMode: 'procedural' },
    );

    for (const pose of SKELETAL_MII_POSES) {
      if (pose.id === 'auto') continue;
      actor.update(0.08, { elapsed: 2.0, activity: pose.id, speed: 0, animationMode: 'procedural' });
      actor.group.updateMatrixWorld(true);
      for (const boneName of ['Hips', 'Chest', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm']) {
        const bone = actor.group.getObjectByName(boneName)!;
        const p = new THREE.Vector3();
        bone.getWorldPosition(p);
        assert.ok(
          Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z),
          `Non-finite bone position for ${mode}/${pose.id}/${boneName}`,
        );
      }
    }
    actor.dispose();
  }
});

test('Rigged NPC steers smoothly around colliding walls/obstacles to reach doorway target', () => {
  const spec = sanitizeSkeletalMiiSpec({
    id: 'pathfinder-npc',
    name: 'Pathfinder Mii',
    hasSkeleton: true,
    boneCount: 9,
    x: 0,
    z: 13.5,
    behaviorMode: 'wander',
    wanderEnabled: true,
  })!;
  const agent = createSkeletalMiiAgentState(spec);
  agent.activity = 'walk';
  agent.targetX = 0;
  agent.targetZ = 6;
  agent.targetLabel = 'Test Entrance';
  agent.activityTimer = 18;

  // Solid wall blocking direct path between (0, 13.5) and (0, 6): x in [-2.6, 2.6], z in [9.4, 10.6]
  const resolveWallMove = (x: number, z: number, dx: number, dz: number, radius: number) => {
    const blocked = (cx: number, cz: number) =>
      cx >= -2.6 - radius && cx <= 2.6 + radius && cz >= 9.4 - radius && cz <= 10.6 + radius;

    let nx = x + dx;
    let nz = z + dz;
    let collided = false;
    if (blocked(nx, nz)) {
      collided = true;
      if (!blocked(nx, z)) {
        nz = z;
      } else if (!blocked(x, nz)) {
        nx = x;
      } else {
        nx = x;
        nz = z;
      }
    }
    return { x: nx, z: nz, collided };
  };

  let maxAbsX = 0;
  let reached = false;
  for (let tick = 0; tick < 120; tick++) {
    stepSkeletalMiiAgent(agent, spec, {
      dt: 0.08,
      elapsed: tick * 0.08,
      playerX: 12,
      playerZ: 12,
      playerInPlaza: true,
      isNight: false,
      resolveMove: resolveWallMove,
    });
    maxAbsX = Math.max(maxAbsX, Math.abs(agent.x));
    if (Math.hypot(agent.x - 0, agent.z - 6) <= 1.2) {
      reached = true;
      break;
    }
  }

  assert.ok(maxAbsX >= 2.2, `Expected NPC to steer sideways around wall corner (maxAbsX=${maxAbsX.toFixed(2)})`);
  assert.ok(agent.z < 9.0, `Expected NPC to clear behind the wall (z=${agent.z.toFixed(2)})`);
  assert.equal(reached, true, `Expected NPC to reach doorway target (0, 6), ended at (${agent.x.toFixed(2)}, ${agent.z.toFixed(2)})`);
});

test('Rigged NPC navigates around a wide plaza building collider to reach its entrance doorway', () => {
  // All plaza destinations sit cleanly outside colliders on walkable promenade/entrance spots
  for (const dest of SKELETAL_PLAZA_DESTINATIONS) {
    const check = resolveMovement(dest.x, dest.z, 0, 0, 'plaza', 0.68);
    assert.equal(
      check.collided,
      false,
      `Destination "${dest.label}" at (${dest.x}, ${dest.z}) overlaps a collider!`,
    );
  }

  // Spawn behind Mahigo Home (at x=-18, z=-24) and route around the entire building to Mahigo Home Doorway (-18, -9.8)
  const spec = sanitizeSkeletalMiiSpec({
    id: 'building-pathfinder',
    name: 'Doorway Finder',
    hasSkeleton: true,
    boneCount: 9,
    x: -18,
    z: -24,
    behaviorMode: 'wander',
    wanderEnabled: true,
  })!;
  const agent = createSkeletalMiiAgentState(spec);
  agent.activity = 'visit_landmark';
  agent.targetX = -18;
  agent.targetZ = -9.8;
  agent.targetLabel = 'Mahigo Home Doorway';
  agent.activityTimer = 30;

  let reachedDoor = false;
  for (let tick = 0; tick < 220; tick++) {
    stepSkeletalMiiAgent(agent, spec, {
      dt: 0.08,
      elapsed: tick * 0.08,
      playerX: 25,
      playerZ: 25,
      playerInPlaza: true,
      isNight: false,
      resolveMove: (x, z, dx, dz, radius) => resolveMovement(x, z, dx, dz, 'plaza', radius),
    });
    if (Math.hypot(agent.x - -18, agent.z - -9.8) <= 1.25) {
      reachedDoor = true;
      break;
    }
  }

  assert.equal(
    reachedDoor,
    true,
    `Expected NPC to find path around Mahigo Home to doorway (-18, -9.8), ended at (${agent.x.toFixed(2)}, ${agent.z.toFixed(2)})`,
  );
});

test('Approaching or interacting with a Rigged Mii pauses it in front of the player instead of walking away', () => {
  const spec = sanitizeSkeletalMiiSpec({
    id: 'approachable-mii',
    name: 'Friendly Rig',
    hasSkeleton: true,
    boneCount: 9,
    x: 0,
    z: 8,
    behaviorMode: 'auto',
    wanderEnabled: true,
  })!;
  const agent = createSkeletalMiiAgentState(spec);
  agent.activity = 'walk';
  agent.targetX = 20;
  agent.targetZ = 20;
  agent.greetCooldown = 8; // Even while greetCooldown > 0, coming close must pause the Mii!

  const startX = agent.x;
  const startZ = agent.z;

  for (let tick = 0; tick < 20; tick++) {
    stepSkeletalMiiAgent(agent, spec, {
      dt: 0.08,
      elapsed: tick * 0.08,
      playerX: 0,
      playerZ: 10.2,
      playerInPlaza: true,
      isNight: false,
      resolveMove: (x, z, dx, dz) => ({ x: x + dx, z: z + dz, collided: false }),
    });
  }
  assert.equal(agent.speed, 0);
  assert.ok(
    Math.hypot(agent.x - startX, agent.z - startZ) < 0.05,
    'Wandering Mii ran away while player approached within 3.5m!',
  );

  // While [E] modal is open, Mii freezes cleanly, turns toward player, and holds chosen pose
  agent.activity = 'dance';
  stepSkeletalMiiAgent(agent, { ...spec, pose: 'peace' }, {
    dt: 0.08,
    elapsed: 2.0,
    playerX: 2.2,
    playerZ: 8,
    playerInPlaza: true,
    isInteractingWithPlayer: true,
    isNight: false,
    resolveMove: (x, z, dx, dz) => ({ x: x + dx, z: z + dz, collided: false }),
  });
  assert.equal(agent.speed, 0);
  assert.equal(agent.activity, 'peace');
});

test('Hides stray LineSegments armature helpers from imported GLBs by default and enforces explicitPose over clips', () => {
  const scene = buildTestHumanoidScene('standard');
  const strayArmatureLines = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 1.5, 0),
    ]),
    new THREE.LineBasicMaterial({ color: 0x00ff88 }),
  );
  scene.add(strayArmatureLines);

  const clip = new THREE.AnimationClip('Idle_Wave', 1.0, [
    new THREE.QuaternionKeyframeTrack('RightArm.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
  ]);

  const actor = createSkeletalMiiActor(
    {
      scene,
      animations: [clip],
      hasSkeleton: true,
      boneCount: 9,
      boneNames: ['Hips', 'Chest', 'Head', 'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'LeftLeg', 'RightLeg'],
      mappedRoles: ['hips', 'chest', 'head', 'leftArm', 'rightArm', 'leftForeArm', 'rightForeArm', 'leftLeg', 'rightLeg'],
      animationNames: ['Idle_Wave'],
      meshCount: 2,
    },
    { scale: 1, animationMode: 'auto', showSkeletonHelper: false },
  );

  // Stray GLB LineSegments must be hidden unless user explicitly enables Bones
  let foundVisibleLine = false;
  actor.group.traverse((obj) => {
    if ((obj as THREE.LineSegments).isLineSegments && obj.visible) {
      foundVisibleLine = true;
    }
  });
  assert.equal(foundVisibleLine, false, 'Expected GLB armature lines to be hidden by default');

  actor.setShowSkeleton(true);
  let visibleAfterToggle = 0;
  actor.group.traverse((obj) => {
    if ((obj as THREE.LineSegments).isLineSegments && obj.visible) visibleAfterToggle++;
  });
  assert.ok(visibleAfterToggle >= 1);

  actor.setShowSkeleton(false);
  let visibleAfterOff = 0;
  actor.group.traverse((obj) => {
    if ((obj as THREE.LineSegments).isLineSegments && obj.visible) visibleAfterOff++;
  });
  assert.equal(visibleAfterOff, 0);

  // explicitPose bypasses matching GLB clips in auto mode so procedural poses always work
  actor.update(0.05, {
    elapsed: 1.0,
    activity: 'wave',
    speed: 0,
    animationMode: 'auto',
    explicitPose: true,
  });
  assert.equal(actor.activeModeLabel, 'Procedural Bones (wave)');
  actor.dispose();
});

test('Save All Rigged NPCs as .zip & Import .zip preserves specs and binary GLB buffers cleanly', async () => {
  const makeFakeGlb = (tagByte: number): ArrayBuffer => {
    const buf = new ArrayBuffer(32);
    const view = new DataView(buf);
    view.setUint32(0, 0x46546c67, true); // "glTF"
    view.setUint32(4, 2, true); // version 2
    view.setUint32(8, 32, true); // length
    new Uint8Array(buf)[12] = tagByte;
    return buf;
  };

  const memoryBlobs = new Map<string, ArrayBuffer>();
  memoryBlobs.set('rig-alpha', makeFakeGlb(0xaa));
  memoryBlobs.set('rig-beta', makeFakeGlb(0xbb));

  const specs = [
    sanitizeSkeletalMiiSpec({
      id: 'rig-alpha',
      name: 'Alpha Rig',
      pose: 'peace',
      hasSkeleton: true,
      boneCount: 9,
      sizeBytes: 32,
      showSkeletonHelper: false,
      skeletonHelperExplicit: true,
    })!,
    sanitizeSkeletalMiiSpec({
      id: 'rig-beta',
      name: 'Beta Rig',
      pose: 'dance',
      hasSkeleton: true,
      boneCount: 15,
      sizeBytes: 32,
      showSkeletonHelper: true,
      skeletonHelperExplicit: true,
    })!,
  ];

  const packed = await packSkeletalMiisZip(specs, async (id) => memoryBlobs.get(id) ?? null);
  assert.equal(packed.packedCount, 2);
  assert.equal(packed.skippedNames.length, 0);
  assert.ok(packed.zipBytes.length > 100);

  const restoredBlobs = new Map<string, ArrayBuffer>();
  const unpacked = await unpackSkeletalMiisZip(packed.zipBytes, async (id, buf) => {
    restoredBlobs.set(id, buf);
    return true;
  });

  assert.equal(unpacked.specs.length, 2);
  assert.equal(unpacked.specs[0].name, 'Alpha Rig');
  assert.equal(unpacked.specs[0].pose, 'peace');
  assert.equal(unpacked.specs[0].showSkeletonHelper, false);
  assert.equal(unpacked.specs[1].name, 'Beta Rig');
  assert.equal(unpacked.specs[1].pose, 'dance');
  assert.equal(unpacked.specs[1].showSkeletonHelper, true);

  assert.equal(new Uint8Array(restoredBlobs.get('rig-alpha')!)[12], 0xaa);
  assert.equal(new Uint8Array(restoredBlobs.get('rig-beta')!)[12], 0xbb);

  const merged = mergeSkeletalMiiLists([specs[0]], unpacked.specs);
  assert.equal(merged.length, 2);
});



