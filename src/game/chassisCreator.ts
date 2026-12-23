export type ChassisBaseShape =
  | 'sedan'
  | 'suv'
  | 'pickup'
  | 'coupe'
  | 'bus'
  | 'buggy'
  | 'kart'
  | 'cybertruck'
  | 'van'
  | 'limo';

export interface ChassisSpec {
  id: string;
  name: string;
  baseShape: ChassisBaseShape;
  length: number; // 2.0 - 7.2 m
  width: number; // 1.2 - 2.6 m
  bodyHeight: number; // 0.35 - 1.65 m
  cabinHeight: number; // 0.0 - 1.55 m
  cabinLengthRatio: number; // 0.25 - 0.9
  groundClearance: number; // 0.16 - 0.72 m
  wheelRadius: number; // 0.24 - 0.75 m
  wheelWidth: number; // 0.16 - 0.48 m
  wheelCount: 4 | 6;
  bodyColor: string;
  cabinColor: string;
  accentColor: string;
  rimColor: string;
  glassColor: string;
  headlightColor: string;
  hasSpoiler: boolean;
  hasRoofRack: boolean;
  hasRollCage: boolean;
  hasExhaustPipes: boolean;
  hasLightBar: boolean;
  hasFrontBumper: boolean;
  hasSideSkirts: boolean;
  hasHoodScoop: boolean;
  hasStripe: boolean;
  speed: number; // 0.006 - 0.055 ring progress / sec
  progress: number; // 0 - 1 initial ring loop offset
  createdAt: string;
}

export const CHASSIS_BASE_SHAPES: Array<{
  id: ChassisBaseShape;
  label: string;
  desc: string;
}> = [
  { id: 'sedan', label: 'Sedan', desc: 'Balanced 4-door cruiser' },
  { id: 'coupe', label: 'Sport Coupe', desc: 'Low aerodynamic wedge' },
  { id: 'suv', label: 'SUV', desc: 'Tall boxy utility frame' },
  { id: 'pickup', label: 'Pickup Truck', desc: 'Cab + open rear cargo bed' },
  { id: 'cybertruck', label: 'Cyber Wedge', desc: 'Sharp angular exoskeleton' },
  { id: 'bus', label: 'City Bus', desc: 'Long high-roof passenger deck' },
  { id: 'van', label: 'Utility Van', desc: 'Full-length cargo enclosure' },
  { id: 'buggy', label: 'Desert Buggy', desc: 'High clearance open frame' },
  { id: 'kart', label: 'Mini Kart', desc: 'Compact low-slung racer' },
  { id: 'limo', label: 'Stretch Limo', desc: 'Extended luxury chassis' },
];

