export const MOD_CREATOR_NAME = 'Joshua P. Cameron';
export const MOD_CREATOR_CREDIT = 'MLJoshua Mods created by Joshua P. Cameron';

export type TexturePackId =
  | 'default'
  | 'minecraft'
  | 'reallife'
  | 'vaporwave'
  | 'pastel_cozy'
  | 'custom';

export type WorldShaderId =
  | 'default'
  | 'minecraft_bsl'
  | 'bliss'
  | 'viridescent'
  | 'phong'
  | 'lambert'
  | 'reallife_pbr'
  | 'cinematic'
  | 'synthwave'
  | 'vintage_sepia'
  | 'noir'
  | 'comic_cel'
  | 'wireframe';

export interface CustomTextureOverrides {
  plazaDataUrl?: string;
  groundDataUrl?: string;
  roadDataUrl?: string;
  woodDataUrl?: string;
  pixelated?: boolean;
}

export interface ShaderSettings {
  exposure: number; // 0.6 - 1.6 multiplier
  fogDensity: number; // 0.0 - 2.0 multiplier
  saturation: number; // 0.0 - 1.8 multiplier
  contrast: number; // 0.7 - 1.5 multiplier
}

export const DEFAULT_SHADER_SETTINGS: ShaderSettings = {
  exposure: 1.0,
  fogDensity: 1.0,
  saturation: 1.0,
  contrast: 1.0,
};

export interface TexturePackDefinition {
  id: TexturePackId;
  name: string;
  shortLabel: string;
  description: string;
  pixelated: boolean;
  previewPalette: [string, string, string, string]; // plaza, ground, road, wood
  plazaTint: string;
  groundTint: string;
  roadTint: string;
  sidewalkTint: string;
  woodTint: string;
  roughness: number;
  metalness: number;
  waterBase: string;
  waterDeep: string;
  waterFoam: string;
}

export interface WorldShaderDefinition {
  id: WorldShaderId;
  name: string;
  badge: string;
  description: string;
  gradientPreview: string;
  materialMode: 'toon' | 'pbr' | 'comic' | 'phong' | 'lambert' | 'wireframe';
  toneMapping: 'aces' | 'reinhard' | 'linear';
  exposure: number;
  keyColorTint: string;
  keyIntensityMult: number;
  hemiSkyTint: string;
  hemiGroundTint: string;
  hemiIntensityMult: number;
  rimColorTint: string;
  rimIntensity: number;
  fogTint?: string;
  fogTintMix: number;
  fogNearScale: number;
  fogFarScale: number;
  skyTopTint?: string;
  skyMidTint?: string;
  skyHorizonTint?: string;
  skyTintMix: number;
  envMapIntensity: number;
  defaultRoughness: number;
  defaultMetalness: number;
  shininess?: number;
  specularColor?: string;
  cssFilterBase: string;
}

