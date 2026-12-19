// Parts of the drawings in the drawers (wall, door, free-standing textile wall), the wall seen straight on.
// In metres, y down: the top of the wall is y = 0 and the floor y = H.
import { useId, type ReactNode, type SVGProps } from 'react';
import { doorLevels, doorWindows } from '../../../domain/doors';
import { RAIL_W, railsOn, railT, type CornerLayout } from '../../../domain/shelves/corners';
import type { Motif, TextileFill } from '../../../domain/types';
import { RECIPES } from '../../../foga/recipes';
import { profileSize } from '../../../foga/profiles';
import { ALU, ALU_POST, BORDER_STRONG, FEET, INK, INK_MUTED, LAYER_COLOR, SURFACE } from '../../colors';
import { NOTE_ICON, NOTE_PILL, noteAngle, textileNote, type TextileNote } from '../textileNote';
import { standardPost, wallHeight } from '../../../rules/rules';
import { EM, textPx } from './planScale';
import { current, plateColor, useGrunnlag } from '../../grunnlag';
import type { WallPart } from '../../../domain/walls';
import { Print } from './drawerParts';
import type { RaisedFelt } from './raiseDrawing';
import { EPS } from '../../../domain/geom';
import { feltRect, type ModuleSection } from '../../../calc/built';

/** One plate of the wall drawing from `at` along the wall, `cc` long, as the calc built its module (`sec`): the plate
 *  between its posts and the rails under the raise's joint. `x(a, b)`: where the stretch a–b starts in the drawing. */
export function Plate({
  at,
  cc,
  sec,
  fill,
  x,
  H,
}: {
  at: number;
  cc: number;
  sec: ModuleSection;
  fill: string;
  x: (a: number, b: number) => number;
  H: number;
}) {
  const { rules } = useGrunnlag();
  const { feet } = rules.wall;
  const post = sec.wall.posts[0];
  const f = feltRect(sec.light, { y0: 0, y1: post }, at, feet);
  // A height from the post's foot, mm, in the drawing
  const y = (mm: number) => H - feet - mm / 1000;
  return (
    <g>
      <rect x={x(f.a, f.b)} y={y(post)} width={f.w} height={f.h} fill={fill} />
      {sec.wall.rails
        .filter((r) => r.y0 < post)
        .map((r) => (
          <rect key={r.y0} x={x(at, at + cc)} y={y(r.y1)} width={cc} height={(r.y1 - r.y0) / 1000} fill={ALU} />
        ))}
    </g>
  );
}

/** The plates the calc built in module `i` of a wall (`parts`, V10): the whole module, or each part another wall split
 *  it into, in its own colour; none where the wall builds no plate (another wall's plates stand there, R6). */
export function ModulePlates({
  parts,
  i,
  sections,
  x,
  H,
}: {
  parts: readonly WallPart[];
  i: number;
  sections: ReadonlyMap<string, ModuleSection>;
  x: (a: number, b: number) => number;
  H: number;
}) {
  return (
    <g>
      {parts
        .filter((q) => q.index === i)
        .map((q) => {
          const sec = sections.get(q.mod.key);
          return sec && <Plate key={q.mod.key} at={q.at} cc={q.cc} sec={sec} fill={plateColor(q.mod.plate)} x={x} H={H} />;
        })}
    </g>
  );
}

/**
 * What a raise puts over the wall (Byggeregler V18, V20), above y = 0 (the top of the old top rail, now the middle
 * rail): each raised felt's plate and its 292 top rail, and the 94 joined onto the posts. Lengths in m.
 */
