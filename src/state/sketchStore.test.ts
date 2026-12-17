import { describe, expect, it } from 'vitest';
import { r1 } from '../calc/referenceStands';
import { setStand } from '../domain/edit';
import { createProject } from '../domain/variant';
import { createSketchStore } from './sketchStore';

const store = () => createSketchStore({ project: createProject(), variants: [r1()], motifs: [] });
const width = (s: ReturnType<typeof store>) => s.getState().sketch.variants[0].stand.width;

describe('sketch store', () => {
  it('tells the subscribers of a change, and not of an action that changes nothing', () => {
    const s = store();
    let told = 0;
    const stop = s.subscribe(() => told++);
    s.dispatch({ type: 'edit', fn: (v) => setStand(v, { ...v.stand, width: 5 }) });
    s.dispatch({ type: 'edit', fn: (v) => v });
    s.dispatch({ type: 'select', index: 0 });
    expect(told).toBe(1);
    stop();
    s.dispatch({ type: 'undo' });
    expect(told).toBe(1);
  });

  it('undo and redo go back and forth through the edits, and a new edit drops what was undone', () => {
    const s = store();
    const w0 = width(s);
    for (const w of [4, 5, 6]) s.dispatch({ type: 'edit', fn: (v) => setStand(v, { ...v.stand, width: w }) });
    s.dispatch({ type: 'undo' });
    s.dispatch({ type: 'undo' });
    expect(width(s)).toBe(4);
    s.dispatch({ type: 'redo' });
    expect(width(s)).toBe(5);
    s.dispatch({ type: 'edit', fn: (v) => setStand(v, { ...v.stand, width: 8 }) });
    s.dispatch({ type: 'redo' });
    expect(width(s)).toBe(8);
    for (let i = 0; i < 3; i++) s.dispatch({ type: 'undo' });
    expect(width(s)).toBe(w0);
  });

  it('a drag is one undo step (checkpoint, then edits without history)', () => {
    const s = store();
    const w0 = width(s);
    s.dispatch({ type: 'checkpoint' });
    for (const w of [4, 5, 6]) s.dispatch({ type: 'edit', fn: (v) => setStand(v, { ...v.stand, width: w }), history: false });
    s.dispatch({ type: 'undo' });
    expect(width(s)).toBe(w0);
  });
});