export const TEXTURE_PACKS: TexturePackDefinition[] = [
  {
    id: 'default',
    name: 'Mahigo Default (Toon)',
    shortLabel: 'Default',
    description: 'Original clean Nintendo Switch-inspired plaza tiles, soft asphalt, and warm hardwood.',
    pixelated: false,
    previewPalette: ['#eef4fa', '#86efac', '#334155', '#d4a373'],
    plazaTint: '#ffffff',
    groundTint: '#86efac',
    roadTint: '#334155',
    sidewalkTint: '#cbd5e1',
    woodTint: '#ffffff',
    roughness: 0.78,
    metalness: 0.04,
    waterBase: '#0284c7',
    waterDeep: '#0369a1',
    waterFoam: '#e0f2fe',
  },
  {
    id: 'minecraft',
    name: 'Minecraft Blocky (16×16)',
    shortLabel: 'Minecraft',
    description: 'Crisp nearest-neighbor pixel art cobblestone, grass blocks, stone slabs, oak planks, and blocky water.',
    pixelated: true,
    previewPalette: ['#8e8e8e', '#5d9b3b', '#4b4b4f', '#b58450'],
    plazaTint: '#ffffff',
    groundTint: '#7ec850',
    roadTint: '#4b4b4f',
    sidewalkTint: '#b0b0b0',
    woodTint: '#ffffff',
    roughness: 0.96,
    metalness: 0.0,
    waterBase: '#2f65d4',
    waterDeep: '#1d3f9c',
    waterFoam: '#b6d5ff',
  },
  {
    id: 'reallife',
    name: 'Real Life (HD Stone & Asphalt)',
    shortLabel: 'Real Life',
    description: 'Detailed travertine pavers, speckled real asphalt, multi-blade turf grass, and rich walnut hardwood.',
    pixelated: false,
    previewPalette: ['#d8d1c5', '#527847', '#2f3236', '#7d5638'],
    plazaTint: '#f7f3ec',
    groundTint: '#5c824e',
    roadTint: '#35383c',
    sidewalkTint: '#b8b2a8',
    woodTint: '#c9a684',
    roughness: 0.62,
    metalness: 0.08,
    waterBase: '#0f6a8b',
    waterDeep: '#083f56',
    waterFoam: '#d9edf5',
  },
  {
    id: 'vaporwave',
    name: 'Neon Cyber Grid',
    shortLabel: 'Cyber Grid',
    description: 'Glowing cyan-and-magenta synthwave grid tiles, dark obsidian streets, and electric fountain water.',
    pixelated: false,
    previewPalette: ['#1e1b4b', '#17153b', '#0f172a', '#312e81'],
    plazaTint: '#f0e7ff',
    groundTint: '#312e81',
    roadTint: '#0f172a',
    sidewalkTint: '#4c1d95',
    woodTint: '#a5b4fc',
    roughness: 0.36,
    metalness: 0.35,
    waterBase: '#06b6d4',
    waterDeep: '#7e22ce',
    waterFoam: '#f5d0fe',
  },
  {
    id: 'pastel_cozy',
    name: 'Cozy Storybook',
    shortLabel: 'Cozy',
    description: 'Warm sandstone courtyard stones, soft sage meadows, honey-oak interiors, and gentle pastel tones.',
    pixelated: false,
    previewPalette: ['#f7ead9', '#a7d7a9', '#8c807a', '#e8c196'],
    plazaTint: '#fff7ed',
    groundTint: '#a7d7a9',
    roadTint: '#8c807a',
    sidewalkTint: '#ede0d4',
    woodTint: '#ffe8d1',
    roughness: 0.85,
    metalness: 0.02,
    waterBase: '#38bdf8',
    waterDeep: '#0284c7',
    waterFoam: '#fefce8',
  },
];