export function Raise({
  felts,
  posts,
  wires = [],
  x,
}: {
  felts: RaisedFelt[];
  posts: { x: number; len: number }[];
  wires?: { x: number; len: number }[];
  x: (a: number, b: number) => number;
}) {
  const { rules } = useGrunnlag();
  const { post } = rules.wall;
  const base = standardPost();
  // Heights over the joint from the section the calc built (V20, V25): the 292 on top, or 91 over the joint and 92 on top
  const up = (mm: number) => -(mm - base) / 1000;
  return (
    <g>
      {felts.map((f) => {
        const fe = feltRect(f.light, f.upper, f.at, rules.wall.feet);
        const u = f.upper;
        return (
          <g key={f.at}>
            <rect x={x(fe.a, fe.b)} y={up(u.y1)} width={fe.w} height={(u.y1 - u.y0) / 1000} fill={f.fill} />
            {f.rails.map((r) => (
              <rect key={r.y0} x={x(f.at, f.at + f.cc)} y={up(r.y1)} width={f.cc} height={(r.y1 - r.y0) / 1000} fill={ALU} />
            ))}
          </g>
        );
      })}
      {posts.map((p) => (
        <rect key={p.x} x={p.x - post / 2} y={-p.len} width={post} height={p.len} fill={ALU_POST} />
      ))}
      {/* A ceiling wire (Byggeregel S9, Bjørn 27.11.2026): a circle with a cross, the hanefot's gathering point over the
          eyebolt in the top rail */}
      {wires.map((p) => (
        <g key={`w${p.x}`} stroke={INK} strokeWidth={0.015} fill="none">
          <circle cx={p.x} cy={-p.len - WIRE_R} r={WIRE_R} fill={SURFACE} />
          <path
            d={`M${p.x - WIRE_R * 0.7} ${-p.len - WIRE_R * 1.7}L${p.x + WIRE_R * 0.7} ${-p.len - WIRE_R * 0.3}M${p.x + WIRE_R * 0.7} ${-p.len - WIRE_R * 1.7}L${p.x - WIRE_R * 0.7} ${-p.len - WIRE_R * 0.3}`}
          />
        </g>
      ))}
    </g>
  );
}

/** The wire mark's radius, m. */
const WIRE_R = 0.1;

/** System wall posts at each x, on an adjustable foot, or on a foot plate 750 where the wall stands free (`plated`,
 *  Byggeregel S2): the plate seen end on across the wall, the post on its 795 without a foot. */
export function Posts({ xs, H, plated = [] }: { xs: number[]; H: number; plated?: readonly number[] }) {
  const { rules } = useGrunnlag();
  const { post, feet } = rules.wall;
  const plate = RECIPES.wall.support.foot;
  const on = (x: number) => plated.some((p) => Math.abs(p - x) < EPS);
  return (
    <>
      {xs.map((x) => (
        <g key={x}>
          <rect x={x - post / 2} y={0} width={post} height={H - feet} fill={ALU_POST} />
          {on(x) ? (
            <>
              <rect x={x - 0.008} y={H - feet} width={0.016} height={feet - PLATE_H} fill={FEET} />
              <rect x={x - plate.along / 2000} y={H - PLATE_H} width={plate.along / 1000} height={PLATE_H} fill={FEET} />
            </>
          ) : (
            <rect x={x - 0.012} y={H - feet} width={0.024} height={feet} fill={FEET} />
          )}
        </g>
      ))}
    </>
  );
}

/** A foot plate's drawn thickness, m: thicker than its 5 mm, so it shows at the drawing's scale. */
const PLATE_H = 0.03;

/**
 * A door or curtain in the module from x to x + 1 (Byggeregler D2, D5), at the heights of D2: the header over it (a small wall,
 * plate in the wall's colour, `plate` passes on to it, between the top profile and a bottom rail: 91 over a door, 92 over
 * a curtain for its glider), and the leaf as built (D5): a 292 frame with the plate in the leaf's colour and the lock
 * on the free stile, or the curtain dashed. `door` gives the leaf's colour and where its hinge and free edges are in the
 * drawing. `print`: foil over the door, drawn on the header and on the leaf.
 */