export const CHASSIS_PRESETS: Array<Omit<ChassisSpec, 'id' | 'createdAt'>> = [
  {
    name: 'MLJ Sport GT',
    baseShape: 'coupe',
    length: 4.1,
    width: 1.95,
    bodyHeight: 0.56,
    cabinHeight: 0.58,
    cabinLengthRatio: 0.48,
    groundClearance: 0.24,
    wheelRadius: 0.36,
    wheelWidth: 0.26,
    wheelCount: 4,
    bodyColor: '#7c3aed',
    cabinColor: '#5b21b6',
    accentColor: '#38bdf8',
    rimColor: '#e2e8f0',
    glassColor: '#0f172a',
    headlightColor: '#fef08a',
    hasSpoiler: true,
    hasRoofRack: false,
    hasRollCage: false,
    hasExhaustPipes: true,
    hasLightBar: false,
    hasFrontBumper: true,
    hasSideSkirts: true,
    hasHoodScoop: true,
    hasStripe: true,
    speed: 0.03,
    progress: 0.14,
  },
  {
    name: 'Monster 6×6 Pickup',
    baseShape: 'pickup',
    length: 5.1,
    width: 2.25,
    bodyHeight: 0.78,
    cabinHeight: 0.76,
    cabinLengthRatio: 0.42,
    groundClearance: 0.54,
    wheelRadius: 0.58,
    wheelWidth: 0.38,
    wheelCount: 6,
    bodyColor: '#ea580c',
    cabinColor: '#c2410c',
    accentColor: '#facc15',
    rimColor: '#334155',
    glassColor: '#1e293b',
    headlightColor: '#ffffff',
    hasSpoiler: false,
    hasRoofRack: true,
    hasRollCage: true,
    hasExhaustPipes: true,
    hasLightBar: true,
    hasFrontBumper: true,
    hasSideSkirts: false,
    hasHoodScoop: true,
    hasStripe: false,
    speed: 0.022,
    progress: 0.38,
  },
  {
    name: 'Cyber Wedge EV',
    baseShape: 'cybertruck',
    length: 4.8,
    width: 2.1,
    bodyHeight: 0.74,
    cabinHeight: 0.72,
    cabinLengthRatio: 0.68,
    groundClearance: 0.38,
    wheelRadius: 0.44,
    wheelWidth: 0.3,
    wheelCount: 4,
    bodyColor: '#cbd5e1',
    cabinColor: '#94a3b8',
    accentColor: '#06b6d4',
    rimColor: '#0f172a',
    glassColor: '#0f172a',
    headlightColor: '#67e8f9',
    hasSpoiler: false,
    hasRoofRack: false,
    hasRollCage: false,
    hasExhaustPipes: false,
    hasLightBar: true,
    hasFrontBumper: true,
    hasSideSkirts: true,
    hasHoodScoop: false,
    hasStripe: false,
    speed: 0.028,
    progress: 0.62,
  },
  {
    name: 'Mahigo Mini Kart',
    baseShape: 'kart',
    length: 2.4,
    width: 1.45,
    bodyHeight: 0.38,
    cabinHeight: 0.25,
    cabinLengthRatio: 0.38,
    groundClearance: 0.18,
    wheelRadius: 0.26,
    wheelWidth: 0.22,
    wheelCount: 4,
    bodyColor: '#ef4444',
    cabinColor: '#f8fafc',
    accentColor: '#facc15',
    rimColor: '#fef08a',
    glassColor: '#1e293b',
    headlightColor: '#fef08a',
    hasSpoiler: true,
    hasRoofRack: false,
    hasRollCage: true,
    hasExhaustPipes: true,
    hasLightBar: false,
    hasFrontBumper: true,
    hasSideSkirts: true,
    hasHoodScoop: false,
    hasStripe: true,
    speed: 0.038,
    progress: 0.84,
  },
  {
    name: 'Metro Double-Axle Bus',
    baseShape: 'bus',
    length: 6.4,
    width: 2.35,
    bodyHeight: 1.15,
    cabinHeight: 1.1,
    cabinLengthRatio: 0.88,
    groundClearance: 0.34,
    wheelRadius: 0.44,
    wheelWidth: 0.28,
    wheelCount: 6,
    bodyColor: '#0284c7',
    cabinColor: '#f8fafc',
    accentColor: '#10b981',
    rimColor: '#e2e8f0',
    glassColor: '#0f172a',
    headlightColor: '#fef08a',
    hasSpoiler: false,
    hasRoofRack: true,
    hasRollCage: false,
    hasExhaustPipes: true,
    hasLightBar: false,
    hasFrontBumper: true,
    hasSideSkirts: true,
    hasHoodScoop: false,
    hasStripe: true,
    speed: 0.016,
    progress: 0.5,
  },
];