export const WORLD_SHADERS: WorldShaderDefinition[] = [
  {
    id: 'default',
    name: 'Mahigo Toon (Default)',
    badge: '4-Band Cel',
    description: 'Signature crisp Switch-style cel shading with balanced warm sunlight and sky-blue ambient bounce.',
    gradientPreview: 'linear-gradient(135deg, #38bdf8 0%, #dbeafe 55%, #86efac 100%)',
    materialMode: 'toon',
    toneMapping: 'aces',
    exposure: 1.1,
    keyColorTint: '#fff4d6',
    keyIntensityMult: 1.0,
    hemiSkyTint: '#dbeafe',
    hemiGroundTint: '#86efac',
    hemiIntensityMult: 1.0,
    rimColorTint: '#93c5fd',
    rimIntensity: 0.55,
    fogTintMix: 0,
    fogNearScale: 1.0,
    fogFarScale: 1.0,
    skyTintMix: 0,
    envMapIntensity: 0.65,
    defaultRoughness: 0.72,
    defaultMetalness: 0.05,
    cssFilterBase: '',
  },
  {
    id: 'minecraft_bsl',
    name: 'BSL Blocky Shaders',
    badge: 'Warm Golden',
    description: 'Inspired by Minecraft BSL shaders: rich golden sunbeams, vivid greens, soft misty horizon, and bright bloom feel.',
    gradientPreview: 'linear-gradient(135deg, #fbbf24 0%, #fde68a 45%, #34d399 100%)',
    materialMode: 'pbr',
    toneMapping: 'aces',
    exposure: 1.24,
    keyColorTint: '#ffd89b',
    keyIntensityMult: 1.28,
    hemiSkyTint: '#bae6fd',
    hemiGroundTint: '#a3e635',
    hemiIntensityMult: 1.1,
    rimColorTint: '#fef08a',
    rimIntensity: 0.72,
    fogTint: '#fde8c2',
    fogTintMix: 0.34,
    fogNearScale: 0.78,
    fogFarScale: 0.92,
    skyTopTint: '#0ea5e9',
    skyMidTint: '#93c5fd',
    skyHorizonTint: '#fef3c7',
    skyTintMix: 0.32,
    envMapIntensity: 0.85,
    defaultRoughness: 0.66,
    defaultMetalness: 0.08,
    cssFilterBase: 'saturate(1.18)',
  },
  {
    id: 'reallife_pbr',
    name: 'Real Life PBR',
    badge: 'Standard PBR',
    description: 'Converts world materials to smooth physically based shading with realistic roughness, specular reflections, and natural atmosphere.',
    gradientPreview: 'linear-gradient(135deg, #1e3a5f 0%, #94a3b8 55%, #d6cbb8 100%)',
    materialMode: 'pbr',
    toneMapping: 'aces',
    exposure: 1.05,
    keyColorTint: '#fff7ed',
    keyIntensityMult: 1.18,
    hemiSkyTint: '#cbd5e1',
    hemiGroundTint: '#78716c',
    hemiIntensityMult: 0.96,
    rimColorTint: '#bfdbfe',
    rimIntensity: 0.42,
    fogTint: '#cbd5e1',
    fogTintMix: 0.25,
    fogNearScale: 0.85,
    fogFarScale: 0.95,
    skyTopTint: '#1d4ed8',
    skyMidTint: '#93c5fd',
    skyHorizonTint: '#e2e8f0',
    skyTintMix: 0.22,
    envMapIntensity: 1.05,
    defaultRoughness: 0.56,
    defaultMetalness: 0.14,
    cssFilterBase: 'contrast(1.06)',
  },
  {
    id: 'cinematic',
    name: 'Cinematic Sunset Film',
    badge: 'ACES Film',
    description: 'Warm amber key light paired with cool slate-blue shadows and dramatic golden atmospheric haze.',
    gradientPreview: 'linear-gradient(135deg, #7c2d12 0%, #ea580c 48%, #334155 100%)',
    materialMode: 'pbr',
    toneMapping: 'aces',
    exposure: 1.14,
    keyColorTint: '#fdba74',
    keyIntensityMult: 1.25,
    hemiSkyTint: '#c7d2fe',
    hemiGroundTint: '#7c2d12',
    hemiIntensityMult: 0.88,
    rimColorTint: '#60a5fa',
    rimIntensity: 0.85,
    fogTint: '#f59e0b',
    fogTintMix: 0.28,
    fogNearScale: 0.72,
    fogFarScale: 0.86,
    skyTopTint: '#312e81',
    skyMidTint: '#c2410c',
    skyHorizonTint: '#fdba74',
    skyTintMix: 0.35,
    envMapIntensity: 0.92,
    defaultRoughness: 0.58,
    defaultMetalness: 0.12,
    cssFilterBase: 'contrast(1.12) saturate(1.1)',
  },
  {
    id: 'synthwave',
    name: 'Synthwave Neon',
    badge: 'Cyber Glow',
    description: 'Electric magenta-cyan dusk lighting with punchy contrast, violet horizon fog, and glossy specular sheen.',
    gradientPreview: 'linear-gradient(135deg, #4c1d95 0%, #ec4899 52%, #22d3ee 100%)',
    materialMode: 'pbr',
    toneMapping: 'aces',
    exposure: 1.26,
    keyColorTint: '#f472b6',
    keyIntensityMult: 1.15,
    hemiSkyTint: '#a855f7',
    hemiGroundTint: '#0e7490',
    hemiIntensityMult: 1.12,
    rimColorTint: '#22d3ee',
    rimIntensity: 1.25,
    fogTint: '#581c87',
    fogTintMix: 0.55,
    fogNearScale: 0.68,
    fogFarScale: 0.82,
    skyTopTint: '#1e1b4b',
    skyMidTint: '#7e22ce',
    skyHorizonTint: '#ec4899',
    skyTintMix: 0.6,
    envMapIntensity: 1.2,
    defaultRoughness: 0.35,
    defaultMetalness: 0.32,
    cssFilterBase: 'saturate(1.28) contrast(1.08)',
  },
  {
    id: 'vintage_sepia',
    name: 'Retro Sepia Film',
    badge: 'Reinhard',
    description: 'Nostalgic warm amber photography look using Reinhard tone mapping and soft cream mist.',
    gradientPreview: 'linear-gradient(135deg, #78350f 0%, #d6b286 55%, #fef3c7 100%)',
    materialMode: 'toon',
    toneMapping: 'reinhard',
    exposure: 1.15,
    keyColorTint: '#fde68a',
    keyIntensityMult: 1.08,
    hemiSkyTint: '#fef3c7',
    hemiGroundTint: '#a8a29e',
    hemiIntensityMult: 1.0,
    rimColorTint: '#fed7aa',
    rimIntensity: 0.45,
    fogTint: '#d6c2a1',
    fogTintMix: 0.45,
    fogNearScale: 0.75,
    fogFarScale: 0.9,
    skyTopTint: '#92400e',
    skyMidTint: '#d6b286',
    skyHorizonTint: '#fef3c7',
    skyTintMix: 0.45,
    envMapIntensity: 0.45,
    defaultRoughness: 0.85,
    defaultMetalness: 0.02,
    cssFilterBase: 'sepia(0.55) contrast(1.05)',
  },
  {
    id: 'noir',
    name: 'Classic Noir (B&W)',
    badge: 'Monochrome',
    description: 'High-contrast silver-screen monochrome with crisp rim lighting and moody atmospheric fog.',
    gradientPreview: 'linear-gradient(135deg, #0f172a 0%, #64748b 52%, #f1f5f9 100%)',
    materialMode: 'pbr',
    toneMapping: 'aces',
    exposure: 1.12,
    keyColorTint: '#f8fafc',
    keyIntensityMult: 1.35,
    hemiSkyTint: '#cbd5e1',
    hemiGroundTint: '#334155',
    hemiIntensityMult: 0.72,
    rimColorTint: '#ffffff',
    rimIntensity: 1.05,
    fogTint: '#475569',
    fogTintMix: 0.45,
    fogNearScale: 0.65,
    fogFarScale: 0.8,
    skyTopTint: '#0f172a',
    skyMidTint: '#475569',
    skyHorizonTint: '#cbd5e1',
    skyTintMix: 0.65,
    envMapIntensity: 0.75,
    defaultRoughness: 0.6,
    defaultMetalness: 0.1,
    cssFilterBase: 'grayscale(1) contrast(1.22)',
  },
  {
    id: 'comic_cel',
    name: 'Bold Comic Cel',
    badge: '2-Band Ink',
    description: 'Punchy two-step comic book cel shading with saturated sky colors and crisp highlight pop.',
    gradientPreview: 'linear-gradient(135deg, #ef4444 0%, #facc15 50%, #3b82f6 100%)',
    materialMode: 'comic',
    toneMapping: 'linear',
    exposure: 1.0,
    keyColorTint: '#ffffff',
    keyIntensityMult: 1.25,
    hemiSkyTint: '#e0f2fe',
    hemiGroundTint: '#bef264',
    hemiIntensityMult: 1.08,
    rimColorTint: '#38bdf8',
    rimIntensity: 0.9,
    fogTintMix: 0,
    fogNearScale: 1.15,
    fogFarScale: 1.2,
    skyTintMix: 0,
    envMapIntensity: 0.4,
    defaultRoughness: 0.9,
    defaultMetalness: 0.0,
    cssFilterBase: 'saturate(1.25) contrast(1.1)',
  },
  {
    id: 'phong',
    name: 'Classic Phong Specular',
    badge: 'Blinn-Phong',
    description: 'Uses true MeshPhongMaterial with crisp glossy specular highlights, cool rim bounce, and retro smooth-shaded depth.',
    gradientPreview: 'linear-gradient(135deg, #1d4ed8 0%, #60a5fa 45%, #f8fafc 100%)',
    materialMode: 'phong',
    toneMapping: 'aces',
    exposure: 1.16,
    keyColorTint: '#ffffff',
    keyIntensityMult: 1.24,
    hemiSkyTint: '#dbeafe',
    hemiGroundTint: '#64748b',
    hemiIntensityMult: 1.05,
    rimColorTint: '#e0f2fe',
    rimIntensity: 0.9,
    fogTint: '#bfdbfe',
    fogTintMix: 0.16,
    fogNearScale: 0.95,
    fogFarScale: 1.05,
    skyTopTint: '#1d4ed8',
    skyMidTint: '#60a5fa',
    skyHorizonTint: '#eff6ff',
    skyTintMix: 0.25,
    envMapIntensity: 0.75,
    defaultRoughness: 0.35,
    defaultMetalness: 0.08,
    shininess: 78,
    specularColor: '#e2e8f0',
    cssFilterBase: 'contrast(1.06) saturate(1.08)',
  },
  {
    id: 'bliss',
    name: 'Bliss Atmospheric',
    badge: 'Bliss Dream',
    description: 'Dreamy ethereal pastel sky, luminous soft morning mist, radiant golden sun diffusion, and airy serene colors inspired by Bliss shaders.',
    gradientPreview: 'linear-gradient(135deg, #93c5fd 0%, #fce7f3 50%, #fef3c7 100%)',
    materialMode: 'pbr',
    toneMapping: 'aces',
    exposure: 1.08,
    keyColorTint: '#fff5e6',
    keyIntensityMult: 1.08,
    hemiSkyTint: '#e0e7ff',
    hemiGroundTint: '#a8a29e',
    hemiIntensityMult: 1.04,
    rimColorTint: '#fbcfe8',
    rimIntensity: 0.82,
    fogTint: '#f5e6f0',
    fogTintMix: 0.34,
    fogNearScale: 0.78,
    fogFarScale: 0.98,
    skyTopTint: '#60a5fa',
    skyMidTint: '#ddd6fe',
    skyHorizonTint: '#fef3c7',
    skyTintMix: 0.56,
    envMapIntensity: 0.85,
    defaultRoughness: 0.78,
    defaultMetalness: 0.02,
    cssFilterBase: 'saturate(1.08) contrast(1.04)',
  },
  {
    id: 'viridescent',
    name: 'Viridescent Emerald',
    badge: 'Viridescent',
    description: 'Lush luminous emerald-and-jade botanical palette with sunlit lime rim bounce, crystal teal atmospheric mist, and vivid foliage depth.',
    gradientPreview: 'linear-gradient(135deg, #065f46 0%, #10b981 48%, #bef264 100%)',
    materialMode: 'pbr',
    toneMapping: 'aces',
    exposure: 1.2,
    keyColorTint: '#ecfccb',
    keyIntensityMult: 1.22,
    hemiSkyTint: '#a7f3d0',
    hemiGroundTint: '#14532d',
    hemiIntensityMult: 1.16,
    rimColorTint: '#bef264',
    rimIntensity: 0.95,
    fogTint: '#6ee7b7',
    fogTintMix: 0.34,
    fogNearScale: 0.74,
    fogFarScale: 0.92,
    skyTopTint: '#047857',
    skyMidTint: '#34d399',
    skyHorizonTint: '#d9f99d',
    skyTintMix: 0.48,
    envMapIntensity: 0.88,
    defaultRoughness: 0.58,
    defaultMetalness: 0.08,
    cssFilterBase: 'saturate(1.24) contrast(1.05)',
  },
  {
    id: 'lambert',
    name: 'Soft Lambert Matte',
    badge: 'Lambert',
    description: 'Velvety matte Gouraud-style diffuse shading using MeshLambertMaterial with zero harsh specular glare.',
    gradientPreview: 'linear-gradient(135deg, #64748b 0%, #cbd5e1 55%, #f5f5f4 100%)',
    materialMode: 'lambert',
    toneMapping: 'reinhard',
    exposure: 1.18,
    keyColorTint: '#fefce8',
    keyIntensityMult: 1.12,
    hemiSkyTint: '#e2e8f0',
    hemiGroundTint: '#94a3b8',
    hemiIntensityMult: 1.14,
    rimColorTint: '#cbd5e1',
    rimIntensity: 0.3,
    fogTint: '#e2e8f0',
    fogTintMix: 0.2,
    fogNearScale: 0.9,
    fogFarScale: 1.05,
    skyTintMix: 0.12,
    envMapIntensity: 0.2,
    defaultRoughness: 1.0,
    defaultMetalness: 0.0,
    cssFilterBase: 'contrast(0.98) saturate(0.94)',
  },
  {
    id: 'wireframe',
    name: 'Blueprint Wireframe',
    badge: 'Dev Mesh',
    description: 'Reveals live 3D mesh topology across plaza buildings, vehicles, and props as glowing cyan CAD wireframes.',
    gradientPreview: 'linear-gradient(135deg, #082f49 0%, #0284c7 50%, #22d3ee 100%)',
    materialMode: 'wireframe',
    toneMapping: 'linear',
    exposure: 1.1,
    keyColorTint: '#67e8f9',
    keyIntensityMult: 1.2,
    hemiSkyTint: '#0ea5e9',
    hemiGroundTint: '#0c4a6e',
    hemiIntensityMult: 1.0,
    rimColorTint: '#22d3ee',
    rimIntensity: 1.1,
    fogTint: '#082f49',
    fogTintMix: 0.78,
    fogNearScale: 0.65,
    fogFarScale: 0.85,
    skyTopTint: '#020617',
    skyMidTint: '#082f49',
    skyHorizonTint: '#0369a1',
    skyTintMix: 0.85,
    envMapIntensity: 0.2,
    defaultRoughness: 0.5,
    defaultMetalness: 0.2,
    cssFilterBase: 'contrast(1.12) saturate(1.15)',
  },
];

