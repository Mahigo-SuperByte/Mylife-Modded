import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {
  validateGlbHeader,
  type SkeletalMiiAnimationMode,
} from '../game/skeletalMiiStore';
import {
  resolveClipNameForSkeletalActivity,
  type SkeletalNpcActivity,
} from '../game/skeletalMiiBehavior';

export type HumanoidBoneRole =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'leftShoulder'
  | 'rightShoulder'
  | 'leftArm'
  | 'rightArm'
  | 'leftForeArm'
  | 'rightForeArm'
  | 'leftLeg'
  | 'rightLeg'
  | 'leftShin'
  | 'rightShin';

export interface ParsedSkeletalMiiGlb {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
  hasSkeleton: boolean;
  boneCount: number;
  boneNames: string[];
  mappedRoles: HumanoidBoneRole[];
  animationNames: string[];
  meshCount: number;
}

const loader = new GLTFLoader();

function normBoneToken(name: string): string {
  return name
    .toLowerCase()
    .replace(/^mixamorig[:_]?/, '')
    .replace(/^bip0?\d*[_:\s]?/, '')
    .replace(/[^a-z0-9]/g, '');
}

function detectBoneRole(name: string): HumanoidBoneRole | null {
  const rawLower = name.toLowerCase();
  const tok = normBoneToken(name);
  if (!tok) return null;

  const isLeft =
    /(left|arm_l|leg_l|thigh_l|shin_l|calf_l|foot_l|hand_l|shoulder_l|\.l$|_l$|^l_)/.test(
      rawLower,
    ) || tok.startsWith('left');
  const isRight =
    /(right|arm_r|leg_r|thigh_r|shin_r|calf_r|foot_r|hand_r|shoulder_r|\.r$|_r$|^r_)/.test(
      rawLower,
    ) || tok.startsWith('right');

  if (/^(hips?|pelvis|rootbone|root)$/.test(tok) || tok.endsWith('hips') || tok.endsWith('pelvis')) {
    return 'hips';
  }
  if (/^(chest|upperchest|spine2|spine02|torso_upper)$/.test(tok) || tok.includes('upperchest')) {
    return 'chest';
  }
  if (/^(spine|spine1|spine01|torso|waist|abdomen)$/.test(tok)) {
    return 'spine';
  }
  if (/^neck/.test(tok)) {
    return 'neck';
  }
  if (/^head/.test(tok) && !tok.includes('end') && !tok.includes('top')) {
    return 'head';
  }

  if (isLeft && /(shoulder|clavicle)/.test(tok)) return 'leftShoulder';
  if (isRight && /(shoulder|clavicle)/.test(tok)) return 'rightShoulder';

  if (isLeft && /(forearm|lowerarm|elbow)/.test(tok)) return 'leftForeArm';
  if (isRight && /(forearm|lowerarm|elbow)/.test(tok)) return 'rightForeArm';

  if (isLeft && /(upperarm|arm|shoulder)/.test(tok) && !/(forearm|lowerarm|hand|finger)/.test(tok)) {
    return 'leftArm';
  }
  if (isRight && /(upperarm|arm|shoulder)/.test(tok) && !/(forearm|lowerarm|hand|finger)/.test(tok)) {
    return 'rightArm';
  }

  if (isLeft && /(shin|calf|lowerleg|knee)/.test(tok)) return 'leftShin';
  if (isRight && /(shin|calf|lowerleg|knee)/.test(tok)) return 'rightShin';

  if (isLeft && /(upleg|upperleg|thigh|leg)/.test(tok) && !/(lower|shin|calf|foot|toe)/.test(tok)) {
    return 'leftLeg';
  }
  if (isRight && /(upleg|upperleg|thigh|leg)/.test(tok) && !/(lower|shin|calf|foot|toe)/.test(tok)) {
    return 'rightLeg';
  }

  return null;
}

export function mapHumanoidBones(root: THREE.Object3D): Map<HumanoidBoneRole, THREE.Object3D> {
  const mapped = new Map<HumanoidBoneRole, THREE.Object3D>();
  const allBones: THREE.Object3D[] = [];

  root.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      allBones.push(obj);
    } else if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh;
      sm.skeleton?.bones.forEach((b) => {
        if (!allBones.includes(b)) allBones.push(b);
      });
    }
  });

  // Fallback: some GLBs export animated nodes as plain Object3D/Group instead of Bone
  if (allBones.length === 0) {
    root.traverse((obj) => {
      if (obj !== root && obj.name) allBones.push(obj);
    });
  }

  for (const obj of allBones) {
    const role = detectBoneRole(obj.name || '');
    if (role && !mapped.has(role)) {
      mapped.set(role, obj);
    }
  }
  return mapped;
}

/**
 * Rewrites clip track target node names when Blender/Mixamo exporters prefix,
 * sanitize, or path-qualify bone names differently from SkeletonUtils.clone nodes.
 */
function repairClipsForClonedRoot(
  clips: THREE.AnimationClip[],
  root: THREE.Object3D,
): { clips: THREE.AnimationClip[]; boundTrackCount: number } {
  const exactMap = new Map<string, string>();
  const lowerMap = new Map<string, string>();
  const sanitizedMap = new Map<string, string>();
  const alphaMap = new Map<string, string>();

  root.traverse((obj) => {
    if (!obj.name) return;
    if (!exactMap.has(obj.name)) exactMap.set(obj.name, obj.name);
    const low = obj.name.toLowerCase();
    if (!lowerMap.has(low)) lowerMap.set(low, obj.name);
    const san = THREE.PropertyBinding.sanitizeNodeName(obj.name);
    if (!sanitizedMap.has(san)) sanitizedMap.set(san, obj.name);
    const alpha = normBoneToken(obj.name);
    if (alpha && !alphaMap.has(alpha)) alphaMap.set(alpha, obj.name);
  });

  let boundTrackCount = 0;
  const repairedClips = clips.map((clip) => {
    const cloned = clip.clone();
    cloned.tracks = cloned.tracks.map((track) => {
      const dotIdx = track.name.lastIndexOf('.');
      if (dotIdx <= 0) return track;
      const rawTarget = track.name.slice(0, dotIdx);
      const propSuffix = track.name.slice(dotIdx);

      // Handle nested slash paths like "Armature/Hips.quaternion"
      const lastSeg = rawTarget.includes('/') ? rawTarget.split('/').pop()! : rawTarget;
      const sanTarget = THREE.PropertyBinding.sanitizeNodeName(lastSeg);
      const alphaTarget = normBoneToken(lastSeg);

      const resolvedName =
        exactMap.get(lastSeg) ??
        sanitizedMap.get(sanTarget) ??
        lowerMap.get(lastSeg.toLowerCase()) ??
        (alphaTarget ? alphaMap.get(alphaTarget) : undefined);

      if (resolvedName) {
        boundTrackCount++;
        if (resolvedName !== rawTarget) {
          const nextTrack = track.clone();
          nextTrack.name = `${resolvedName}${propSuffix}`;
          return nextTrack;
        }
      }
      return track;
    });
    return cloned;
  });

  return { clips: repairedClips, boundTrackCount };
}