const VALID_SHAPES = new Set<string>(CHASSIS_BASE_SHAPES.map((s) => s.id));

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeHex(v: unknown, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  const trimmed = v.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

export function sanitizeChassisId(raw: string): string {
  const clean = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return clean || `chassis-${Date.now().toString(36)}`;
}

export function sanitizeChassisSpec(raw: Partial<ChassisSpec> | null | undefined): ChassisSpec {
  const base = CHASSIS_PRESETS[0];
  const src = raw && typeof raw === 'object' ? raw : {};
  const shape =
    typeof src.baseShape === 'string' && VALID_SHAPES.has(src.baseShape)
      ? (src.baseShape as ChassisBaseShape)
      : base.baseShape;

  return {
    id: sanitizeChassisId(typeof src.id === 'string' ? src.id : `chassis-${Date.now().toString(36)}`),
    name:
      typeof src.name === 'string' && src.name.trim().length > 0
        ? src.name.trim().slice(0, 42)
        : 'Custom Chassis',
    baseShape: shape,
    length: clampNum(src.length, 2.0, 7.2, base.length),
    width: clampNum(src.width, 1.2, 2.6, base.width),
    bodyHeight: clampNum(src.bodyHeight, 0.35, 1.65, base.bodyHeight),
    cabinHeight: clampNum(src.cabinHeight, 0.0, 1.55, base.cabinHeight),
    cabinLengthRatio: clampNum(src.cabinLengthRatio, 0.25, 0.9, base.cabinLengthRatio),
    groundClearance: clampNum(src.groundClearance, 0.16, 0.72, base.groundClearance),
    wheelRadius: clampNum(src.wheelRadius, 0.24, 0.75, base.wheelRadius),
    wheelWidth: clampNum(src.wheelWidth, 0.16, 0.48, base.wheelWidth),
    wheelCount: src.wheelCount === 6 ? 6 : 4,
    bodyColor: safeHex(src.bodyColor, base.bodyColor),
    cabinColor: safeHex(src.cabinColor, base.cabinColor),
    accentColor: safeHex(src.accentColor, base.accentColor),
    rimColor: safeHex(src.rimColor, base.rimColor),
    glassColor: safeHex(src.glassColor, base.glassColor),
    headlightColor: safeHex(src.headlightColor, base.headlightColor),
    hasSpoiler: Boolean(src.hasSpoiler),
    hasRoofRack: Boolean(src.hasRoofRack),
    hasRollCage: Boolean(src.hasRollCage),
    hasExhaustPipes: Boolean(src.hasExhaustPipes),
    hasLightBar: Boolean(src.hasLightBar),
    hasFrontBumper: Boolean(src.hasFrontBumper),
    hasSideSkirts: Boolean(src.hasSideSkirts),
    hasHoodScoop: Boolean(src.hasHoodScoop),
    hasStripe: Boolean(src.hasStripe),
    speed: clampNum(src.speed, 0.006, 0.055, base.speed),
    progress: clampNum(src.progress, 0, 1, base.progress),
    createdAt: typeof src.createdAt === 'string' ? src.createdAt : new Date().toISOString(),
  };
}

export function createChassisFromPreset(presetIndex: number): ChassisSpec {
  const preset = CHASSIS_PRESETS[Math.abs(presetIndex) % CHASSIS_PRESETS.length] ?? CHASSIS_PRESETS[0];
  return sanitizeChassisSpec({
    ...preset,
    id: `chassis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    createdAt: new Date().toISOString(),
  });
}

export function sanitizeChassisList(raw: unknown): ChassisSpec[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: ChassisSpec[] = [];
  for (const item of raw) {
    const clean = sanitizeChassisSpec(item as Partial<ChassisSpec>);
    if (!seen.has(clean.id)) {
      seen.add(clean.id);
      out.push(clean);
    }
    if (out.length >= 24) break;
  }
  return out;
}

export function computeChassisCollisionRadius(spec: ChassisSpec): number {
  return Math.max(1.15, Math.min(3.4, spec.length * 0.42));
}

export function computeChassisWheelPositions(spec: ChassisSpec): Array<{ x: number; y: number; z: number; isFront: boolean }> {
  const halfW = spec.width * 0.5 + spec.wheelWidth * 0.35;
  const frontZ = spec.length * 0.32;
  const rearZ = -spec.length * 0.32;
  const y = spec.wheelRadius;

  const coords: Array<{ x: number; y: number; z: number; isFront: boolean }> = [
    { x: -halfW, y, z: frontZ, isFront: true },
    { x: halfW, y, z: frontZ, isFront: true },
    { x: -halfW, y, z: rearZ, isFront: false },
    { x: halfW, y, z: rearZ, isFront: false },
  ];

  if (spec.wheelCount === 6) {
    const midZ = -spec.length * 0.06;
    coords.push(
      { x: -halfW, y, z: midZ, isFront: false },
      { x: halfW, y, z: midZ, isFront: false },
    );
  }

  return coords;
}