const VALID_TEXTURE_PACK_IDS = new Set<string>([
  'default',
  'minecraft',
  'reallife',
  'vaporwave',
  'pastel_cozy',
  'custom',
]);

const VALID_SHADER_IDS = new Set<string>(WORLD_SHADERS.map((s) => s.id));

export function isValidTexturePackId(id: unknown): id is TexturePackId {
  return typeof id === 'string' && VALID_TEXTURE_PACK_IDS.has(id);
}

export function isValidWorldShaderId(id: unknown): id is WorldShaderId {
  return typeof id === 'string' && VALID_SHADER_IDS.has(id);
}

export function getTexturePackById(id: TexturePackId | string | undefined): TexturePackDefinition {
  if (id === 'custom') {
    return {
      ...TEXTURE_PACKS[0],
      id: 'custom',
      name: 'Custom Resource Pack',
      shortLabel: 'Custom',
      description: 'User-uploaded custom PNG/JPG surface textures applied across Mahigo Plaza.',
    };
  }
  return TEXTURE_PACKS.find((p) => p.id === id) ?? TEXTURE_PACKS[0];
}

export function getWorldShaderById(id: WorldShaderId | string | undefined): WorldShaderDefinition {
  return WORLD_SHADERS.find((s) => s.id === id) ?? WORLD_SHADERS[0];
}