/**
 * Parses a binary .glb ArrayBuffer into a Three.js scene + skeleton metadata.
 */
export async function parseSkeletalMiiGlb(buffer: ArrayBuffer): Promise<ParsedSkeletalMiiGlb> {
  const bytes = new Uint8Array(buffer);
  const check = validateGlbHeader(bytes);
  if (!check.ok) {
    throw new Error(check.error || 'Invalid GLB file.');
  }

  const gltf = await new Promise<{
    scene: THREE.Group;
    animations: THREE.AnimationClip[];
  }>((resolve, reject) => {
    loader.parse(
      buffer.slice(0),
      '',
      (result) => resolve(result),
      (err) => reject(err instanceof Error ? err : new Error(String(err))),
    );
  });

  const root = gltf.scene;
  const boneNameSet = new Set<string>();
  let meshCount = 0;
  let hasSkinnedMesh = false;

  root.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      hasSkinnedMesh = true;
      meshCount++;
      const sm = obj as THREE.SkinnedMesh;
      sm.skeleton?.bones.forEach((b, idx) => {
        boneNameSet.add(b.name || `Bone_${idx}`);
      });
    } else if ((obj as THREE.Mesh).isMesh) {
      meshCount++;
    } else if ((obj as THREE.Bone).isBone) {
      boneNameSet.add(obj.name || `Bone_${boneNameSet.size}`);
    }
  });

  const boneNames = Array.from(boneNameSet);
  const mapped = mapHumanoidBones(root);
  const mappedRoles = Array.from(mapped.keys());
  const animationNames = gltf.animations.map((a, i) => a.name || `Anim_${i}`);

  return {
    scene: root,
    animations: gltf.animations,
    hasSkeleton: hasSkinnedMesh || boneNames.length > 0,
    boneCount: boneNames.length,
    boneNames,
    mappedRoles,
    animationNames,
    meshCount,
  };
}

export interface SkeletalMiiActorHandle {
  group: THREE.Group;
  modelRoot: THREE.Object3D;
  mixer: THREE.AnimationMixer | null;
  skeletonHelper: THREE.SkeletonHelper | null;
  mappedRoles: HumanoidBoneRole[];
  boundTrackCount: number;
  activeModeLabel: string;
  setAnimation: (clipName: string, speed?: number, animationMode?: SkeletalMiiAnimationMode) => void;
  setShowSkeleton: (visible: boolean) => void;
  update: (
    dt: number,
    opts?: {
      elapsed?: number;
      activity?: SkeletalNpcActivity;
      speed?: number;
      playSpeed?: number;
      animationMode?: SkeletalMiiAnimationMode;
      preferredClip?: string;
      explicitPose?: boolean;
      isFlying?: boolean;
    },
  ) => void;
  dispose: () => void;
}

const _qOffset = new THREE.Quaternion();
const _qTarget = new THREE.Quaternion();
const _qModelDelta = new THREE.Quaternion();
const _qParentInv = new THREE.Quaternion();
const _qParentCurr = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _vecB = new THREE.Vector3();
const _vecTarget = new THREE.Vector3();

interface BoneKinematicsInfo {
  bone: THREE.Object3D;
  restLocalQuat: THREE.Quaternion;
  restWorldQuat: THREE.Quaternion;
  parentRestWorldQuat: THREE.Quaternion;
  restDirModel: THREE.Vector3;
  sideSign: 1 | -1;
}

function computeQuaternionFromUnitVectorsSafe(
  from: THREE.Vector3,
  to: THREE.Vector3,
  fallbackAxis: THREE.Vector3,
  out: THREE.Quaternion,
): THREE.Quaternion {
  const dot = from.dot(to);
  if (dot < -0.999) {
    return out.setFromAxisAngle(fallbackAxis, Math.PI);
  }
  return out.setFromUnitVectors(from, to);
}

function measureSkinnedVertexCentroidForBone(
  model: THREE.Object3D,
  targetBone: THREE.Object3D,
  out: THREE.Vector3,
): boolean {
  const accum = new THREE.Vector3();
  let weightSum = 0;
  const v = new THREE.Vector3();

  model.traverse((obj) => {
    const sm = obj as THREE.SkinnedMesh;
    if (!sm.isSkinnedMesh || !sm.skeleton || !sm.geometry) return;
    const boneIdx = sm.skeleton.bones.indexOf(targetBone as THREE.Bone);
    if (boneIdx < 0) return;

    const posAttr = sm.geometry.getAttribute('position');
    const idxAttr = sm.geometry.getAttribute('skinIndex');
    const wgtAttr = sm.geometry.getAttribute('skinWeight');
    if (!posAttr || !idxAttr || !wgtAttr) return;

    for (let i = 0; i < posAttr.count; i++) {
      let matchedWeight = 0;
      for (let k = 0; k < 4; k++) {
        const bi =
          k === 0
            ? idxAttr.getX(i)
            : k === 1
              ? idxAttr.getY(i)
              : k === 2
                ? idxAttr.getZ(i)
                : idxAttr.getW(i);
        if (bi === boneIdx) {
          const bw =
            k === 0
              ? wgtAttr.getX(i)
              : k === 1
                ? wgtAttr.getY(i)
                : k === 2
                  ? wgtAttr.getZ(i)
                  : wgtAttr.getW(i);
          matchedWeight += bw;
        }
      }
      if (matchedWeight > 0.35) {
        v.fromBufferAttribute(posAttr, i).applyMatrix4(sm.matrixWorld);
        accum.addScaledVector(v, matchedWeight);
        weightSum += matchedWeight;
      }
    }
  });

  if (weightSum <= 0.001) return false;
  out.copy(accum).divideScalar(weightSum);
  return true;
}

