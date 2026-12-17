import { useEffect, useState } from 'react';

/** False on the first render and until the browser has painted it, then true: for things that can wait (the 3D mini map
 *  pulls in three.js), so the plan shows first. */
export function useAfterFirstPaint(): boolean {
  const [painted, setPainted] = useState(false);
  useEffect(() => {
    // Two frames: the first runs before the paint, the second after it
    let second = 0;
    const first = requestAnimationFrame(() => (second = requestAnimationFrame(() => setPainted(true))));
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, []);
  return painted;
}