function clamp(n: number, min: number, max: number, fallback: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeShaderSettings(raw?: Partial<ShaderSettings> | null): ShaderSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SHADER_SETTINGS };
  return {
    exposure: clamp(raw.exposure ?? 1, 0.6, 1.6, 1),
    fogDensity: clamp(raw.fogDensity ?? 1, 0, 2, 1),
    saturation: clamp(raw.saturation ?? 1, 0, 1.8, 1),
    contrast: clamp(raw.contrast ?? 1, 0.7, 1.5, 1),
  };
}

export function isSafeImageDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length > 900_000) return false;
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value);
}

export function sanitizeCustomTextureOverrides(
  raw?: Partial<CustomTextureOverrides> | null,
): CustomTextureOverrides {
  if (!raw || typeof raw !== 'object') return {};
  const out: CustomTextureOverrides = {};
  if (isSafeImageDataUrl(raw.plazaDataUrl)) out.plazaDataUrl = raw.plazaDataUrl;
  if (isSafeImageDataUrl(raw.groundDataUrl)) out.groundDataUrl = raw.groundDataUrl;
  if (isSafeImageDataUrl(raw.roadDataUrl)) out.roadDataUrl = raw.roadDataUrl;
  if (isSafeImageDataUrl(raw.woodDataUrl)) out.woodDataUrl = raw.woodDataUrl;
  if (typeof raw.pixelated === 'boolean') out.pixelated = raw.pixelated;
  return out;
}

export function buildCanvasCssFilter(
  shader: WorldShaderDefinition,
  settings: ShaderSettings,
): string {
  const parts: string[] = [];
  if (shader.cssFilterBase.trim().length > 0) {
    parts.push(shader.cssFilterBase.trim());
  }
  if (Math.abs(settings.saturation - 1) > 0.01) {
    parts.push(`saturate(${settings.saturation.toFixed(2)})`);
  }
  if (Math.abs(settings.contrast - 1) > 0.01) {
    parts.push(`contrast(${settings.contrast.toFixed(2)})`);
  }
  return parts.join(' ');
}
