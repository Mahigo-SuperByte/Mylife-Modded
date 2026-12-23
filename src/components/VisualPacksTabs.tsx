import React, { useEffect, useRef } from 'react';
import { Check, Layers, RotateCcw, Sparkles, Upload, Trash2 } from 'lucide-react';
import {
  DEFAULT_SHADER_SETTINGS,
  MOD_CREATOR_CREDIT,
  TEXTURE_PACKS,
  WORLD_SHADERS,
  isSafeImageDataUrl,
  type CustomTextureOverrides,
  type ShaderSettings,
  type TexturePackId,
  type WorldShaderId,
} from '../game/visualPacks';
import { drawPackSurfaceToCanvas, type PackSurfaceRole } from '../three/visualPackEngine';
import type { DeveloperModState } from '../game/modManager';
import { switchAudio } from '../audio/switchAudio';

const TextureSwatch: React.FC<{
  packId: TexturePackId;
  role: PackSurfaceRole;
  customUrl?: string;
  pixelated?: boolean;
  label: string;
}> = ({ packId, role, customUrl, pixelated, label }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (customUrl) {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const img = new Image();
      img.onload = () => {
        ctx.imageSmoothingEnabled = !pixelated;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = customUrl;
      return;
    }
    drawPackSurfaceToCanvas(canvas, packId === 'custom' ? 'default' : packId, role);
  }, [packId, role, customUrl, pixelated]);

  return (
    <div className="flex flex-col items-center gap-1">
      <canvas
        ref={canvasRef}
        width={48}
        height={48}
        className={`w-10 h-10 rounded-lg border border-white/15 bg-slate-800 ${
          pixelated ? '[image-rendering:pixelated]' : ''
        }`}
      />
      <span className="text-[10px] text-slate-400">{label}</span>
    </div>
  );
};

interface TexturePacksTabProps {
  devState: DeveloperModState;
  onChangeDevState: (next: DeveloperModState) => void;
  onNotify: (message: string) => void;
}