export function Opening({
  x,
  H,
  plate,
  door,
  print,
}: {
  x: number;
  H: number;
  plate: SVGProps<SVGRectElement>;
  door?: { color: string; hinge: number; free: number };
  print?: { header: ReactNode; leaf: ReactNode };
}) {
  const { rules } = useGrunnlag();
  const { post, profile } = rules.wall;
  const lv = doorLevels(rules);
  const { leaf: win, frame } = doorWindows(rules);
  const z = (h: number) => H - h;
  const bottom = door ? profile.bottom : profile.top;
  const left = door && Math.min(door.hinge, door.free);
  const leafH = lv.top - lv.leaf;
  return (
    <>
      <rect x={x + post / 2} y={0} width={1 - post} height={z(lv.header)} {...plate} />
      {print?.header}
      <rect x={x} y={0} width={1} height={profile.top} fill={ALU} />
      <rect x={x} y={z(lv.header + bottom)} width={1} height={bottom} fill={ALU} />
      {door && left !== undefined ? (
        <>
          <rect x={left} y={z(lv.top)} width={rules.door.swing} height={leafH} fill={ALU} />
          <rect x={left + frame} y={z(win.y1)} width={win.w} height={win.y1 - win.y0} fill={door.color} />
          {print?.leaf}
          <circle cx={door.free + ((door.free > door.hinge ? -1 : 1) * frame) / 2} cy={z(RECIPES.door.lock.height / 1000)} r={0.028} fill={LOCK} />
        </>
      ) : (
        <rect
          x={x + post}
          y={z(lv.header)}
          width={1 - 2 * post}
          height={lv.header - 0.02}
          fill="none"
          stroke={BORDER_STRONG}
          strokeWidth={0.012}
          strokeDasharray=".05 .04"
        />
      )}
    </>
  );
}

/** Lock 410's black rosette. */
const LOCK = '#1d1e20';

/**
 * A textile in its aluminium frame (43TX, 40 mm): the print cropped inside the frame, or the note when its picture is
 * not settled (no motif yet, or the customer's own textile). `braces`: x of the upright braces behind the textile,
 * dashed; `splices`: x where the rails are spliced, marked across them. `u`: metres per screen pixel, for the note.
 */
export function TextileFace({
  x,
  y,
  w,
  h,
  m,
  fill,
  u,
  braces = [],
  splices = [],
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  m?: Motif;
  fill: TextileFill;
  u: number;
  braces?: number[];
  splices?: number[];
}) {
  const { rules } = useGrunnlag();
  const fr = rules.textile.depth;
  const note = textileNote(fill, !!m);
  return (
    <>
      {/* The textile in the plan's orange (Bjørn 8.11.2026), so the drawing and the plan read as the same thing */}
      {/* Without textile (X20) the frame stands empty: see-through, still there to click */}
      <rect x={x} y={y} width={w} height={h} fill={fill === 'none' ? 'transparent' : fill === 'white' ? '#fff' : LAYER_COLOR.textile} />
      {m && <Print m={m} x={x + fr} y={y + fr} width={Math.max(0, w - 2 * fr)} height={Math.max(0, h - 2 * fr)} />}
      {note && <NoteMark x={x + fr} y={y + fr} w={w - 2 * fr} h={h - 2 * fr} note={note} u={u} />}
      {braces.map((bx) => (
        <line
          key={`b${bx}`}
          x1={bx}
          y1={y + fr}
          x2={bx}
          y2={y + h - fr}
          stroke={ALU_POST}
          strokeOpacity={0.75}
          strokeWidth={0.02}
          strokeDasharray={`${6 * u} ${4 * u}`}
        />
      ))}
      <rect x={x + fr / 2} y={y + fr / 2} width={w - fr} height={h - fr} fill="none" stroke={ALU} strokeWidth={fr} />
      {splices.map((sx) => (
        <g key={`s${sx}`} stroke={INK} strokeWidth={1.2 * u}>
          <line x1={sx} y1={y - 2 * u} x2={sx} y2={y + fr + 2 * u} />
          <line x1={sx} y1={y + h - fr - 2 * u} x2={sx} y2={y + h + 2 * u} />
        </g>
      ))}
    </>
  );
}

/** The pill's height, screen px. */
const NOTE_H = 19;