function measureBoneRestDirection(
  model: THREE.Object3D,
  bone: THREE.Object3D,
  role: HumanoidBoneRole,
): THREE.Vector3 {
  const bonePos = new THREE.Vector3();
  bone.getWorldPosition(bonePos);

  // 1. Prefer direct child bones (e.g. LeftArm -> LeftForeArm) or attached child meshes
  let bestChildOffset = 0;
  const bestDir = new THREE.Vector3();
  const childPos = new THREE.Vector3();
  const childBox = new THREE.Box3();

  for (const child of bone.children) {
    if ((child as THREE.Bone).isBone) {
      child.getWorldPosition(childPos);
      const dist = childPos.distanceTo(bonePos);
      if (dist > bestChildOffset) {
        bestChildOffset = dist;
        bestDir.subVectors(childPos, bonePos).normalize();
      }
    } else if ((child as THREE.Mesh).isMesh) {
      childBox.setFromObject(child);
      if (!childBox.isEmpty()) {
        childBox.getCenter(childPos);
        const dist = childPos.distanceTo(bonePos);
        if (dist > bestChildOffset) {
          bestChildOffset = dist;
          bestDir.subVectors(childPos, bonePos).normalize();
        }
      }
    }
  }
  if (bestChildOffset > 0.015) {
    return bestDir;
  }

  // 2. Fallback: weighted SkinnedMesh vertices driven by this bone
  const centroid = new THREE.Vector3();
  if (measureSkinnedVertexCentroidForBone(model, bone, centroid)) {
    const dist = centroid.distanceTo(bonePos);
    if (dist > 0.02) {
      return centroid.sub(bonePos).normalize();
    }
  }

  // 3. Safe anatomical default
  if (role === 'hips' || role === 'spine' || role === 'chest' || role === 'neck' || role === 'head') {
    return new THREE.Vector3(0, 1, 0);
  }
  return new THREE.Vector3(0, -1, 0);
}

/**
 * Instantiates a ground-aligned, animated skeletal GLB Mii ready for placement in the 3D plaza.
 * Supports BOTH embedded .glb AnimationClips AND automatic procedural skeleton animation
 * across Mixamo, Blender, VRM, ReadyPlayerMe, and Mahigo Sample rigs.
 */