export const TexturePacksTab: React.FC<TexturePacksTabProps> = ({
  devState,
  onChangeDevState,
  onNotify,
}) => {
  const activeId = devState.texturePackId;
  const overrides = devState.customTextureOverrides;

  const selectPack = (packId: TexturePackId, label: string) => {
    switchAudio.playUiClick();
    onChangeDevState({ ...devState, texturePackId: packId });
    onNotify(`Texture Pack switched to ${label}`);
  };

  const handleUploadSurface = (
    key: keyof Pick<
      CustomTextureOverrides,
      'plazaDataUrl' | 'groundDataUrl' | 'roadDataUrl' | 'woodDataUrl'
    >,
    label: string,
    file: File | undefined,
  ) => {
    if (!file) return;
    if (file.size > 600_000) {
      switchAudio.playUiBack();
      onNotify(`${label} image is too large (max 600 KB PNG/JPG).`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!isSafeImageDataUrl(result)) {
        switchAudio.playUiBack();
        onNotify(`Please choose a valid PNG, JPG, WebP, or GIF image for ${label}.`);
        return;
      }
      const nextOverrides: CustomTextureOverrides = {
        ...overrides,
        [key]: result,
      };
      onChangeDevState({
        ...devState,
        texturePackId: 'custom',
        customTextureOverrides: nextOverrides,
      });
      switchAudio.playPurchaseFanfare();
      onNotify(`Applied custom ${label} texture`);
    };
    reader.readAsDataURL(file);
  };

  const customSlots: Array<{
    key: 'plazaDataUrl' | 'groundDataUrl' | 'roadDataUrl' | 'woodDataUrl';
    role: PackSurfaceRole;
    label: string;
  }> = [
    { key: 'plazaDataUrl', role: 'plaza', label: 'Plaza Stone' },
    { key: 'groundDataUrl', role: 'ground', label: 'Grass / Ground' },
    { key: 'roadDataUrl', role: 'road', label: 'Road Asphalt' },
    { key: 'woodDataUrl', role: 'wood', label: 'Interior Wood' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-300" />
            <span>Texture Packs / Resource Packs</span>
          </h3>
          <p className="text-xs text-slate-400">
            Swap world surfaces instantly — from Minecraft-style 16×16 pixel blocks to Real Life architectural stone and asphalt. {MOD_CREATOR_CREDIT}.
          </p>
        </div>
        <button
          type="button"
          data-testid="reset-texture-pack-btn"
          onClick={() => selectPack('default', 'Mahigo Default (Toon)')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-white/10"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Default</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {TEXTURE_PACKS.map((pack) => {
          const isActive = activeId === pack.id;
          return (
            <button
              key={pack.id}
              type="button"
              data-testid={`texture-pack-${pack.id}`}
              aria-pressed={isActive}
              onClick={() => selectPack(pack.id, pack.name)}
              className={`text-left p-4 rounded-xl border transition-all flex flex-col gap-3 ${
                isActive
                  ? 'bg-violet-950/55 border-violet-400 shadow-lg shadow-violet-900/25'
                  : 'bg-slate-950/60 border-white/10 hover:border-violet-400/50 hover:bg-slate-800/70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">{pack.name}</span>
                    {pack.pixelated && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-200">
                        16×16 Pixel
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{pack.description}</p>
                </div>
                {isActive && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-600 text-white text-[11px] font-bold shrink-0">
                    <Check className="w-3 h-3" />
                    <span>Active</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 pt-1">
                <TextureSwatch packId={pack.id} role="plaza" pixelated={pack.pixelated} label="Plaza" />
                <TextureSwatch packId={pack.id} role="ground" pixelated={pack.pixelated} label="Grass" />
                <TextureSwatch packId={pack.id} role="road" pixelated={pack.pixelated} label="Road" />
                <TextureSwatch packId={pack.id} role="wood" pixelated={pack.pixelated} label="Wood" />
              </div>
            </button>
          );
        })}
      </div>

      <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-amber-300" />
              <span>Custom Resource Pack Upload (PNG / JPG / WebP)</span>
            </h4>
            <p className="text-[11px] text-slate-400">
              Upload your own tileable textures (max 600 KB each). Automatically activates the Custom Resource Pack.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={Boolean(overrides.pixelated)}
              onChange={(e) => {
                onChangeDevState({
                  ...devState,
                  customTextureOverrides: {
                    ...overrides,
                    pixelated: e.target.checked,
                  },
                });
              }}
              className="rounded border-slate-600 bg-slate-800 text-violet-500"
            />
            <span>Force Pixelated (Minecraft Filter)</span>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {customSlots.map((slot) => {
            const url = overrides[slot.key];
            return (
              <div
                key={slot.key}
                className="p-3 rounded-lg bg-slate-900 border border-white/10 flex flex-col items-center gap-2"
              >
                <TextureSwatch
                  packId={url ? 'custom' : activeId}
                  role={slot.role}
                  customUrl={url}
                  pixelated={Boolean(overrides.pixelated)}
                  label={slot.label}
                />
                <div className="flex items-center gap-1.5">
                  <label className="px-2.5 py-1 rounded-md bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold cursor-pointer">
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        handleUploadSurface(slot.key, slot.label, f);
                      }}
                    />
                  </label>
                  {url && (
                    <button
                      type="button"
                      aria-label={`Clear ${slot.label} texture`}
                      onClick={() => {
                        const nextOverrides = { ...overrides };
                        delete nextOverrides[slot.key];
                        onChangeDevState({
                          ...devState,
                          customTextureOverrides: nextOverrides,
                        });
                      }}
                      className="p-1 rounded-md bg-slate-800 hover:bg-rose-600 text-slate-300 hover:text-white"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface WorldShadersTabProps {
  devState: DeveloperModState;
  onChangeDevState: (next: DeveloperModState) => void;
  onNotify: (message: string) => void;
}

export const WorldShadersTab: React.FC<WorldShadersTabProps> = ({
  devState,
  onChangeDevState,
  onNotify,
}) => {
  const activeShaderId = devState.worldShaderId;
  const settings = devState.shaderSettings;

  const selectShader = (shaderId: WorldShaderId, name: string) => {
    switchAudio.playUiClick();
    onChangeDevState({ ...devState, worldShaderId: shaderId });
    onNotify(`World Shader switched to ${name}`);
  };

  const updateSetting = (key: keyof ShaderSettings, val: number) => {
    onChangeDevState({
      ...devState,
      shaderSettings: {
        ...settings,
        [key]: val,
      },
    });
  };

  const resetAllShaders = () => {
    switchAudio.playUiClick();
    onChangeDevState({
      ...devState,
      worldShaderId: 'default',
      shaderSettings: { ...DEFAULT_SHADER_SETTINGS },
    });
    onNotify('Reset World Shader & tuning to default');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span>World Shaders &amp; Lighting Pipeline</span>
          </h3>
          <p className="text-xs text-slate-400">
            Change real-time shading mode, tone mapping, lighting mood, fog, and material reflections across the 3D world. {MOD_CREATOR_CREDIT}.
          </p>
        </div>
        <button
          type="button"
          data-testid="reset-shader-btn"
          onClick={resetAllShaders}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-white/10"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Shaders</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {WORLD_SHADERS.map((shader) => {
          const isActive = activeShaderId === shader.id;
          return (
            <button
              key={shader.id}
              type="button"
              data-testid={`world-shader-${shader.id}`}
              aria-pressed={isActive}
              onClick={() => selectShader(shader.id, shader.name)}
              className={`text-left rounded-xl border overflow-hidden transition-all ${
                isActive
                  ? 'bg-violet-950/55 border-violet-400 shadow-lg shadow-violet-900/25'
                  : 'bg-slate-950/60 border-white/10 hover:border-violet-400/50 hover:bg-slate-800/70'
              }`}
            >
              <div
                className="h-12 w-full flex items-center justify-between px-3.5"
                style={{ background: shader.gradientPreview }}
              >
                <span className="px-2 py-0.5 rounded bg-slate-950/75 text-white text-[10px] font-bold">
                  {shader.badge}
                </span>
                {isActive && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-600 text-white text-[11px] font-bold shadow">
                    <Check className="w-3 h-3" />
                    <span>Active</span>
                  </span>
                )}
              </div>
              <div className="p-3.5">
                <div className="text-sm font-bold text-white">{shader.name}</div>
                <p className="text-xs text-slate-300 mt-1">{shader.description}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="p-4 rounded-xl bg-slate-950/60 border border-white/10 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-white">Live Shader Tuning</h4>
          <button
            type="button"
            onClick={() => {
              switchAudio.playUiClick();
              onChangeDevState({
                ...devState,
                shaderSettings: { ...DEFAULT_SHADER_SETTINGS },
              });
            }}
            className="text-[11px] font-semibold text-violet-300 hover:text-violet-200"
          >
            Reset Sliders
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 font-semibold">Exposure</span>
              <span className="font-mono-num text-violet-300">{settings.exposure.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.05}
              value={settings.exposure}
              onChange={(e) => updateSetting('exposure', Number(e.target.value))}
              className="w-full accent-violet-500"
            />
          </label>

          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 font-semibold">Atmosphere Fog</span>
              <span className="font-mono-num text-violet-300">{settings.fogDensity.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.1}
              value={settings.fogDensity}
              onChange={(e) => updateSetting('fogDensity', Number(e.target.value))}
              className="w-full accent-violet-500"
            />
          </label>

          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 font-semibold">Color Saturation</span>
              <span className="font-mono-num text-violet-300">{settings.saturation.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0}
              max={1.8}
              step={0.05}
              value={settings.saturation}
              onChange={(e) => updateSetting('saturation', Number(e.target.value))}
              className="w-full accent-violet-500"
            />
          </label>

          <label className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300 font-semibold">Contrast</span>
              <span className="font-mono-num text-violet-300">{settings.contrast.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.5}
              step={0.05}
              value={settings.contrast}
              onChange={(e) => updateSetting('contrast', Number(e.target.value))}
              className="w-full accent-violet-500"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