/** The note on a textile: a faint cross from corner to corner, and the pill along the rising diagonal (textileNote.ts). */
function NoteMark({ x, y, w, h, note, u }: { x: number; y: number; w: number; h: number; note: TextileNote; u: number }) {
  const clip = useId();
  if (w <= 0 || h <= 0) return null;
  const ph = NOTE_H * u;
  const k = { pad: NOTE_PILL.pad * ph, icon: NOTE_PILL.icon * ph, gap: NOTE_PILL.gap * ph, font: NOTE_PILL.font * ph };
  const pw = 2 * k.pad + k.icon + k.gap + textPx(note.text, NOTE_PILL.font * NOTE_H, EM.ui) * u;
  const cross = { stroke: INK_MUTED, strokeOpacity: 0.3, strokeWidth: u };
  return (
    <g pointerEvents="none">
      <clipPath id={clip}>
        <rect x={x} y={y} width={w} height={h} />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <line x1={x} y1={y} x2={x + w} y2={y + h} {...cross} />
        <line x1={x} y1={y + h} x2={x + w} y2={y} {...cross} />
        <g transform={`translate(${x + w / 2} ${y + h / 2}) rotate(${noteAngle(w, h)})`}>
          <rect x={-pw / 2} y={-ph / 2} width={pw} height={ph} rx={ph / 2} fill={SURFACE} fillOpacity={0.9} />
          <g
            transform={`translate(${-pw / 2 + k.pad} ${-k.icon / 2}) scale(${k.icon / 24})`}
            fill="none"
            stroke={INK_MUTED}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {NOTE_ICON[note.icon].map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
          <text x={-pw / 2 + k.pad + k.icon + k.gap} y={0} dominantBaseline="central" style={{ font: `500 ${k.font}px var(--font-ui)`, fill: INK_MUTED }}>
            {note.text}
          </text>
        </g>
      </g>
    </g>
  );
}

/**
 * A shelf seen from in front (Byggeregler H1–H3): the board, 976 wide and 18 thick with its top at the shelf's height,
 * between its posts, and the bracket in each post's face channel just under it. `x` is the board's left edge, `H` the
 * drawing's floor; `u` metres per screen px keeps the board visible on a small drawing.
 */
/**
 * A shelf seen from the front. `grip` (heights from the floor, m) is an unseen band to grab it by, taller than the thin
 * board so a finger finds it (Bjørn 9.11.2026); the wall drawer gives it, the work order does not.
 */
export function ShelfFront({
  x,
  y,
  H,
  u,
  on,
  grip,
  width = current().rules.shelf.board.width,
  brackets,
  ...rest
}: {
  x: number;
  y: number;
  H: number;
  u: number;
  on?: boolean;
  grip?: [number, number];
  /** The board's width, m: a corner board is cut to fit (Byggeregler H10, H11). */
  width?: number;
  /** The brackets under it as spans in drawing x, m; by default one in each post. */
  brackets?: [number, number][];
} & SVGProps<SVGGElement>) {
  const { rules } = useGrunnlag();
  const { thickness } = rules.shelf.board;
  const t = Math.max(thickness, 3 * u);
  const z = H - y;
  const inset = (rules.wall.span.max - rules.shelf.board.width) / 2;
  // The bracket's body seen from in front (91F, from the profile library)
  const bracket = profileSize(RECIPES.shelf.end).h / 1000;
  const half = rules.wall.post / 2;
  const spans = brackets ?? [x - inset, x + width + inset].map((px): [number, number] => [px - half, px + half]);
  const g0 = Math.min(x, ...spans.map((b) => b[0]));
  const g1 = Math.max(x + width, ...spans.map((b) => b[1]));
  return (
    <g {...rest}>
      {grip && <rect x={g0} y={H - grip[1]} width={g1 - g0} height={grip[1] - grip[0]} fill="transparent" />}
      {spans.map(([a, b]) => (
        <rect key={a} x={a} y={z} width={b - a} height={bracket} fill={ALU} stroke={INK_MUTED} strokeWidth={0.6 * u} />
      ))}
      <rect x={x} y={z} width={width} height={t} fill={SURFACE} stroke={INK} strokeWidth={(on ? 1.8 : 0.8) * u} />
      {on && <rect x={x - 0.012} y={z - 0.012} width={width + 0.024} height={t + 0.024} fill="none" stroke={INK} strokeWidth={0.014} />}
    </g>
  );
}

/** The 01 rails hanging on one face (Byggeregel H12), seen from in front: 20 mm wide, from the wall's top down by their
 *  length. */
export function FaceRails({ wallId, s, layout, x, H, u }: { wallId: string; s: 1 | -1; layout: CornerLayout; x: (t: number) => number; H: number; u: number }) {
  const top = wallHeight();
  return (
    <g pointerEvents="none">
      {railsOn(layout, wallId, s).map((r) => (
        <rect
          key={r.key}
          x={x(railT(r)) - RAIL_W / 2}
          y={H - top}
          width={RAIL_W}
          height={r.length / 1000}
          fill={ALU}
          stroke={INK_MUTED}
          strokeWidth={0.6 * u}
        />
      ))}
    </g>
  );
}