export function createSkeletalMiiActor(
  parsed: ParsedSkeletalMiiGlb,
  options: {
    scale: number;
    animationName?: string;
    animationMode?: SkeletalMiiAnimationMode;
    playSpeed?: number;
    showSkeletonHelper?: boolean;
  },
): SkeletalMiiActorHandle {
  const container = new THREE.Group();
  const model = SkeletonUtils.clone(parsed.scene);

  // Measure bounds & normalize height around ~1.72m if oversized/undersized
  model.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  rawBox.getSize(size);
  const autoNorm = size.y > 0.05 ? Math.max(0.05, Math.min(20, 1.72 / size.y)) : 1.0;
  const finalScale = autoNorm * options.scale;
  model.scale.setScalar(finalScale);

  // Ground feet accurately on y = 0
  model.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(model);
  const baseModelY = Number.isFinite(scaledBox.min.y) ? -scaledBox.min.y : 0;
  model.position.y = baseModelY;
  model.updateMatrixWorld(true);

  const embeddedDebugLines: THREE.Object3D[] = [];
  model.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
      // Prevent SkinnedMesh culling/freeze when limbs animate or move around plaza
      m.frustumCulled = false;
    } else if (
      (obj as THREE.Line).isLine ||
      (obj as THREE.LineSegments).isLineSegments ||
      (obj as THREE.Points).isPoints
    ) {
      // Some Blender/external GLB exports embed armature wireframe LineSegments; hide unless Bones is explicitly enabled
      embeddedDebugLines.push(obj);
      obj.visible = Boolean(options.showSkeletonHelper);
    }
  });

  container.add(model);

  // Capture humanoid bones & geometry-aware rest kinematics BEFORE starting mixer
  const boneMap = mapHumanoidBones(model);
  const mappedRoles = Array.from(boneMap.keys());
  const hipsBone = boneMap.get('hips') ?? null;
  const chestBone = boneMap.get('chest') ?? boneMap.get('spine') ?? hipsBone;
  const chestCenterWorld = new THREE.Vector3();
  if (chestBone) {
    chestBone.getWorldPosition(chestCenterWorld);
  } else {
    scaledBox.getCenter(chestCenterWorld);
  }

  const boneKinematics = new Map<HumanoidBoneRole, BoneKinematicsInfo>();
  for (const [role, bone] of boneMap.entries()) {
    const restWorldQuat = new THREE.Quaternion();
    bone.getWorldQuaternion(restWorldQuat);

    const parentRestWorldQuat = new THREE.Quaternion();
    if (bone.parent) {
      bone.parent.getWorldQuaternion(parentRestWorldQuat);
    }

    const boneWorldPos = new THREE.Vector3();
    bone.getWorldPosition(boneWorldPos);
    const dxFromCenter = boneWorldPos.x - chestCenterWorld.x;
    const sideSign: 1 | -1 =
      Math.abs(dxFromCenter) > 0.02
        ? dxFromCenter >= 0
          ? 1
          : -1
        : role.startsWith('left')
          ? 1
          : -1;

    const restDirModel = measureBoneRestDirection(model, bone, role);

    boneKinematics.set(role, {
      bone,
      restLocalQuat: bone.quaternion.clone(),
      restWorldQuat,
      parentRestWorldQuat,
      restDirModel,
      sideSign,
    });
  }

  const hipsRestPos = hipsBone ? hipsBone.position.clone() : null;
  const baseModelPos = model.position.clone();

  let skeletonHelper: THREE.SkeletonHelper | null = null;
  const syncSkeletonHelper = (visible: boolean) => {
    for (const lineObj of embeddedDebugLines) {
      lineObj.visible = visible;
    }
    if (visible) {
      if (!skeletonHelper && parsed.hasSkeleton) {
        skeletonHelper = new THREE.SkeletonHelper(model);
        container.add(skeletonHelper);
      }
      if (skeletonHelper) skeletonHelper.visible = true;
    } else if (skeletonHelper) {
      skeletonHelper.visible = false;
      container.remove(skeletonHelper);
      skeletonHelper.dispose();
      skeletonHelper = null;
    }
  };
  if (options.showSkeletonHelper) {
    syncSkeletonHelper(true);
  }

  const { clips: repairedClips, boundTrackCount } = repairClipsForClonedRoot(
    parsed.animations,
    model,
  );

  let mixer: THREE.AnimationMixer | null = null;
  let currentAction: THREE.AnimationAction | null = null;
  let currentClipName: string | null = null;
  let playSpeed = options.playSpeed ?? 1.0;
  let animMode: SkeletalMiiAnimationMode = options.animationMode ?? 'auto';
  let preferredClip = options.animationName ?? '';
  let localElapsed = 0;

  if (repairedClips.length > 0) {
    mixer = new THREE.AnimationMixer(model);
  }

  const playClipByName = (clipName: string) => {
    if (!mixer || repairedClips.length === 0) return false;
    const clip = repairedClips.find((a) => a.name === clipName) ?? repairedClips[0];
    if (!clip) return false;
    if (currentClipName === clip.name && currentAction && currentAction.isRunning()) {
      return true;
    }
    const nextAction = mixer.clipAction(clip);
    if (currentAction && currentAction !== nextAction) {
      currentAction.fadeOut(0.18);
    }
    nextAction.enabled = true;
    nextAction.reset();
    nextAction.timeScale = 1.0; // playSpeed is applied once in mixer.update(dt * playSpeed)
    nextAction.fadeIn(0.18);
    nextAction.play();
    currentAction = nextAction;
    currentClipName = clip.name;
    return true;
  };

  const stopClipToProcedural = () => {
    if (currentAction) {
      currentAction.stop();
      currentAction.enabled = false;
      currentAction = null;
    }
    currentClipName = null;
  };

  /** Applies a model-space Euler rotation cleanly regardless of exporter bone roll. */
  const applyModelSpaceDelta = (
    role: HumanoidBoneRole,
    rx: number,
    ry: number,
    rz: number,
    blend: number,
  ) => {
    const info = boneKinematics.get(role);
    if (!info) return;
    _euler.set(rx, ry, rz, 'YXZ');
    _qModelDelta.setFromEuler(_euler);
    _qParentInv.copy(info.parentRestWorldQuat).invert();
    // parentRest^-1 * R_model * parentRest * restLocal
    _qTarget
      .copy(_qParentInv)
      .multiply(_qModelDelta)
      .multiply(info.parentRestWorldQuat)
      .multiply(info.restLocalQuat);
    info.bone.quaternion.slerp(_qTarget, blend);
  };

  /**
   * Aims a limb bone toward a desired character/model-space unit direction vector,
   * automatically adapting to T-pose, A-pose, I-pose, and left/right shoulder side!
   */
  const aimLimbBone = (
    role: HumanoidBoneRole,
    dirX: number,
    dirY: number,
    dirZ: number,
    blend: number,
    useLiveParent = false,
  ) => {
    const info = boneKinematics.get(role);
    if (!info) return;
    _vecTarget.set(dirX, dirY, dirZ);
    if (_vecTarget.lengthSq() < 1e-6) return;
    _vecTarget.normalize();

    _vecB.set(0, 0, 1); // safe fallback rotation axis in model space
    computeQuaternionFromUnitVectorsSafe(info.restDirModel, _vecTarget, _vecB, _qModelDelta);

    if (useLiveParent && info.bone.parent) {
      info.bone.parent.updateWorldMatrix(true, false);
      info.bone.parent.getWorldQuaternion(_qParentCurr);
      _qParentInv.copy(_qParentCurr).invert();
      _qTarget
        .copy(_qParentInv)
        .multiply(_qModelDelta)
        .multiply(info.restWorldQuat);
    } else {
      _qParentInv.copy(info.parentRestWorldQuat).invert();
      _qTarget
        .copy(_qParentInv)
        .multiply(_qModelDelta)
        .multiply(info.parentRestWorldQuat)
        .multiply(info.restLocalQuat);
    }
    info.bone.quaternion.slerp(_qTarget, blend);
  };

  const sideOf = (role: HumanoidBoneRole, fallback: 1 | -1): 1 | -1 =>
    boneKinematics.get(role)?.sideSign ?? fallback;

  const driveProceduralPose = (
    activity: SkeletalNpcActivity,
    t: number,
    dt: number,
    moveSpeed: number,
    isFlying = false,
  ) => {
    const blend = Math.min(1, Math.max(0.22, dt * 12));
    const speedFactor = Math.max(0.75, Math.min(1.6, moveSpeed / 2.2 || 1));

    const lSide = sideOf('leftArm', 1);
    const rSide = sideOf('rightArm', -1);
    const llSide = sideOf('leftLeg', 1);
    const rlSide = sideOf('rightLeg', -1);
    const hasLeftFore = boneKinematics.has('leftForeArm');
    const hasRightFore = boneKinematics.has('rightForeArm');

    let modelOffsetY = 0;
    let modelTiltX = 0;
    let modelTiltZ = 0;

    let hipsRx = 0;
    let hipsRy = 0;
    let hipsRz = 0;
    let spineRx = 0;
    let spineRy = 0;
    let spineRz = 0;
    let chestRx = 0;
    let chestRy = 0;
    let headRx = 0;
    let headRy = 0;
    let headRz = 0;
    let hipsBob = 0;

    // Default relaxed anatomical limb directions in character model space (+Y up, +Z forward)
    let lArmVec: [number, number, number] = [0.16 * lSide, -0.98, 0.06];
    let rArmVec: [number, number, number] = [0.16 * rSide, -0.98, 0.06];
    let lForeVec: [number, number, number] = [0.14 * lSide, -0.96, 0.16];
    let rForeVec: [number, number, number] = [0.14 * rSide, -0.96, 0.16];
    let lLegVec: [number, number, number] = [0.05 * llSide, -0.99, 0.03];
    let rLegVec: [number, number, number] = [0.05 * rlSide, -0.99, 0.03];
    let lShinVec: [number, number, number] = [0.04 * llSide, -0.99, 0.02];
    let rShinVec: [number, number, number] = [0.04 * rlSide, -0.99, 0.02];

    if (isFlying) {
      // Graceful flying posture: limbs streamlined, legs trailing back, spine forward
      const flightWave = Math.sin(t * 3.4) * 0.08;
      spineRx = 0.24;
      headRx = -0.22;
      lArmVec = [0.32 * lSide, -0.68, -0.65 + flightWave];
      rArmVec = [0.32 * rSide, -0.68, -0.65 - flightWave];
      lForeVec = hasLeftFore ? [0.26 * lSide, -0.7, -0.68] : lArmVec;
      rForeVec = hasRightFore ? [0.26 * rSide, -0.7, -0.68] : rArmVec;
      lLegVec = [0.08 * llSide, -0.85, -0.52];
      rLegVec = [0.08 * rlSide, -0.85, -0.52];
      lShinVec = [0.06 * llSide, -0.92, -0.38];
      rShinVec = [0.06 * rlSide, -0.92, -0.38];
      hipsBob = Math.sin(t * 3.0) * 0.05;
      modelTiltX = 0.28;
    } else if (
      (activity === 'walk' ||
        activity === 'visit_landmark' ||
        activity === 'follow_player') &&
      moveSpeed > 0.18
    ) {
      const cyc = t * 6.8 * speedFactor;
      const legA = Math.sin(cyc) * 0.52;
      const armA = -Math.sin(cyc) * 0.44;
      const bounce = Math.abs(Math.sin(cyc));

      lLegVec = [0.05 * llSide, -Math.cos(legA), Math.sin(legA)];
      rLegVec = [0.05 * rlSide, -Math.cos(-legA), Math.sin(-legA)];
      lShinVec = [
        0.04 * llSide,
        -Math.cos(legA - Math.max(0, -legA) * 0.55),
        Math.sin(legA - Math.max(0, -legA) * 0.55),
      ];
      rShinVec = [
        0.04 * rlSide,
        -Math.cos(-legA - Math.max(0, legA) * 0.55),
        Math.sin(-legA - Math.max(0, legA) * 0.55),
      ];

      lArmVec = [0.18 * lSide, -Math.cos(armA), Math.sin(armA)];
      rArmVec = [0.18 * rSide, -Math.cos(-armA), Math.sin(-armA)];
      lForeVec = [0.15 * lSide, -Math.cos(armA + 0.28), Math.sin(armA + 0.28)];
      rForeVec = [0.15 * rSide, -Math.cos(-armA + 0.28), Math.sin(-armA + 0.28)];

      hipsRy = Math.cos(cyc) * 0.08;
      spineRy = -Math.cos(cyc) * 0.07;
      spineRx = 0.06;
      headRy = Math.sin(t * 1.4) * 0.08;
      hipsBob = bounce * 0.05;
      modelOffsetY = boneMap.size === 0 ? bounce * 0.07 : 0;
      modelTiltZ = Math.cos(cyc) * 0.035;
    } else if (activity === 'dance') {
      const beat = t * 7.2;
      const groove = Math.sin(beat);
      const half = Math.sin(beat * 0.5);
      hipsRy = groove * 0.24;
      hipsRz = half * 0.09;
      spineRy = -groove * 0.2;
      chestRy = half * 0.14;
      headRz = groove * 0.15;
      headRx = Math.abs(groove) * 0.12;

      // Arms pump cleanly OUTWARD & UP/SIDE (never clipping inward into chest)
      lArmVec = [0.68 * lSide, 0.25 + groove * 0.48, 0.34];
      rArmVec = [0.68 * rSide, 0.25 - groove * 0.48, 0.34];
      lForeVec = [0.35 * lSide, 0.78 + groove * 0.2, 0.36];
      rForeVec = [0.35 * rSide, 0.78 - groove * 0.2, 0.36];

      const lStep = Math.max(0, groove) * 0.32;
      const rStep = Math.max(0, -groove) * 0.32;
      lLegVec = [0.12 * llSide, -Math.cos(lStep), Math.sin(lStep)];
      rLegVec = [0.12 * rlSide, -Math.cos(rStep), Math.sin(rStep)];
      lShinVec = [0.1 * llSide, -Math.cos(-lStep * 0.6), Math.sin(-lStep * 0.6)];
      rShinVec = [0.1 * rlSide, -Math.cos(-rStep * 0.6), Math.sin(-rStep * 0.6)];

      hipsBob = Math.abs(Math.cos(beat)) * 0.065;
      modelOffsetY = Math.abs(Math.cos(beat)) * 0.09;
      modelTiltZ = half * 0.06;
    } else if (activity === 'wave') {
      const w = Math.sin(t * 7.2);
      // Friendly Hello wave on the right shoulder side, elbow out & clearly visible (never bent too high!)
      if (hasRightFore) {
        rArmVec = [0.82 * rSide, 0.42, 0.32];
        rForeVec = [0.22 * rSide + 0.36 * rSide * w, 0.88, 0.34];
      } else {
        rArmVec = [0.66 * rSide - 0.16 * rSide * w, 0.56 + 0.22 * w, 0.34];
        rForeVec = rArmVec;
      }
      // Keep the non-waving arm relaxed cleanly at the side
      lArmVec = [0.18 * lSide, -0.97, 0.08];
      lForeVec = [0.16 * lSide, -0.96, 0.18];

      headRz = -0.07 * rSide + Math.sin(t * 2.2) * 0.04;
      spineRz = -0.04 * rSide;
      hipsBob = Math.sin(t * 2.6) * 0.02;
      modelTiltZ = Math.sin(t * 2.2) * 0.02;
    } else if (activity === 'jump') {
      const hopPhase = Math.abs(Math.sin(t * 4.4));
      modelOffsetY = hopPhase * 0.62;
      // BOTH left & right arms reach OUTWARD and UP in a cheerful V (never through chest!)
      lArmVec = [0.62 * lSide, 0.72 + hopPhase * 0.12, 0.26];
      rArmVec = [0.62 * rSide, 0.72 + hopPhase * 0.12, 0.26];
      lForeVec = hasLeftFore
        ? [0.46 * lSide, 0.84 + hopPhase * 0.08, 0.28]
        : lArmVec;
      rForeVec = hasRightFore
        ? [0.46 * rSide, 0.84 + hopPhase * 0.08, 0.28]
        : rArmVec;

      const kneeLift = hopPhase * 0.42;
      lLegVec = [0.12 * llSide, -Math.cos(kneeLift), Math.sin(kneeLift)];
      rLegVec = [0.12 * rlSide, -Math.cos(kneeLift), Math.sin(kneeLift)];
      lShinVec = [0.1 * llSide, -Math.cos(-kneeLift * 0.9), Math.sin(-kneeLift * 0.9)];
      rShinVec = [0.1 * rlSide, -Math.cos(-kneeLift * 0.9), Math.sin(-kneeLift * 0.9)];
      headRx = -hopPhase * 0.12;
    } else if (activity === 'sit') {
      modelOffsetY = -0.26;
      hipsRx = -0.08;
      spineRx = 0.08;
      lLegVec = [0.08 * llSide, -0.18, 0.98];
      rLegVec = [0.08 * rlSide, -0.18, 0.98];
      lShinVec = [0.06 * llSide, -0.98, 0.12];
      rShinVec = [0.06 * rlSide, -0.98, 0.12];
      lArmVec = [0.16 * lSide, -0.88, 0.42];
      rArmVec = [0.16 * rSide, -0.88, 0.42];
      lForeVec = [0.12 * lSide, -0.62, 0.76];
      rForeVec = [0.12 * rSide, -0.62, 0.76];
      headRy = Math.sin(t * 1.3) * 0.16;
    } else if (activity === 'peace') {
      const sway = Math.sin(t * 2.4) * 0.05;
      hipsRz = 0.06 * lSide;
      spineRz = -0.05 * lSide;
      headRz = -0.09 * rSide;
      headRy = Math.sin(t * 1.5) * 0.08;
      // Right arm raised cheerfully out-up in V sign; left hand rests cleanly on hip
      rArmVec = [0.72 * rSide, 0.54 + sway, 0.34];
      rForeVec = hasRightFore ? [0.48 * rSide, 0.86, 0.38] : rArmVec;
      lArmVec = [0.56 * lSide, -0.62, 0.12];
      lForeVec = hasLeftFore ? [-0.36 * lSide, -0.58, 0.38] : lArmVec;
    } else if (activity === 'dab') {
      // Classic dab: head tucked down toward forward-folded right elbow, left arm angled high & wide
      spineRx = 0.14;
      chestRy = -0.25 * rSide;
      headRx = 0.36;
      headRy = 0.48 * rSide;
      lArmVec = [0.78 * lSide, 0.68, 0.16];
      lForeVec = hasLeftFore ? [0.76 * lSide, 0.72, 0.14] : lArmVec;
      rArmVec = [0.48 * rSide, 0.38, 0.62];
      rForeVec = hasRightFore ? [-0.55 * rSide, 0.46, 0.66] : rArmVec;
    } else if (activity === 'salute') {
      // Upright hero salute: right arm angled toward brow cleanly for both 9-bone & full rigs
      spineRx = -0.04;
      headRx = -0.05;
      rArmVec = hasRightFore
        ? [0.82 * rSide, 0.46, 0.24]
        : [0.22 * rSide, 0.88, 0.42];
      rForeVec = hasRightFore ? [-0.24 * rSide, 0.88, 0.42] : rArmVec;
      lArmVec = [0.16 * lSide, -0.98, 0.04];
      lForeVec = [0.14 * lSide, -0.98, 0.1];
    } else if (activity === 'point') {
      // Point confidently ahead (+Z)
      spineRy = 0.12 * rSide;
      headRy = 0.08 * rSide;
      rArmVec = [0.14 * rSide, 0.16, 0.96];
      rForeVec = hasRightFore ? [0.06 * rSide, 0.12, 0.99] : rArmVec;
      lArmVec = [0.22 * lSide, -0.94, 0.12];
      lForeVec = [0.16 * lSide, -0.88, 0.28];
    } else if (activity === 'think') {
      // Pondering pose: head tilted, right hand near chin, left arm folded across waist
      headRz = 0.14 * rSide;
      headRx = 0.14;
      rArmVec = hasRightFore
        ? [0.36 * rSide, -0.14, 0.82]
        : [0.14 * rSide, 0.58, 0.8];
      rForeVec = hasRightFore ? [-0.22 * rSide, 0.74, 0.62] : rArmVec;
      lArmVec = hasLeftFore
        ? [0.24 * lSide, -0.58, 0.54]
        : [-0.26 * lSide, -0.44, 0.68];
      lForeVec = hasLeftFore ? [-0.62 * lSide, 0.14, 0.74] : lArmVec;
    } else if (activity === 'cheer') {
      // Both arms raised high & waving excitedly
      const wiggle = Math.sin(t * 7.5) * 0.14;
      hipsBob = Math.abs(Math.sin(t * 3.8)) * 0.04;
      lArmVec = [0.62 * lSide, 0.76 + wiggle, 0.24];
      rArmVec = [0.62 * rSide, 0.76 - wiggle, 0.24];
      lForeVec = hasLeftFore ? [0.42 * lSide + wiggle * 0.4 * lSide, 0.88, 0.28] : lArmVec;
      rForeVec = hasRightFore ? [0.42 * rSide - wiggle * 0.4 * rSide, 0.88, 0.28] : rArmVec;
      headRx = -0.1;
    } else if (activity === 'bow') {
      // Respectful greeting bow
      const breath = Math.sin(t * 1.8) * 0.03;
      hipsRx = 0.18;
      spineRx = 0.42 + breath;
      chestRx = 0.24;
      headRx = 0.18;
      lArmVec = [0.18 * lSide, -0.94, 0.22];
      rArmVec = [0.18 * rSide, -0.94, 0.22];
      lForeVec = [0.14 * lSide, -0.9, 0.34];
      rForeVec = [0.14 * rSide, -0.9, 0.34];
    } else if (activity === 'tpose') {
      // Classic horizontal T-Pose for clean rig inspection
      lArmVec = [1.0 * lSide, 0, 0];
      rArmVec = [1.0 * rSide, 0, 0];
      lForeVec = [1.0 * lSide, 0, 0];
      rForeVec = [1.0 * rSide, 0, 0];
      lLegVec = [0.04 * llSide, -1, 0];
      rLegVec = [0.04 * rlSide, -1, 0];
      lShinVec = [0.02 * llSide, -1, 0];
      rShinVec = [0.02 * rlSide, -1, 0];
    } else {
      // 'idle': relaxed posture, natural arm hang, gentle breathing & head look-around
      const breath = Math.sin(t * 2.3);
      const sway = Math.sin(t * 1.1) * 0.06;
      hipsBob = breath * 0.015;
      spineRx = breath * 0.03;
      headRy = Math.sin(t * 0.85) * 0.22;
      headRx = Math.sin(t * 1.4) * 0.05;
      lArmVec = [(0.16 + breath * 0.02) * lSide, -0.98, 0.06 + sway];
      rArmVec = [(0.16 + breath * 0.02) * rSide, -0.98, 0.06 - sway];
      lForeVec = [0.14 * lSide, -0.96, 0.18 + sway];
      rForeVec = [0.14 * rSide, -0.96, 0.18 - sway];
      if (boneMap.size === 0) {
        modelOffsetY = Math.abs(breath) * 0.03;
      }
    }

    // 1. Torso & head chain first so live parent matrices are accurate for child forearms/shins
    applyModelSpaceDelta('hips', hipsRx, hipsRy, hipsRz, blend);
    applyModelSpaceDelta('spine', spineRx, spineRy, spineRz, blend);
    applyModelSpaceDelta('chest', chestRx, chestRy, 0, blend);
    applyModelSpaceDelta('leftShoulder', 0, 0, 0, blend);
    applyModelSpaceDelta('rightShoulder', 0, 0, 0, blend);
    applyModelSpaceDelta('neck', headRx * 0.35, headRy * 0.35, headRz * 0.35, blend);
    applyModelSpaceDelta('head', headRx * 0.65, headRy * 0.65, headRz * 0.65, blend);

    // 2. Upper limbs
    aimLimbBone('leftArm', lArmVec[0], lArmVec[1], lArmVec[2], blend, false);
    aimLimbBone('rightArm', rArmVec[0], rArmVec[1], rArmVec[2], blend, false);
    aimLimbBone('leftLeg', lLegVec[0], lLegVec[1], lLegVec[2], blend, false);
    aimLimbBone('rightLeg', rLegVec[0], rLegVec[1], rLegVec[2], blend, false);

    // 3. Lower limbs using live upper-limb parent orientation
    aimLimbBone('leftForeArm', lForeVec[0], lForeVec[1], lForeVec[2], blend, true);
    aimLimbBone('rightForeArm', rForeVec[0], rForeVec[1], rForeVec[2], blend, true);
    aimLimbBone('leftShin', lShinVec[0], lShinVec[1], lShinVec[2], blend, true);
    aimLimbBone('rightShin', rShinVec[0], rShinVec[1], rShinVec[2], blend, true);

    // Scale hip vertical bounce relative to rest hip height so cm-scale & m-scale GLBs never explode!
    if (hipsBone && hipsRestPos) {
      const unitHip = Math.max(0.04, Math.abs(hipsRestPos.y) || 0.85);
      hipsBone.position.x = THREE.MathUtils.lerp(hipsBone.position.x, hipsRestPos.x, blend);
      hipsBone.position.y = THREE.MathUtils.lerp(
        hipsBone.position.y,
        hipsRestPos.y + hipsBob * unitHip,
        blend,
      );
      hipsBone.position.z = THREE.MathUtils.lerp(hipsBone.position.z, hipsRestPos.z, blend);
    }

    model.position.y = THREE.MathUtils.lerp(
      model.position.y,
      baseModelPos.y + modelOffsetY * options.scale,
      blend,
    );
    model.rotation.x = THREE.MathUtils.lerp(model.rotation.x, modelTiltX, blend);
    model.rotation.z = THREE.MathUtils.lerp(model.rotation.z, modelTiltZ, blend);
  };

  const setAnimation = (
    clipName: string,
    nextSpeed?: number,
    nextMode?: SkeletalMiiAnimationMode,
  ) => {
    if (typeof nextSpeed === 'number') playSpeed = nextSpeed;
    if (nextMode) animMode = nextMode;
    preferredClip = clipName;

    if (animMode === 'clip' && clipName && repairedClips.length > 0) {
      playClipByName(clipName);
    }
  };

  setAnimation(options.animationName ?? '', options.playSpeed, options.animationMode ?? 'auto');

  const handle: SkeletalMiiActorHandle = {
    group: container,
    modelRoot: model,
    mixer,
    get skeletonHelper() {
      return skeletonHelper;
    },
    mappedRoles,
    boundTrackCount,
    activeModeLabel:
      repairedClips.length > 0 && boundTrackCount > 0 ? 'Clips + Procedural Rig' : 'Procedural Rig',
    setAnimation,
    setShowSkeleton: (visible: boolean) => {
      syncSkeletonHelper(visible);
    },
    update: (dt: number, opts) => {
      const safeDt = Math.max(0, Math.min(dt, 0.1));
      const spd = opts?.playSpeed ?? playSpeed;
      playSpeed = spd;
      if (opts?.animationMode) animMode = opts.animationMode;
      if (typeof opts?.preferredClip === 'string') preferredClip = opts.preferredClip;
      localElapsed += safeDt * Math.max(0.2, spd || 1);

      const activity: SkeletalNpcActivity = opts?.activity ?? 'idle';
      const moveSpeed = opts?.speed ?? 0;

      const selectedClip =
        opts?.explicitPose && animMode !== 'clip' && moveSpeed <= 0.18
          ? null
          : resolveClipNameForSkeletalActivity(
              parsed.animationNames,
              activity,
              moveSpeed,
              preferredClip,
              animMode,
            );

      // Use embedded clip ONLY if a matching clip exists AND bound at least 1 track cleanly!
      if (selectedClip && mixer && boundTrackCount > 0 && animMode !== 'procedural') {
        playClipByName(selectedClip);
        mixer.update(safeDt * spd);
        // Reset procedural root offset cleanly while clip plays (except physical jump hop)
        const jumpLift = activity === 'jump' ? Math.abs(Math.sin(localElapsed * 4.4)) * 0.55 : 0;
        model.position.y = THREE.MathUtils.lerp(
          model.position.y,
          baseModelPos.y + jumpLift * options.scale,
          0.25,
        );
        handle.activeModeLabel = `GLB Clip: ${selectedClip}`;
      } else {
        stopClipToProcedural();
        driveProceduralPose(
          activity,
          opts?.elapsed ?? localElapsed,
          safeDt,
          moveSpeed,
          Boolean(opts?.isFlying),
        );
        handle.activeModeLabel =
          mappedRoles.length > 0 ? `Procedural Bones (${activity})` : `Animated Root (${activity})`;
      }
    },
    dispose: () => {
      if (mixer) {
        mixer.stopAllAction();
        mixer.uncacheRoot(model);
      }
      if (skeletonHelper) {
        skeletonHelper.dispose();
      }
      model.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh) {
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => mat?.dispose());
        }
      });
    },
  };

  return handle;
}

