// The profile library (docs/foga-system.md): the channels read off each measured outline, checked against what Bjørn
// confirmed in «Plan: Foga-bibliotek og robust motor» (Kanaler per profil).
import { describe, expect, it } from 'vitest';
import { channelCount, channelsOf, flangeTop, OUTLINES, plateInto, profileSize, type ProfileName } from './profiles';
import { fogaPart } from './parts';

describe('the profile library', () => {
  it('reads the Flex channels and textile grooves of every measured profile off its outline', () => {
    const table: Record<ProfileName, [number, number]> = {
      '94': [4, 0],
      '194': [4, 0],
      '01': [1, 0],
      '91': [1, 0],
      '92': [2, 0],
      '43TX': [3, 2],
      '92LTX': [2, 4],
      '90': [0, 0],
      '91F': [1, 0],
      '91FF': [1, 0],
      '92L': [2, 0],
      '93': [3, 0],
      '292': [2, 0],
    };
    for (const name of Object.keys(OUTLINES) as ProfileName[])
      expect([name, channelCount(name)]).toEqual([name, { flex: table[name][0], textile: table[name][1] }]);
  });

  it('a channel lies in the middle of a 20 mm side, so on the 20 mm grid', () => {
    expect(channelsOf('94').map((c) => [c.side, c.at])).toEqual([
      ['y0', 20],
      ['y1', 20],
      ['x0', 20],
      ['x1', 20],
    ]);
    expect(channelsOf('92').map((c) => [c.side, c.at])).toEqual([
      ['y0', 10],
      ['y1', 10],
    ]);
  });

  it('a measured profile has one size, its outline: the parts list gives none beside it', () => {
    for (const name of Object.keys(OUTLINES) as ProfileName[]) expect([name, fogaPart(name).section]).toEqual([name, undefined]);
    expect(Object.fromEntries((['92', '91', '94', '292', '01', '43TX'] as const).map((n) => [n, profileSize(n)]))).toEqual({
      '92': { w: 20, h: 40 },
      '91': { w: 20, h: 30 },
      '94': { w: 40, h: 40 },
      '292': { w: 20, h: 80 },
      '01': { w: 20, h: 11.5 },
      '43TX': { w: 40, h: 40 },
    });
  });

  it("a shelf bracket's flange the board lies on is read off its outline (91F, 91FF: 10,5 over the bottom)", () => {
    expect([flangeTop('91F'), flangeTop('91FF')]).toEqual([10.5, 10.5]);
  });

  it('a plate cut with 4 mm play goes 8 into each channel, an uncut one with none the whole 10 (V24)', () => {
    expect([plateInto(4), plateInto(0)]).toEqual([8, 10]);
  });
});
