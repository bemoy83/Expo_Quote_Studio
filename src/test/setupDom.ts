// What jsdom lacks that the app's components use (vitest project «ui»): ResizeObserver (useElementSize, KeyFigures, the
// pill) and matchMedia (the theme). No layout: a box measures 0 × 0. Each test starts with empty storage and an empty DOM.
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

class NoResize {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', NoResize);
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener() {},
  removeEventListener() {},
  addListener() {},
  removeListener() {},
  dispatchEvent: () => false,
}));
// The pill measures itself with getBoundingClientRect, the plan scrolls into view: both exist in jsdom, scrollIntoView not
Element.prototype.scrollIntoView = function () {};

afterEach(() => {
  cleanup();
  localStorage.clear();
});
