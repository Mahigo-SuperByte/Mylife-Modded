import * as THREE from 'three';
import {
  computeChassisCollisionRadius,
  computeChassisWheelPositions,
  type ChassisSpec,
} from '../game/chassisCreator';
import { createToonMaterial } from './toonMaterials';

export interface BuiltChassisMesh {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  radius: number;
  playerSeat: { x: number; y: number; z: number };
}

/**
 * Builds a complete, multi-part, rideable 3D vehicle chassis from a ChassisSpec.
 * Uses createToonMaterial so every part automatically adapts to Toon, PBR, Phong,
 * Lambert, Bliss, Viridescent, Noir, Comic, and Wireframe world shaders.
 */
export function buildCustomChassisMesh(spec: ChassisSpec): BuiltChassisMesh {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const bodyMat = createToonMaterial(spec.bodyColor);
  const cabinMat = createToonMaterial(spec.cabinColor);
  const accentMat = createToonMaterial(spec.accentColor);
  const rimMat = createToonMaterial(spec.rimColor);
  const glassMat = createToonMaterial(spec.glassColor);
  glassMat.transparent = true;
  glassMat.opacity = 0.78;
  const tireMat = createToonMaterial(0x111827);
  const chromeMat = createToonMaterial(0x94a3b8);
  const headlightMat = createToonMaterial(spec.headlightColor, {
    emissive: spec.headlightColor,
    emissiveIntensity: 0.75,
  });
  const tailMat = createToonMaterial(0xef4444, {
    emissive: 0xef4444,
    emissiveIntensity: 0.65,
  });

  const bodyY = spec.groundClearance + spec.bodyHeight * 0.5;
  const bodyTop = spec.groundClearance + spec.bodyHeight;

  // Main chassis underframe / floorpan
  const underframe = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.94, 0.14, spec.length * 0.96),
    tireMat,
  );
  underframe.position.set(0, spec.groundClearance, 0);
  underframe.castShadow = true;
  group.add(underframe);

  // Main lower body block
  const lowerBody = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width, spec.bodyHeight, spec.length),
    bodyMat,
  );
  lowerBody.position.set(0, bodyY, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  group.add(lowerBody);

  // Optional center racing stripe along the body top
  if (spec.hasStripe) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.24, 0.025, spec.length * 0.99),
      accentMat,
    );
    stripe.position.set(0, bodyTop + 0.012, 0);
    group.add(stripe);
  }

  // Optional side skirts
  if (spec.hasSideSkirts) {
    const skirtGeo = new THREE.BoxGeometry(0.08, 0.14, spec.length * 0.56);
    const leftSkirt = new THREE.Mesh(skirtGeo, accentMat);
    leftSkirt.position.set(-spec.width * 0.5 - 0.02, spec.groundClearance + 0.07, 0);
    const rightSkirt = new THREE.Mesh(skirtGeo, accentMat);
    rightSkirt.position.set(spec.width * 0.5 + 0.02, spec.groundClearance + 0.07, 0);
    group.add(leftSkirt, rightSkirt);
  }

  // Optional front bumper / push bar
  if (spec.hasFrontBumper) {
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 1.04, 0.2, 0.22),
      chromeMat,
    );
    bumper.position.set(0, spec.groundClearance + 0.12, spec.length * 0.5 + 0.08);
    group.add(bumper);
    const rearBumper = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 1.02, 0.18, 0.18),
      chromeMat,
    );
    rearBumper.position.set(0, spec.groundClearance + 0.12, -spec.length * 0.5 - 0.06);
    group.add(rearBumper);
  }

  // Cabin geometry tailored to baseShape
  const cabinLen = spec.length * spec.cabinLengthRatio;
  const cabinZ =
    spec.baseShape === 'pickup'
      ? spec.length * 0.09
      : spec.baseShape === 'bus' || spec.baseShape === 'van'
        ? 0
        : spec.baseShape === 'coupe'
          ? -spec.length * 0.06
          : -spec.length * 0.02;

  if (spec.cabinHeight > 0.08) {
    if (spec.baseShape === 'cybertruck') {
      // Sharp triangular wedge exoskeleton side profile extruded across width
      const shape = new THREE.Shape();
      const halfL = spec.length * 0.5;
      shape.moveTo(-halfL, 0);
      shape.lineTo(halfL, 0);
      shape.lineTo(halfL * 0.15, spec.cabinHeight * 1.25);
      shape.lineTo(-halfL, spec.cabinHeight * 0.52);
      shape.closePath();

      const extrude = new THREE.ExtrudeGeometry(shape, {
        depth: spec.width * 0.94,
        bevelEnabled: false,
      });
      extrude.translate(0, 0, -spec.width * 0.47);
      extrude.rotateY(-Math.PI / 2);
      const wedge = new THREE.Mesh(extrude, cabinMat);
      wedge.position.set(0, bodyTop - 0.02, 0);
      wedge.castShadow = true;
      group.add(wedge);

      // Sloped windshield accent strip
      const cyGlass = new THREE.Mesh(
        new THREE.BoxGeometry(spec.width * 0.96, spec.cabinHeight * 0.45, spec.length * 0.46),
        glassMat,
      );
      cyGlass.position.set(0, bodyTop + spec.cabinHeight * 0.48, 0.05);
      group.add(cyGlass);
    } else if (spec.baseShape === 'buggy' || spec.baseShape === 'kart') {
      // Open-air cockpit seat & steering column
      const seat = new THREE.Mesh(
        new THREE.BoxGeometry(spec.width * 0.58, 0.24, cabinLen * 0.58),
        cabinMat,
      );
      seat.position.set(0, bodyTop + 0.12, cabinZ - 0.08);
      group.add(seat);
      const backrest = new THREE.Mesh(
        new THREE.BoxGeometry(spec.width * 0.58, spec.cabinHeight + 0.24, 0.12),
        accentMat,
      );
      backrest.position.set(0, bodyTop + 0.22 + spec.cabinHeight * 0.4, cabinZ - cabinLen * 0.34);
      group.add(backrest);
    } else {
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(spec.width * 0.92, spec.cabinHeight, cabinLen),
        cabinMat,
      );
      cabin.position.set(0, bodyTop + spec.cabinHeight * 0.5 - 0.01, cabinZ);
      cabin.castShadow = true;
      group.add(cabin);

      // Windows band wrapping around cabin
      const frontWin = new THREE.Mesh(
        new THREE.BoxGeometry(spec.width * 0.86, spec.cabinHeight * 0.62, 0.06),
        glassMat,
      );
      frontWin.position.set(0, bodyTop + spec.cabinHeight * 0.54, cabinZ + cabinLen * 0.5 + 0.01);
      group.add(frontWin);

      const rearWin = new THREE.Mesh(
        new THREE.BoxGeometry(spec.width * 0.86, spec.cabinHeight * 0.55, 0.06),
        glassMat,
      );
      rearWin.position.set(0, bodyTop + spec.cabinHeight * 0.54, cabinZ - cabinLen * 0.5 - 0.01);
      group.add(rearWin);

      const sideWinGeo = new THREE.BoxGeometry(0.06, spec.cabinHeight * 0.56, cabinLen * 0.82);
      const lWin = new THREE.Mesh(sideWinGeo, glassMat);
      lWin.position.set(-spec.width * 0.46 - 0.01, bodyTop + spec.cabinHeight * 0.54, cabinZ);
      const rWin = new THREE.Mesh(sideWinGeo, glassMat);
      rWin.position.set(spec.width * 0.46 + 0.01, bodyTop + spec.cabinHeight * 0.54, cabinZ);
      group.add(lWin, rWin);
    }
  }

  // Optional open roll cage bars
  if (spec.hasRollCage) {
    const cageH = Math.max(0.55, spec.cabinHeight + 0.16);
    const pillarGeo = new THREE.CylinderGeometry(0.04, 0.04, cageH, 8);
    const offsets = [
      [-spec.width * 0.42, cabinZ + cabinLen * 0.4],
      [spec.width * 0.42, cabinZ + cabinLen * 0.4],
      [-spec.width * 0.42, cabinZ - cabinLen * 0.4],
      [spec.width * 0.42, cabinZ - cabinLen * 0.4],
    ];
    for (const [px, pz] of offsets) {
      const p = new THREE.Mesh(pillarGeo, chromeMat);
      p.position.set(px, bodyTop + cageH * 0.5, pz);
      group.add(p);
    }
    const topBarGeo = new THREE.BoxGeometry(spec.width * 0.88, 0.06, cabinLen * 0.84);
    const topBar = new THREE.Mesh(topBarGeo, accentMat);
    topBar.position.set(0, bodyTop + cageH, cabinZ);
    // Keep hollow frame feel via two side rails + front/rear crossbars
    topBar.visible = false;
    const crossGeo = new THREE.BoxGeometry(spec.width * 0.88, 0.06, 0.07);
    const frontCross = new THREE.Mesh(crossGeo, chromeMat);
    frontCross.position.set(0, bodyTop + cageH, cabinZ + cabinLen * 0.4);
    const rearCross = new THREE.Mesh(crossGeo, chromeMat);
    rearCross.position.set(0, bodyTop + cageH, cabinZ - cabinLen * 0.4);
    group.add(frontCross, rearCross);
  }

  // Pickup open cargo bed rails
  if (spec.baseShape === 'pickup') {
    const bedWallH = 0.24;
    const bedLen = spec.length * 0.36;
    const bedZ = -spec.length * 0.3;
    const railGeo = new THREE.BoxGeometry(0.1, bedWallH, bedLen);
    const leftRail = new THREE.Mesh(railGeo, accentMat);
    leftRail.position.set(-spec.width * 0.45, bodyTop + bedWallH * 0.5, bedZ);
    const rightRail = new THREE.Mesh(railGeo, accentMat);
    rightRail.position.set(spec.width * 0.45, bodyTop + bedWallH * 0.5, bedZ);
    group.add(leftRail, rightRail);
  }

  // Optional rear spoiler wing
  if (spec.hasSpoiler) {
    const wingY = bodyTop + (spec.baseShape === 'coupe' ? 0.36 : 0.42);
    const wing = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.98, 0.06, 0.28),
      accentMat,
    );
    wing.position.set(0, wingY, -spec.length * 0.45);
    const postGeo = new THREE.BoxGeometry(0.08, wingY - bodyTop, 0.14);
    const pL = new THREE.Mesh(postGeo, tireMat);
    pL.position.set(-spec.width * 0.34, bodyTop + (wingY - bodyTop) * 0.5, -spec.length * 0.45);
    const pR = new THREE.Mesh(postGeo, tireMat);
    pR.position.set(spec.width * 0.34, bodyTop + (wingY - bodyTop) * 0.5, -spec.length * 0.45);
    group.add(wing, pL, pR);
  }

  // Optional roof rack
  if (spec.hasRoofRack && spec.cabinHeight > 0.12) {
    const roofY = bodyTop + spec.cabinHeight + 0.08;
    const rackGeo = new THREE.BoxGeometry(spec.width * 0.78, 0.05, cabinLen * 0.74);
    const rackL = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.08, cabinLen * 0.74),
      chromeMat,
    );
    rackL.position.set(-spec.width * 0.36, roofY, cabinZ);
    const rackR = rackL.clone();
    rackR.position.x = spec.width * 0.36;
    const cross = new THREE.Mesh(rackGeo, tireMat);
    cross.scale.set(1, 0.4, 0.12);
    cross.position.set(0, roofY, cabinZ - cabinLen * 0.22);
    const cross2 = cross.clone();
    cross2.position.z = cabinZ + cabinLen * 0.22;
    group.add(rackL, rackR, cross, cross2);
  }

  // Optional emergency / LED light bar
  if (spec.hasLightBar) {
    const barY =
      spec.baseShape === 'cybertruck'
        ? bodyTop + spec.cabinHeight * 0.92
        : bodyTop + Math.max(0.25, spec.cabinHeight) + 0.1;
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.66, 0.1, 0.18),
      accentMat,
    );
    bar.position.set(0, barY, cabinZ + cabinLen * 0.18);
    group.add(bar);
  }

  // Optional hood scoop
  if (spec.hasHoodScoop) {
    const scoop = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.32, 0.12, spec.length * 0.16),
      accentMat,
    );
    scoop.position.set(0, bodyTop + 0.06, spec.length * 0.31);
    group.add(scoop);
  }

  // Optional dual rear exhaust pipes
  if (spec.hasExhaustPipes) {
    const pipeGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.32, 8);
    pipeGeo.rotateX(Math.PI / 2);
    const exL = new THREE.Mesh(pipeGeo, chromeMat);
    exL.position.set(-spec.width * 0.28, spec.groundClearance + 0.1, -spec.length * 0.5 - 0.1);
    const exR = exL.clone();
    exR.position.x = spec.width * 0.28;
    group.add(exL, exR);
  }

  // Headlights & Taillights
  const lampGeo = new THREE.BoxGeometry(spec.width * 0.22, 0.14, 0.06);
  const hlL = new THREE.Mesh(lampGeo, headlightMat);
  hlL.position.set(-spec.width * 0.32, bodyY + spec.bodyHeight * 0.1, spec.length * 0.5 + 0.02);
  const hlR = hlL.clone();
  hlR.position.x = spec.width * 0.32;
  const tlL = new THREE.Mesh(lampGeo, tailMat);
  tlL.position.set(-spec.width * 0.32, bodyY + spec.bodyHeight * 0.12, -spec.length * 0.5 - 0.02);
  const tlR = tlL.clone();
  tlR.position.x = spec.width * 0.32;
  group.add(hlL, hlR, tlL, tlR);

  // 4 or 6 rotating wheels with hubcap rims
  const wheelCoords = computeChassisWheelPositions(spec);
  const wheelGeo = new THREE.CylinderGeometry(spec.wheelRadius, spec.wheelRadius, spec.wheelWidth, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(
    spec.wheelRadius * 0.56,
    spec.wheelRadius * 0.56,
    spec.wheelWidth + 0.02,
    8,
  );
  rimGeo.rotateZ(Math.PI / 2);

  for (const wc of wheelCoords) {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.position.set(wc.x, wc.y, wc.z);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.add(rim);
    group.add(tire);
    wheels.push(tire);
  }

  // Player seat position inside the cabin/cockpit
  const playerSeat = {
    x: 0,
    y: bodyTop + 0.22,
    z: cabinZ,
  };

  return {
    group,
    wheels,
    radius: computeChassisCollisionRadius(spec),
    playerSeat,
  };
}
