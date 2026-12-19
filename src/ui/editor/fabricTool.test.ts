// Fabric (docs/pille-og-skuff.md, Fabric): the textile walls and the textile door as their own dock tool, apart from Flex (system walls,
// doors and curtains, beams) and Profilering (print and decals).
import { describe, expect, it } from 'vitest';
import { penToolOf } from './tools';
import { pens } from './plan/pointer/pens';

describe('Fabric tool', () => {
  it('owns Tekstilvegg and Tekstildør; Flex the system door; Profilering print and decal', () => {
    expect(penToolOf({ kind: 'textile' })).toBe('fabric');
    expect(penToolOf({ kind: 'textileDoor' })).toBe('fabric');
    expect(penToolOf({ kind: 'opening', product: '6130' })).toBe('wall');
    expect(penToolOf({ kind: 'motif', motif: 'm1', pen: 'print' })).toBe('profile');
  });
  it('the door pen of Flex is not the textile door pen', () => {
    expect(pens('brush', { kind: 'textileDoor' }).textileDoorTool).toBe(true);
    expect(pens('brush', { kind: 'textileDoor' }).openingTool).toBe(false);
    expect(pens('brush', { kind: 'opening', product: '6130' }).textileDoorTool).toBe(false);
  });
});