/**
 * Generates a real binary .glb full-body Mii containing a SkinnedMesh,
 * 9-bone Skeleton (Hips -> Spine -> Chest -> Neck -> Head, Arms, Legs),
 * and 2 looping AnimationClips (Idle_Wave & Walk_Cycle) using GLTFExporter.
 */
export async function generateSampleRiggedMiiGlb(shirtHex = '#0284c7'): Promise<ArrayBuffer> {
  const root = new THREE.Group();
  root.name = 'SampleRiggedMii';

  // Build Bone hierarchy
  const hips = new THREE.Bone();
  hips.name = 'Hips';
  hips.position.set(0, 0.85, 0);

  const spine = new THREE.Bone();
  spine.name = 'Spine';
  spine.position.set(0, 0.25, 0);
  hips.add(spine);

  const chest = new THREE.Bone();
  chest.name = 'Chest';
  chest.position.set(0, 0.28, 0);
  spine.add(chest);

  const neck = new THREE.Bone();
  neck.name = 'Neck';
  neck.position.set(0, 0.14, 0);
  chest.add(neck);

  const head = new THREE.Bone();
  head.name = 'Head';
  head.position.set(0, 0.2, 0);
  neck.add(head);

  // Standard glTF +Z-forward coordinates: Character Left = +X, Character Right = -X
  const leftArm = new THREE.Bone();
  leftArm.name = 'LeftArm';
  leftArm.position.set(0.28, 0.08, 0);
  chest.add(leftArm);

  const rightArm = new THREE.Bone();
  rightArm.name = 'RightArm';
  rightArm.position.set(-0.28, 0.08, 0);
  chest.add(rightArm);

  const leftLeg = new THREE.Bone();
  leftLeg.name = 'LeftLeg';
  leftLeg.position.set(0.12, -0.05, 0);
  hips.add(leftLeg);

  const rightLeg = new THREE.Bone();
  rightLeg.name = 'RightLeg';
  rightLeg.position.set(-0.12, -0.05, 0);
  hips.add(rightLeg);

  const bones = [hips, spine, chest, neck, head, leftArm, rightArm, leftLeg, rightLeg];
  const skeleton = new THREE.Skeleton(bones);

  // Build a simple skinned torso capsule/box bound to Hips/Spine/Chest
  const torsoGeo = new THREE.BoxGeometry(0.38, 0.56, 0.22, 1, 2, 1);
  const pos = torsoGeo.attributes.position;
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > 0.1) {
      skinIndices.push(2, 1, 0, 0);
      skinWeights.push(0.8, 0.2, 0, 0);
    } else if (y > -0.1) {
      skinIndices.push(1, 0, 0, 0);
      skinWeights.push(0.8, 0.2, 0, 0);
    } else {
      skinIndices.push(0, 1, 0, 0);
      skinWeights.push(0.9, 0.1, 0, 0);
    }
  }
  torsoGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  torsoGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  torsoGeo.translate(0, 1.12, 0);

  const torsoMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.55 });
  const skinnedTorso = new THREE.SkinnedMesh(torsoGeo, torsoMat);
  skinnedTorso.name = 'MiiTorsoSkinned';
  skinnedTorso.add(hips);
  skinnedTorso.bind(skeleton);
  root.add(skinnedTorso);

  // Attach crisp head, eyes, arms, Mii hands & legs to matching bones
  const skinMat = new THREE.MeshStandardMaterial({ color: '#fde2c4', roughness: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.3 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 });

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), skinMat);
  headMesh.position.set(0, 0.08, 0);
  head.add(headMesh);

  const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
  lEye.position.set(0.08, 0.1, 0.21);
  const rEye = lEye.clone();
  rEye.position.x = -0.08;
  head.add(lEye, rEye);

  const armGeo = new THREE.CapsuleGeometry(0.065, 0.32, 4, 8);
  const handGeo = new THREE.SphereGeometry(0.072, 10, 8);

  const lArmMesh = new THREE.Mesh(armGeo, torsoMat);
  lArmMesh.position.set(0, -0.19, 0);
  const lHandMesh = new THREE.Mesh(handGeo, skinMat);
  lHandMesh.position.set(0, -0.4, 0);
  leftArm.add(lArmMesh, lHandMesh);

  const rArmMesh = new THREE.Mesh(armGeo, torsoMat);
  rArmMesh.position.set(0, -0.19, 0);
  const rHandMesh = new THREE.Mesh(handGeo, skinMat);
  rHandMesh.position.set(0, -0.4, 0);
  rightArm.add(rArmMesh, rHandMesh);

  const legGeo = new THREE.CapsuleGeometry(0.075, 0.44, 4, 8);
  const lLegMesh = new THREE.Mesh(legGeo, pantsMat);
  lLegMesh.position.set(0, -0.34, 0);
  leftLeg.add(lLegMesh);

  const rLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rLegMesh.position.set(0, -0.34, 0);
  rightLeg.add(rLegMesh);

  // Create natural Idle_Wave animation clip (RightArm at -X waves outward at comfortable ~105°–126° angle)
  const times = [0, 0.5, 1.0, 1.5, 2.0];
  const waveQuat = (angleZ: number, fwdX = -0.32) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(fwdX, 0, angleZ, 'YXZ'));
    return [q.x, q.y, q.z, q.w];
  };
  const idleWaveClip = new THREE.AnimationClip('Idle_Wave', 2.0, [
    new THREE.QuaternionKeyframeTrack('RightArm.quaternion', times, [
      ...waveQuat(-1.82),
      ...waveQuat(-2.2),
      ...waveQuat(-1.78),
      ...waveQuat(-2.22),
      ...waveQuat(-1.82),
    ]),
    new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', times, [
      ...waveQuat(0.16, 0.04),
      ...waveQuat(0.2, 0.04),
      ...waveQuat(0.16, 0.04),
      ...waveQuat(0.2, 0.04),
      ...waveQuat(0.16, 0.04),
    ]),
    new THREE.VectorKeyframeTrack('Hips.position', times, [
      0, 0.85, 0,
      0, 0.875, 0,
      0, 0.85, 0,
      0, 0.875, 0,
      0, 0.85, 0,
    ]),
  ]);

  // Create Walk_Cycle animation clip
  const walkTimes = [0, 0.25, 0.5, 0.75, 1.0];
  const legQ = (angleX: number, angleZ = 0) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(angleX, 0, angleZ));
    return [q.x, q.y, q.z, q.w];
  };
  const walkClip = new THREE.AnimationClip('Walk_Cycle', 1.0, [
    new THREE.QuaternionKeyframeTrack('LeftLeg.quaternion', walkTimes, [
      ...legQ(0), ...legQ(0.45), ...legQ(0), ...legQ(-0.45), ...legQ(0),
    ]),
    new THREE.QuaternionKeyframeTrack('RightLeg.quaternion', walkTimes, [
      ...legQ(0), ...legQ(-0.45), ...legQ(0), ...legQ(0.45), ...legQ(0),
    ]),
    new THREE.QuaternionKeyframeTrack('LeftArm.quaternion', walkTimes, [
      ...legQ(0, 0.16), ...legQ(-0.4, 0.16), ...legQ(0, 0.16), ...legQ(0.4, 0.16), ...legQ(0, 0.16),
    ]),
    new THREE.QuaternionKeyframeTrack('RightArm.quaternion', walkTimes, [
      ...legQ(0, -0.16), ...legQ(0.4, -0.16), ...legQ(0, -0.16), ...legQ(-0.4, -0.16), ...legQ(0, -0.16),
    ]),
  ]);

  const exporter = new GLTFExporter();
  const glb = await exporter.parseAsync(root, {
    binary: true,
    animations: [idleWaveClip, walkClip],
  });

  if (glb instanceof ArrayBuffer) return glb;
  throw new Error('GLTFExporter did not return a binary GLB buffer.');
}
