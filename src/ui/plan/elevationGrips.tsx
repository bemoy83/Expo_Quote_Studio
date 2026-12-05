// The grips in a drawer's drawing: of a chosen textile wall (Bjørn 29.11.2026: one grip for all, Disker og podier as the
// model), the same in the wall drawer (a frame on a wall) and the textile drawer (on foot plates): a height grip on the
// top, labelled with the height (heightGrips.ts), and a round grip on each end that moves, dragged along. An end grip
// is the plan's end grip (plan/grips.ts `dragGrip`), so the drawing stops where the plan does (X12, X19). Both follow
// the pointer from where it was pressed, the height always in 500 and in 10 mm with Fri (Alt held), an end in the
// steps of Fin and Fri (Shift and Alt held), live, and say why on release
// when a step could not be taken. A system wall's height grip (V19) is the same grip, alone (`heightGrip`).
import { useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import type { RunEnd } from '../../domain/grips'
import type { Point, Variant } from '../../domain/types'
import { useFine } from '../fine'
import { fineKeys } from '../fineKeys'
import { ElevationGrip } from './drawerParts'
import { dragGrip } from './grips'
import { dragHeight, heightLabel, heightOf, type HeightOn } from './heightGrips'

/** Where the chosen textile wall stands in the drawing, m (y down), and how the drawing lies in the plan. */
export interface TextileInDrawing {
  id: string
  /** On a wall (`frame`) or on foot plates (`textile`): which of the plan's end grips it has. */
  what: 'frame' | 'textile'
  /** Its ends in the drawing, left and right, and which run end each is; an end without a grip is left out. */
  ends: { x: number; end: RunEnd }[]
  /** Its middle and its top in the drawing, and the height of its middle for the end grips. */
  cx: number
  top: number
  mid: number
  /** The plan direction the drawing's x runs in (a unit vector). */
  ax: Point
  /** The run's ends in the plan. */
  from: Point
  to: Point
}

type Drag = { kind: 'height'; on: HeightOn; h0: number } | { kind: 'end'; end: RunEnd; p0: Point; error?: string; toast?: string }

interface Deps {
  v: Variant
  /** Screen px in drawing units. */
  px: (n: number) => number
  onEdit: (fn: (v: Variant) => Variant, history?: boolean) => void
  onToast: (text: string) => void
}

/** Where the floor stood and the scale, when a height drag began (elevationMeasure.ts `frame`, `hold`). */
type Hold = { k: number; floor: number }

/** The svg attributes a drawing gives its frame's `hold`, so a height drag starts from it. */
export const holdAttrs = (h: Hold) => ({ 'data-k': h.k, 'data-floor': h.floor })

/** The grips of the chosen textile wall `t`. While a height is dragged, `hold` keeps the drawing's floor where it was:
 *  the scale follows the height, zoomed out as far as the top needs and back in as it comes down (Bjørn 5.12.2026),
 *  never closer than when the drag began. Each drawing puts its frame's `hold` on its svg (`holdAttrs`), so a drag
 *  starts from it. */
export function useElevationGrips({ v, px, onEdit, onToast }: Deps): {
  grips: (t: TextileInDrawing) => ReactNode
  /** The height grip of `on` alone, at `cx` on its top `top` in the drawing (a system wall, V19). */
  heightGrip: (on: HeightOn, cx: number, top: number) => ReactNode
  hold: Hold | undefined
} {
  const { fine, free } = useFine()
  const [live, setLive] = useState<'height' | RunEnd | null>(null)
  const d = useRef<{ drag: Drag; x0: number; y0: number; scale: number; v0: Variant; moved: boolean } | null>(null)
  const [hold, setHold] = useState<Hold | undefined>(undefined)

  const start = (e: RPointerEvent, drag: Drag) => {
    const svg = (e.currentTarget as SVGGraphicsElement).ownerSVGElement
    d.current = { drag, x0: e.clientX, y0: e.clientY, scale: svg?.getScreenCTM()?.a ?? 1, v0: v, moved: false }
    const k = Number(svg?.dataset.k)
    const floor = Number(svg?.dataset.floor)
    setHold(drag.kind === 'height' && k > 0 && floor > 0 ? { k, floor } : undefined)
    setLive(drag.kind === 'height' ? 'height' : drag.end)
  }
  // The first step that changes the sketch goes on the undo list, the rest replace it
  const edit = (next: Variant) => {
    const g = d.current!
    onEdit(() => next, !g.moved)
    g.moved = true
  }
  const move = (e: RPointerEvent, t?: TextileInDrawing) => {
    const g = d.current
    if (!g) return
    const { fine: fin, free: fri } = fineKeys(e, fine, free)
    if (g.drag.kind === 'height') {
      const next = dragHeight(g.v0, g.drag.on, g.drag.h0 + (g.y0 - e.clientY) / g.scale, fri)
      if (g.moved || next !== g.v0) edit(next)
      return
    }
    if (!t) return
    const along = (e.clientX - g.x0) / g.scale
    const q: Point = [g.drag.p0[0] + along * t.ax[0], g.drag.p0[1] + along * t.ax[1]]
    const r = dragGrip(g.v0, { type: 'end', what: t.what, id: t.id, end: g.drag.end }, g.drag.p0, q, fin, fri)
    if (!r) return
    g.drag.error = 'error' in r ? r.error || undefined : undefined
    g.drag.toast = 'error' in r ? undefined : r.toast
    const next = 'error' in r ? g.v0 : r.v
    if (g.moved || next !== g.v0) edit(next)
  }
  const end = () => {
    const g = d.current
    d.current = null
    setLive(null)
    if (g?.drag.kind === 'end') {
      const say = g.drag.error ?? g.drag.toast
      if (say) onToast(say)
    }
  }

  const heightGrip = (on: HeightOn, cx: number, top: number, t?: TextileInDrawing) => (
    <ElevationGrip
      cx={cx}
      cy={top}
      label={heightLabel(v, on)}
      live={live === 'height'}
      px={px}
      onStart={(ev) => start(ev, { kind: 'height', on, h0: heightOf(v, on) })}
      onDrag={(ev) => move(ev, t)}
      onEnd={end}
    />
  )

  const grips = (t: TextileInDrawing) => {
    return (
      <g>
        {t.ends.map(({ x, end: e }) => (
          <ElevationGrip
            key={e}
            cx={x}
            cy={t.mid}
            live={live === e}
            px={px}
            cursor="ew-resize"
            onStart={(ev) => start(ev, { kind: 'end', end: e, p0: t[e] })}
            onDrag={(ev) => move(ev, t)}
            onEnd={end}
          />
        ))}
        {heightGrip({ what: 'textile', id: t.id }, t.cx, t.top, t)}
      </g>
    )
  }
  return {
    grips,
    heightGrip: (on, cx, top) => heightGrip(on, cx, top),
    hold: live === 'height' ? hold : undefined,
  }
}
