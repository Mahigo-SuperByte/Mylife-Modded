import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GAME_DISPLAY_NAME,
  MOD_PROVIDER_NAME,
  MLBC_OPCODES,
  MAX_MLBC_COIN_BONUS,
  createSampleMljArchive,
  decodeMljBytecode,
  disassembleMljBytecode,
  encodeMljBytecode,
  executeMljBytecode,
  packMljArchive,
  safeJsonParse,
  sanitizeArchivePath,
  unpackMljArchive,
} from './mljArchive';
import {
  DEFAULT_DEV_MOD_STATE,
  computeEffectiveModBundle,
  parsedArchiveToInstalledMod,
  resolveEffectiveNpcGreeting,
  resolveEffectiveUiStrings,
  upsertInstalledMod,
} from './modManager';
import { getUiStrings } from './i18n';
import { findNearestInteractable } from './worldData';

describe('mljArchive security & path sanitization', () => {
  it('blocks Zip-Slip and unsafe archive paths while allowing clean relative paths', () => {
    assert.equal(sanitizeArchivePath('data/npcs.json'), 'data/npcs.json');
    assert.equal(sanitizeArchivePath('./metadata.json'), 'metadata.json');
    assert.equal(sanitizeArchivePath('bytecode/mod.mlbc'), 'bytecode/mod.mlbc');
    assert.equal(sanitizeArchivePath('../secret.json'), null);
    assert.equal(sanitizeArchivePath('data/../../etc/passwd'), null);
    assert.equal(sanitizeArchivePath('/etc/passwd'), null);
    assert.equal(sanitizeArchivePath('data\\windows.json'), null);
    assert.equal(sanitizeArchivePath('bad\0name.json'), null);
  });

  it('strips prototype pollution keys in safeJsonParse', () => {
    const raw = '{"name":"Safe","__proto__":{"polluted":true},"constructor":{"bad":1},"prototype":{"evil":2}}';
    const parsed = safeJsonParse<Record<string, unknown>>(raw);
    assert.ok(parsed);
    assert.equal(parsed.name, 'Safe');
    assert.equal(({} as Record<string, unknown>).polluted, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(parsed, '__proto__'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(parsed, 'constructor'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(parsed, 'prototype'), false);
  });
});

describe('MLBC binary bytecode encode / decode / VM execution', () => {
  it('round-trips instructions, disassembles cleanly, and caps coin bonus', () => {
    const raw = encodeMljBytecode([
      { op: MLBC_OPCODES.LOG, argA: 'Booting MLJoshua-Mods sample' },
      { op: MLBC_OPCODES.SET_BANNER, argA: 'Modded Banner Live' },
      { op: MLBC_OPCODES.SET_DIALOG, argA: 'npc-guide', argB: 'Hello from MLBC!' },
      { op: MLBC_OPCODES.SET_UI_STRING, argA: 'play', argB: 'Jump In' },
      { op: MLBC_OPCODES.SET_COINS_BONUS, argA: '99999' },
      {
        op: MLBC_OPCODES.SPAWN_NPC,
        argA: JSON.stringify({
          id: 'mod-npc:bc-bot',
          name: 'ByteBot',
          role: 'Bytecode Tester',
          x: 2,
          z: 5,
          shirtColor: '#38bdf8',
          pantsColor: '#1e293b',
          greeting: 'Compiled from MLBC!',
        }),
      },
      {
        op: MLBC_OPCODES.SPAWN_VEHICLE,
        argA: JSON.stringify({
          id: 'mod-veh:bc-car',
          name: 'Byte Racer',
          kind: 'sedan',
          primaryColor: '#ef4444',
          speed: 0.03,
          progress: 0.25,
        }),
      },
      { op: MLBC_OPCODES.HALT },
      { op: MLBC_OPCODES.SET_BANNER, argA: 'Should never execute after HALT' },
    ]);

    const program = decodeMljBytecode(raw);
    assert.equal(program.version, 1);
    assert.equal(program.instructions.length, 9);

    const asm = disassembleMljBytecode(program);
    assert.match(asm, /SET_DIALOG/);
    assert.match(asm, /HALT/);

    const result = executeMljBytecode(program);
    assert.equal(result.ok, true);
    assert.equal(result.bannerText, 'Modded Banner Live');
    assert.equal(result.dialogs['npc-guide'], 'Hello from MLBC!');
    assert.equal(result.uiStrings.play, 'Jump In');
    assert.equal(result.coinBonus, MAX_MLBC_COIN_BONUS);
    assert.equal(result.npcs.length, 1);
    assert.equal(result.npcs[0].name, 'ByteBot');
    assert.equal(result.vehicles.length, 1);
    assert.equal(result.vehicles[0].name, 'Byte Racer');
  });

  it('rejects invalid magic bytes', () => {
    assert.throws(() => decodeMljBytecode(new Uint8Array([0x00, 0x01, 0x02, 0x03, 0x01, 0x00])));
  });
});

describe('.mlj archive pack / unpack & sample pack', () => {
  it('unpacks createSampleMljArchive() with metadata, icon, NPC, vehicle, dialog, and bytecode', async () => {
    const sample = createSampleMljArchive();
    assert.equal(sample.bytes.length > 100, true);
    assert.match(sample.fileName, /\.mlj$/);

    const parsed = await unpackMljArchive(sample.fileName, sample.bytes);
    assert.equal(parsed.rawFormat, 'zip');
    assert.equal(parsed.metadata.provider, MOD_PROVIDER_NAME);
    assert.equal(parsed.metadata.gameName, GAME_DISPLAY_NAME);
    assert.equal(parsed.metadata.name, 'MLJoshua Starter Pack');
    assert.ok(parsed.iconDataUrl?.startsWith('data:image/svg+xml'));
    assert.ok(parsed.npcs.some((n) => n.name === 'Joshua (Mod Host)'));
    assert.ok(parsed.vehicles.some((v) => v.name === 'MLJ Turbo Cruiser'));
    assert.ok(parsed.dialogs.npcGreetings?.['npc-jasmine']);
    assert.ok(parsed.bytecode);
    assert.equal(parsed.bytecodeResult?.ok, true);
    assert.ok(parsed.bytecodeResult?.dialogs['npc-guide']);
    assert.ok(parsed.entries.some((e) => e.path === 'metadata.json'));
    assert.ok(parsed.entries.some((e) => e.path === 'bytecode/mod.mlbc'));
  });

  it('packs custom mod archive and sanitizes SVG icon scripts on unpack', async () => {
    const packed = packMljArchive({
      metadata: {
        id: 'test-pack',
        name: 'Test Mod Pack',
        version: '1.2.3',
        author: 'Tester',
        provider: MOD_PROVIDER_NAME,
        description: 'Round-trip verification pack',
        gameName: GAME_DISPLAY_NAME,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      iconSvg: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><circle onload="evil()" cx="10" cy="10" r="8" fill="#0ea5e9"/></svg>',
      dialogs: {
        bannerText: 'Custom Banner',
        npcGreetings: { 'npc-guide': 'Welcome to Test Pack!' },
      },
      npcs: [
        {
          id: 'mod-npc:test-guide',
          name: 'Test Guide',
          role: 'QA NPC',
          x: 4,
          z: 4,
          yaw: 0,
          shirtColor: '#10b981',
          pantsColor: '#1f2937',
          randomWander: false,
          greeting: 'Hi from Test Guide!',
        },
      ],
      vehicles: [
        {
          id: 'mod-veh:test-bus',
          name: 'Test Express',
          kind: 'bus',
          primaryColor: '#f59e0b',
          speed: 0.02,
          progress: 0.5,
        },
      ],
      shopItems: [
        {
          id: 'mod-item:test-cola',
          buildingId: 'shwapno',
          name: 'Mod Cola',
          price: 15,
          description: 'Fizzy test beverage',
          category: 'food',
        },
      ],
      bytecodeInstructions: [
        { op: MLBC_OPCODES.LOG, argA: 'Loaded Test Mod Pack' },
        { op: MLBC_OPCODES.HALT },
      ],
    });

    const parsed = await unpackMljArchive('test-pack.mlj', packed);
    assert.equal(parsed.metadata.name, 'Test Mod Pack');
    assert.equal(parsed.shopItems.length, 1);
    assert.equal(parsed.shopItems[0].name, 'Mod Cola');

    // Decode icon SVG data URL and verify script / onload stripped
    assert.ok(parsed.iconDataUrl);
    const decodedSvg = decodeURIComponent(parsed.iconDataUrl.split(',')[1] ?? '');
    assert.equal(/<script/i.test(decodedSvg), false);
    assert.equal(/onload=/i.test(decodedSvg), false);
  });

  it('supports JSON-envelope .mlj fallback and rejects corrupted archives', async () => {
    const jsonEnvelope = new TextEncoder().encode(
      JSON.stringify({
        metadata: {
          format: 'mlj-v1',
          id: 'json-mod',
          name: 'JSON Envelope Mod',
          version: '1.0.0',
          author: 'MLJoshua',
          provider: MOD_PROVIDER_NAME,
          description: 'Fallback test',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
        dialogs: { npcGreetings: { 'npc-guide': 'Envelope hello!' } },
      }),
    );

    const parsed = await unpackMljArchive('envelope.mlj', jsonEnvelope);
    assert.equal(parsed.rawFormat, 'json-envelope');
    assert.equal(parsed.dialogs.npcGreetings?.['npc-guide'], 'Envelope hello!');

    await assert.rejects(() => unpackMljArchive('bad.mlj', new Uint8Array([0xde, 0xad, 0xbe, 0xef])));
  });
});

describe('modManager merge priority & custom NPC interaction', () => {
  it('gives direct Developer Tools edits priority over installed mods and skips disabled mods', async () => {
    const sample = createSampleMljArchive();
    const parsed = await unpackMljArchive(sample.fileName, sample.bytes);
    const installed = parsedArchiveToInstalledMod(parsed);

    let state = upsertInstalledMod({ ...DEFAULT_DEV_MOD_STATE }, installed);
    state = {
      ...state,
      npcGreetingOverrides: { 'npc-guide': 'Direct Override Wins!' },
      uiStringOverrides: { play: 'Custom Play' },
    };

    const enabledBundle = computeEffectiveModBundle(state);
    assert.equal(enabledBundle.activeModCount, 1);
    assert.equal(
      resolveEffectiveNpcGreeting('npc-guide', 'Default', enabledBundle.npcGreetingOverrides),
      'Direct Override Wins!',
    );
    assert.equal(
      resolveEffectiveUiStrings(getUiStrings('en'), enabledBundle.uiStringOverrides).play,
      'Custom Play',
    );
    assert.equal(enabledBundle.customNpcDefs.length, 1);
    assert.equal(enabledBundle.customVehicles.length, 1);

    // Confirm findNearestInteractable finds the custom mod NPC when player stands nearby
    const customNpc = enabledBundle.customNpcDefs[0];
    const target = findNearestInteractable(
      customNpc.x + 0.5,
      customNpc.z,
      'plaza',
      [{ id: customNpc.id, x: customNpc.x, z: customNpc.z }],
      'day',
      [],
      [],
      enabledBundle.customNpcDefs,
    );
    assert.ok(target);
    assert.equal(target.type, 'talk_npc');
    if (target.type === 'talk_npc') {
      assert.equal(target.npc.id, customNpc.id);
    }

    // Disabling the mod hides its NPCs & vehicles while keeping direct overrides
    const disabledState = {
      ...state,
      installedMods: state.installedMods.map((m) => ({ ...m, enabled: false })),
    };
    const disabledBundle = computeEffectiveModBundle(disabledState);
    assert.equal(disabledBundle.activeModCount, 0);
    assert.equal(disabledBundle.customNpcDefs.length, 0);
    assert.equal(disabledBundle.customVehicles.length, 0);
    assert.equal(disabledBundle.npcGreetingOverrides['npc-guide'], 'Direct Override Wins!');
  });
});
