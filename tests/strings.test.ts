import { describe, expect, it } from 'vitest';
import { AtlasBuilder } from '../src/art/atlas';
import { buildFonts, measure, resolveChar } from '../src/art/font';
import { DOCK_MIN_W } from '../src/config';
import { PERK_PICKER_SECONDS, TROPHY_STEP } from '../src/game/balance';
import { BIOMES } from '../src/game/biomes';
import { ORES } from '../src/game/ores';
import { UPGRADES } from '../src/game/shop';
import { CARD_IDS } from '../src/game/prestige';
import { TREE } from '../src/game/tree';
import { PICK_TIER_MULT } from '../src/game/workshop';
import { ALL_STRINGS, biomeName, blueprintText, cardCost, cardGain, cardName, nodeName, nodeText, oreName, t, trophyText, unlockText, upgradeBlurb, upgradeEffect, upgradeName } from '../src/ui/strings';

describe('string table', () => {
  it('fills in arguments', () => {
    expect(t('hud.depth', 12)).toBe('Depth 12 m');
    expect(t('biome.range', 'Stone', 100, 200)).toBe('Stone: 100-200 m');
    expect(t('tab.shop')).toBe('Shop');
  });

  it('has words for every biome, ore and shop line', () => {
    for (const b of BIOMES) expect(biomeName(b.id), b.id).not.toContain('.');
    for (const o of ORES.slice(1)) expect(oreName(o.key), o.key).not.toContain('.');
    for (const u of UPGRADES) {
      expect(upgradeName(u.id), u.id).not.toContain('upgrade.');
      expect(upgradeBlurb(u.id), u.id).not.toContain('upgrade.');
      expect(upgradeEffect(u.id, 0), u.id).not.toContain('upgrade.');
      expect(upgradeEffect(u.id, 1)).not.toBe(upgradeEffect(u.id, 0));
    }
    expect(upgradeEffect('reach', 0)).toBe('one tile');
    expect(upgradeEffect('pickPower', 0)).toBe('1 damage');
    expect(upgradeEffect('valueStone', 2)).toBe('x1.5 value');
    expect(unlockText({ kind: 'depth', meters: 100 })).toBe('Reach 100 m');
  });

  it('has words for every node of the tree and every Shift card, numbers from the data', () => {
    for (const n of TREE) {
      expect(nodeName(n.id), n.id).not.toContain('tree.');
      expect(nodeText(n.id), n.id).not.toMatch(/tree\.|\{|undefined|NaN/);
    }
    for (const id of CARD_IDS) {
      expect(cardName(id), id).not.toContain('card.');
      for (const text of [cardGain(id), cardCost(id)]) expect(text, id).not.toMatch(/card\.|\{|undefined|NaN|\+-/);
    }
    expect(trophyText('pick')).toBe(`+${Math.round(TROPHY_STEP * 100)}% pick damage`);
    expect(blueprintText('copperPick')).toBe(`x${PICK_TIER_MULT} pick power. Ore gives way twice as fast.`);
    expect(blueprintText('perkPicker')).toContain(`wait ${PERK_PICKER_SECONDS} seconds`);
    expect(nodeText('heavierHead')).toBe('+15% pick power');
    expect(nodeText('titansGrip')).toBe('x1.4 pick power');
    expect(nodeText('seedMoney')).toBe('Every run starts with $500');
    expect(nodeText('plateTectonics')).toBe('A cave-in of 40 tiles or more has a 25% chance to bring up a Plate Core');
    expect(cardGain('brittleWorld')).toBe('Cave-ins pay +50%');
    expect(cardCost('brittleWorld')).toBe('Rock HP +15%');
    expect(cardGain('quietEarth')).toBe('+50% pick power');
    expect(cardCost('quietEarth')).toBe('Cave-ins pay 40% less');
    expect(cardCost('narrowShaft')).toBe('The shaft is 22 tiles wide');
  });

  it('uses only characters the bitmap font has', () => {
    for (const [id, text] of Object.entries(ALL_STRINGS)) {
      for (const ch of text.replace(/\{\d\}/g, '')) expect(resolveChar(ch), `"${ch}" in ${id}`).toBe(ch);
    }
  });

  it('shop text fits its row in the narrowest dock', () => {
    buildFonts(new AtlasBuilder());
    // dock 208 px: the row has 208 - 35 (icon) - 54 (price button) px for the blurb
    const room = DOCK_MIN_W - 35 - 54;
    for (const u of UPGRADES) {
      const blurb = upgradeBlurb(u.id);
      expect(measure(blurb, 'body'), `"${blurb}" must fit beside the price`).toBeLessThanOrEqual(room);
      expect(measure(unlockText(u.unlock), 'body')).toBeLessThanOrEqual(DOCK_MIN_W - 35 - 12);
      expect(measure(upgradeName(u.id), 'bold'), `"${upgradeName(u.id)}" must leave room for the level`).toBeLessThanOrEqual(DOCK_MIN_W - 35 - 44);
    }
  });
});
