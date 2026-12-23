import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SHADER_SETTINGS,
  MOD_CREATOR_CREDIT,
  MOD_CREATOR_NAME,
  TEXTURE_PACKS,
  WORLD_SHADERS,
  buildCanvasCssFilter,
  getTexturePackById,
  getWorldShaderById,
  isSafeImageDataUrl,
  isValidTexturePackId,
  isValidWorldShaderId,
  sanitizeCustomTextureOverrides,
  sanitizeShaderSettings,
} from './visualPacks';

test('visualPacks creator credit mentions Joshua P. Cameron', () => {
  assert.equal(MOD_CREATOR_NAME, 'Joshua P. Cameron');
  assert.match(MOD_CREATOR_CREDIT, /MLJoshua Mods/i);
  assert.match(MOD_CREATOR_CREDIT, /Joshua P\. Cameron/);
});

test('visualPacks includes Minecraft, Real Life, and Default texture packs', () => {
  const ids = TEXTURE_PACKS.map((p) => p.id);
  assert.ok(ids.includes('default'));
  assert.ok(ids.includes('minecraft'));
  assert.ok(ids.includes('reallife'));
  assert.equal(getTexturePackById('minecraft').pixelated, true);
  assert.equal(getTexturePackById('reallife').pixelated, false);
  assert.equal(getTexturePackById('custom').id, 'custom');
  assert.equal(getTexturePackById('unknown-pack').id, 'default');
  assert.equal(isValidTexturePackId('minecraft'), true);
  assert.equal(isValidTexturePackId('bad'), false);
});

test('visualPacks includes BSL, Real Life PBR, Noir, and Comic Cel shaders', () => {
  const ids = WORLD_SHADERS.map((s) => s.id);
  assert.ok(ids.includes('default'));
  assert.ok(ids.includes('minecraft_bsl'));
  assert.ok(ids.includes('reallife_pbr'));
  assert.ok(ids.includes('noir'));
  assert.ok(ids.includes('comic_cel'));
  assert.equal(getWorldShaderById('reallife_pbr').materialMode, 'pbr');
  assert.equal(getWorldShaderById('comic_cel').materialMode, 'comic');
  assert.equal(getWorldShaderById('default').materialMode, 'toon');
  assert.equal(isValidWorldShaderId('synthwave'), true);
  assert.equal(isValidWorldShaderId('invalid-shader'), false);
});

test('sanitizeShaderSettings clamps out-of-range and invalid values safely', () => {
  const sanitized = sanitizeShaderSettings({
    exposure: 99,
    fogDensity: -5,
    saturation: Number.NaN,
    contrast: 0.2,
  });
  assert.equal(sanitized.exposure, 1.6);
  assert.equal(sanitized.fogDensity, 0);
  assert.equal(sanitized.saturation, DEFAULT_SHADER_SETTINGS.saturation);
  assert.equal(sanitized.contrast, 0.7);
});

test('isSafeImageDataUrl and sanitizeCustomTextureOverrides block unsafe URLs', () => {
  const validPng = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal(isSafeImageDataUrl(validPng), true);
  assert.equal(isSafeImageDataUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageDataUrl('https://evil.example/x.png'), false);
  assert.equal(isSafeImageDataUrl('data:image/svg+xml;base64,PHN2Zz4='), false);

  const out = sanitizeCustomTextureOverrides({
    plazaDataUrl: validPng,
    roadDataUrl: 'javascript:alert(1)',
    pixelated: true,
  });
  assert.equal(out.plazaDataUrl, validPng);
  assert.equal(out.roadDataUrl, undefined);
  assert.equal(out.pixelated, true);
});

test('buildCanvasCssFilter combines shader base filter and non-default sliders', () => {
  const noir = getWorldShaderById('noir');
  assert.equal(
    buildCanvasCssFilter(noir, DEFAULT_SHADER_SETTINGS),
    'grayscale(1) contrast(1.22)',
  );
  assert.equal(
    buildCanvasCssFilter(getWorldShaderById('default'), DEFAULT_SHADER_SETTINGS),
    '',
  );
  assert.equal(
    buildCanvasCssFilter(getWorldShaderById('default'), {
      ...DEFAULT_SHADER_SETTINGS,
      saturation: 1.5,
      contrast: 1.2,
    }),
    'saturate(1.50) contrast(1.20)',
  );
});
