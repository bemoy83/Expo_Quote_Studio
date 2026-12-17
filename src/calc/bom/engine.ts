// Foga engine: structure + recipes → parts list (deleliste), each line in a subgroup of the product grouping. Pure: no prices, no loose goods.
// Pre-assembled units (post with feet, rails and beams and textile braces with their couplings) are one piece each;
// loose profiles are counted per cut length; plates per RAL and size.
// Byggeregler V2–V5, S8, T1, D2, P1, P2, H2, H3 (docs/byggeregler.md).
import { resolveGroup } from '../../catalog/groups';
import { fogaPart } from '../../foga/parts';
import { modulePlate, raisePlate, swapPlate, type PlateSpec } from '../../foga/plates';
import type { Recipes } from '../../foga/recipes';
import { inRange } from '../../domain/plateRange';
import { openingSection, raiseRails, wallSection, wallSpan, type SectionRail } from '../../foga/section';
import type { BomSizes, FogaStructure, ModuleSpec } from '../../foga/structure';
import { endSeats } from '../../foga/couplings';

export interface BomLine {
  /** Foga art.nr, or empty for a pre-assembled unit and for plates (not Foga). */
  artnr: string;
  name: string;
  /** What it is made of, or the cut lengths. */
  detail: string;
  /** Pre-assembled units: where the piece goes, without what it is made of ('overstykke', 'til fotplate'). */
  note?: string;
  qty: number;
  /** Stored pre-assembled, picked as one piece. */
  preassembled: boolean;
  /** Plates: RAL, so the UI can name the colour. */
  ral?: string;
  /** Loose profiles: total metres. */
  lm?: number;
  /** Subgroup id (groups.ts). */
  group: string;
}

export interface Bom {
  /** In tree order (groups.ts), then by size inside a subgroup. */
  lines: BomLine[];
}

/** Subgroups (groups.ts) the Foga parts go under. */
export const BOM_GROUP = {
  posts: 'vegg.stolper',
  rails: 'vegg.skinner',
  beams: 'vegg.takdrager',
  plates: 'vegg.plater',
  /** Header (overstykke) over a door or curtain: its rails and plate. */
  header: 'vegg.dorer',
  textile: 'prof.tekstil',
  shelves: 'hyll.hyller',
  /** Counters drawn and built on site (K9): their posts, rails, plates and boards. */
  counters: 'disk.disker',
} as const;

type BomGroup = (typeof BOM_GROUP)[keyof typeof BOM_GROUP];

const mmList = (cuts: Map<number, number>) =>
  [...cuts]
    .sort(([a], [b]) => b - a)
    .map(([len, qty]) => `${qty} × ${len}`)
    .join(' · ') + ' mm';

/** 43TX cut lengths. Every end is mitred except at a rail splice and where a rail meets a 92LTX corner post: there it
 *  is cut straight, so those pieces are named apart (Bjørn 8.11.2026): «… mm · 2 × 2463 og 2 × 1463 har én butt ende,
 *  resten gjæret». */
function cutDetail(cuts: Map<number, number>, butt: Map<string, number>): string {
  if (!butt.size) return mmList(cuts);
  const byEnds = [1, 2].flatMap((n) => {
    const list = [...butt]
      .filter(([k]) => +k.split('|')[1] === n)
      .map(([k, qty]) => [+k.split('|')[0], qty] as const)
      .sort(([a], [b]) => b - a)
      .map(([len, qty]) => `${qty} × ${len}`);
    if (!list.length) return [];
    const and = list.length > 1 ? `${list.slice(0, -1).join(', ')} og ${list[list.length - 1]}` : list[0];
    return [`${and} har ${n === 1 ? 'én butt ende' : 'to butte ender'}`];
  });
  return `${mmList(cuts)} · ${byEnds.join(' · ')}, resten gjæret`;
}

/** The parts list as it is written: lines merged by key in their group, and the helpers every section writes with. */
function kit(r: Recipes, z: BomSizes) {
  const lines = new Map<string, { line: BomLine; size: number }>();
  /** Add to a line, merged by key within its group. `size` (mm) orders lines in the group, largest first. */
  const put = (group: BomGroup, key: string, line: Omit<BomLine, 'qty' | 'group'>, qty: number, size = 0) => {
    if (qty <= 0) return;
    const l = lines.get(`${group}|${key}`);
    if (l) l.line.qty += qty;
    else lines.set(`${group}|${key}`, { line: { ...line, qty, group }, size });
  };
  const part = (group: BomGroup, code: string, qty: number) => {
    const p = fogaPart(code);
    put(group, code, { artnr: p.artnr, name: `${p.code} · ${p.name}`, detail: '', preassembled: false }, qty);
  };
  const withCouplings = (profile: string, lengthMm: number, coupling: string, n: number) =>
    `${profile} × ${lengthMm} mm · ${n} × ${coupling} (${fogaPart(coupling).artnr})`;
  /** A profile with couplings mounted in its ends, picked as one piece. `note` says where it goes. */
  const unit = (group: BomGroup, name: string, profile: string, lengthMm: number, coupling: string, qty: number, note = '') =>
    put(
      group,
      `${name}|${profile}|${lengthMm}`,
      {
        artnr: '',
        name: `${name} ${profile}, ${lengthMm} mm, med ${coupling}`,
        detail: withCouplings(profile, lengthMm, coupling, 2 * endSeats(profile)) + (note && ` · ${note}`),
        ...(note && { note }),
        preassembled: true,
      },
      qty,
      group === BOM_GROUP.beams ? lengthMm : 0,
    );

  const between = (centres: number) => wallSpan(centres, r);
  const rail = between(z.cc);
  /** Every plate goes through here, a wall's, a header's and a counter's (plates.ts): by colour and cut size, in its group. */
  const putPlate = (p: PlateSpec) => {
    // A plate outside the range is ordered to size (domain/plateRange.ts, Bjørn 8.12.2026), a counter's as a wall's
    const stock = inRange(p.w, p.h) ? '' : ' · utenfor sortimentet';
    if (p.group === 'counter') {
      const k = `${p.ral}|${p.w}×${p.h}`;
      return put(
        BOM_GROUP.counters,
        `plate|${k}`,
        { artnr: '', name: `Diskplate, ${fogaPart(r.counter.plate).name}`, detail: `${p.w} × ${p.h} mm${stock}`, preassembled: false, ral: p.ral },
        1,
      );
    }
    const note = `${p.note ?? ''}${stock}`;
    put(
      p.group === 'header' ? BOM_GROUP.header : BOM_GROUP.plates,
      `${p.ral}|${p.w}|${p.h}|${note}`,
      { artnr: '', name: fogaPart(r.wall.plate.code).name, detail: `${p.w} × ${p.h} mm${note}`, preassembled: false, ral: p.ral },
      1,
      p.h,
    );
  };
  /** A module's c/c, mm: a shorter one is cut (Byggeregel V1), its rails c/c − 40 and its plate that much narrower. */
  const ccOf = (m: ModuleSpec) => m.cc ?? z.cc;

  /** A rail's name on the list, by its role in the section. */
  const railName = (x: SectionRail) => (x.role === 'top' ? 'Toppskinne' : 'Bunnskinne');
  /** Rails merged by profile, role and c/c, each between the posts with a coupling in each end. */
  const sectionRails = (rails: { cc: number; rail: SectionRail; note: string }[]) => {
    const byKey = new Map<string, { cc: number; rail: SectionRail; note: string; n: number }>();
    for (const x of rails) {
      const k = `${x.rail.profile}|${x.rail.role}|${x.cc}`;
      byKey.set(k, { ...x, n: (byKey.get(k)?.n ?? 0) + 1 });
    }
    for (const { cc, rail, note, n } of [...byKey.values()].sort((a, b) => b.cc - a.cc))
      unit(BOM_GROUP.rails, railName(rail), rail.profile, between(cc), r.wall.railCoupling, n, note);
  };
  return { r, z, lines, put, part, unit, putPlate, between, rail, ccOf, railName, sectionRails };
}
type Kit = ReturnType<typeof kit>;

/** Stolper with their feet, støtteplater (posts and takdrager posts alike). */
function postLines(s: FogaStructure, k: Kit): void {
  const { put, r, z } = k;
  // Stolper: wall and takdrager alike, stored with the foot mounted. A post on a støtteplate has the plate's pin in its
  // centre channel instead, so it is picked without the foot.
  const bare = s.barePosts ?? 0;
  put(
    BOM_GROUP.posts,
    'post',
    {
      artnr: '',
      name: `Stolpe ${r.wall.post} med justeringsfot`,
      detail: [`${r.wall.post} × ${z.postLength} mm`, ...r.wall.feet.map((f) => `${f.qty} × ${f.code} (${fogaPart(f.code).artnr})`)].join(' · '),
      preassembled: true,
    },
    s.posts - bare,
  );
  // Lav vegg: a shorter post of the same stock lengths, with its foot (Bjørn 7.12.2026)
  for (const { len, qty, bare: onPlate = 0 } of s.lowPosts ?? []) {
    put(
      BOM_GROUP.posts,
      `post|${len}`,
      {
        artnr: '',
        name: `Stolpe ${r.wall.post}, ${len} mm, med justeringsfot`,
        detail: [`${r.wall.post} × ${len} mm`, ...r.wall.feet.map((f) => `${f.qty} × ${f.code} (${fogaPart(f.code).artnr})`)].join(' · '),
        note: 'lav vegg',
        preassembled: true,
      },
      qty - onPlate,
      len,
    );
    put(
      BOM_GROUP.posts,
      `post-bare|${len}`,
      {
        artnr: '',
        name: `Stolpe ${r.wall.post}, ${len} mm, uten fot`,
        detail: `${r.wall.post} × ${len} mm · til fotplate`,
        note: 'til fotplate',
        preassembled: true,
      },
      onPlate,
      len,
    );
  }
  put(
    BOM_GROUP.posts,
    'post-bare',
    {
      artnr: '',
      name: `Stolpe ${r.wall.post} uten fot`,
      detail: `${r.wall.post} × ${z.postLength} mm · til fotplate`,
      note: 'til fotplate',
      preassembled: true,
    },
    bare,
  );

  // Støtteplater under the posts of walls that stand free: the plate with its pin (M8) mounted, one piece, threaded
  // into the post's centre channel on site
  const sp = r.wall.support;
  put(
    BOM_GROUP.posts,
    'stotteplate',
    {
      artnr: '',
      name: `Fotplate ${sp.foot.code} med ${sp.pin}`,
      detail: [sp.foot.code, sp.pin].map((c) => `1 × ${c} (${fogaPart(c).artnr})`).join(' · '),
      preassembled: true,
    },
    s.wallFeet ?? 0,
  );
}

/** The rails of every module and header, and the plates: modules, colour swaps, headers. */
function railAndPlateLines(s: FogaStructure, k: Kit): void {
  const { unit, putPlate, rail, ccOf, railName, sectionRails, r, z } = k;
  // Skinner: the rails of every module's section (foga/section.ts), each between the posts with a coupling in each end:
  // a standard wall's 91 and 92, a lav vegg's 92 and 92 (V23), and over the joint of a raised wall its own (below). An
  // opening (door or curtain) gets the same rails in its header (overstykke) with a lower plate; the header is listed
  // with the doors. A curtain's header has 92 at the bottom too: the glider runs in its channel.
  // Top rail first, as the picking list has always had it
  sectionRails(
    s.modules
      .filter((m) => !m.opening)
      .flatMap((m) =>
        wallSection(m.low ?? z.postLength, z.postLength, r)
          .rails.toReversed()
          .map((rail) => ({ cc: ccOf(m), rail, note: m.low !== undefined && rail.role === 'bottom' ? (m.fence ? 'gjerde' : 'lav vegg') : '' })),
      ),
  );
  const headers = s.modules.filter((m) => m.opening);
  for (const m of headers)
    for (const x of openingSection(z.postLength, !!m.curtain, r).rails.toReversed())
      unit(BOM_GROUP.header, railName(x), x.profile, rail, r.wall.railCoupling, 1, 'overstykke');
  for (const m of s.modules.filter((x) => !x.opening)) putPlate(modulePlate(m, r, z));
  for (const ral of s.swaps ?? []) putPlate(swapPlate(ral, r));
  for (const m of headers) putPlate(modulePlate(m, r, z));
}

/** Raised walls (V18–V20) and the wires of walls and tall textile (S10, X14). */
function raisedLines(s: FogaStructure, k: Kit): void {
  const { put, putPlate, sectionRails, r, z } = k;
  // Raised walls (Byggeregel V18): a piece of 94 joined onto each post with a 609, stored mounted; the old top rail is
  // the middle rail, and each upper felt gets a 292 top rail (couplings mounted) and its plate
  const rz = r.wall.raise;
  for (const { len, qty } of s.raises?.posts ?? [])
    put(
      BOM_GROUP.posts,
      `raise|${len}`,
      {
        artnr: '',
        name: `Stolpeskjøt ${r.wall.post}, ${len} mm, med ${rz.joint}`,
        detail: `${r.wall.post} × ${len} mm · 1 × ${rz.joint} (${fogaPart(rz.joint).artnr}) · skjøtes oppå stolpen`,
        note: 'hevet vegg',
        preassembled: true,
      },
      qty,
      len,
    );
  // The rails over the joint from the section (V18; V25: a raise as long as the post is a whole wall, 91 and 92)
  sectionRails((s.raises?.modules ?? []).flatMap((m) => raiseRails(z.postLength, m.len, r).map((rail) => ({ cc: m.cc ?? z.cc, rail, note: 'hevet vegg' }))));
  for (const m of s.raises?.modules ?? []) {
    putPlate(raisePlate(m, r, z));
    // Byggeregel V20: back to back with it, toward the neighbour, a plate in the organiser's colour
    if (m.back) putPlate({ ...raisePlate({ ...m, plate: m.back }, r, z), note: ' · øvre felt, mot nabo' });
  }
  // Byggeregel S10: a ceiling wire (V-oppheng 4300) on a raised wall, fixed in the top rail's channel with an eyebolt
  // M5 in a 503; the eyebolt has no art.nr yet (placeholder)
  const wire = rz.wire;
  put(
    BOM_GROUP.posts,
    'wire',
    {
      artnr: '',
      name: 'Vaieroppheng, V til taket',
      detail: 'to punkter i taket på tvers av veggen, ett i toppskinnen',
      note: 'støttevaier for vegg',
      preassembled: true,
    },
    s.wires ?? 0,
  );
  put(
    BOM_GROUP.posts,
    'wire-eyebolt',
    {
      artnr: '',
      name: `${wire.eyebolt} med ${wire.nut}`,
      detail: `${wire.eyebolt} (plassholder, uten art.nr) · 1 × ${wire.nut} (${fogaPart(wire.nut).artnr}) · i toppskinnens kanal`,
      note: 'feste for vaier',
      preassembled: true,
    },
    s.wires ?? 0,
  );
  // Byggeregel X14: a textile frame over its wall's top hangs from the same V, fixed with a through-eyebolt in the
  // frame's top rail (placeholder, no art.nr)
  const tw = r.textileFrame.wire;
  put(
    BOM_GROUP.posts,
    'wire-textile',
    {
      artnr: '',
      name: 'Vaieroppheng, V til taket',
      detail: 'to punkter i taket på tvers av rammen, ett i rammens toppskinne',
      note: 'støttevaier for høy tekstil',
      preassembled: true,
    },
    s.textileWires ?? 0,
  );
  put(
    BOM_GROUP.posts,
    'wire-textile-eyebolt',
    {
      artnr: '',
      name: tw.eyebolt,
      detail: `${tw.eyebolt} (plassholder, uten art.nr) · gjennom rammens toppskinne`,
      note: 'feste for vaier',
      preassembled: true,
    },
    s.textileWires ?? 0,
  );
}

/** Takdrager with their half-metre joints, hooks and lifts (T15, T18, T19). */
function beamLines(s: FogaStructure, k: Kit): void {
  const { put, unit, between, r } = k;
  // Takdrager: 292 between the posts with two 600 in each end, one piece per length
  for (const b of s.beams) unit(BOM_GROUP.beams, 'Takdrager', r.beam.profile, between(b.lengthMm), r.beam.coupling, 1);
  // Byggeregel T18: a half metre is joined onto the whole length with a standing 92, the couplings in both beams' ends
  // going into it as into a post
  const half = r.beam.half;
  put(
    BOM_GROUP.beams,
    'beam-half-joint',
    {
      artnr: '',
      name: `Skjøt ${half.profile} stående, ${half.length} mm`,
      detail: `${half.profile} (${fogaPart(half.profile).artnr}) × ${half.length} mm · tar ${2 * endSeats(r.beam.profile)} × ${r.beam.coupling} fra dragerne`,
      note: 'halvmeter på takdrager',
      preassembled: true,
    },
    s.beams.filter((b) => b.joined).length,
  );
  // A takdrager's end hanging on another beam or a wall's top rail 92 (T15): a hook in 01 with one leg (enveis) or two
  // (toveis), picked whole
  const hook = r.beam.hook;
  const hookUnit = (key: string, kind: string, legs: number, qty: number) =>
    put(
      BOM_GROUP.beams,
      key,
      {
        artnr: '',
        name: `Krok ${hook.profile} ${kind}`,
        detail: `${hook.profile} (${fogaPart(hook.profile).artnr}) × ${hook.top} mm + ${legs} × ${hook.leg} mm · ${hook.screw} · 1 × ${hook.nut} (${fogaPart(hook.nut).artnr})`,
        note: kind === 'enveis' ? 'takdrager fra én side' : 'takdrager fra begge sider',
        preassembled: true,
      },
      qty,
    );
  hookUnit('hook-one', 'enveis', 1, s.beamHooks?.oneWay ?? 0);
  hookUnit('hook-two', 'toveis', 2, s.beamHooks?.twoWay ?? 0);
  // Lifted over a textile wall: a piece of 94 on top of each post under the beam (609 down into the post), and at a hook
  // point between a lifted beam and one that is not, the same piece coupled to the other beam with a 600
  const lift = { ...r.beam.lift, length: s.beamLift?.length ?? r.beam.lift.length };
  const liftPiece = (key: string, coupling: string, note: string, qty: number) =>
    put(
      BOM_GROUP.beams,
      key,
      {
        artnr: '',
        name: `Skjøt ${lift.profile}, ${lift.length} mm, med ${coupling}`,
        detail: `${lift.profile} × ${lift.length} mm · 1 × ${coupling} (${fogaPart(coupling).artnr}) · ${note}`,
        note,
        preassembled: true,
      },
      qty,
    );
  // Byggeregel T19: the piece is as long as the lift, one key per length
  const liftKey = (k: string) => (lift.length === r.beam.lift.length ? k : `${k}-${lift.length}`);
  liftPiece(liftKey('lift-post'), lift.post, 'på stolpe, takdrager over tekstilvegg', s.beamLift?.posts ?? 0);
  liftPiece(liftKey('lift-hook'), lift.hook, 'oppå tverrgående takdrager, takdrager over tekstilvegg', s.beamLift?.hooks ?? 0);
  // Byggeregel T15: a lifted beam ending on a wall between its posts, the same piece on top of the wall
  liftPiece(liftKey('lift-wall'), lift.hook, 'oppå vegg, takdrager over tekstilvegg', s.beamLift?.walls ?? 0);
}

/** Textile frames: 43TX cuts, 92LTX corner posts, 194 posts, braces and loose parts. */
function textileLines(s: FogaStructure, k: Kit): void {
  const { put, part, unit, r } = k;
  // Tekstilvegger, one frame on a wall or on foot plates (Bjørn 7.11.2026), each counted once in its parts
  // (calc/textile/common.ts): 43TX per cut length in one line, a 92LTX post per corner, the upright braces in 90 with
  // a 600 in each end, stored pre-assembled (the brace line names the frames it belongs to), and the loose parts:
  // 617, the splice connectors (609, 604), 520 on a wall and the foot plates
  const tf = r.textileFrame;
  const cuts = new Map<number, number>();
  const butt = new Map<string, number>();
  const braces = new Map<number, { qty: number; frames: string[] }>();
  const loose = new Map<string, number>();
  for (const { pos, parts } of s.frames) {
    for (const [len, qty] of parts.cuts) cuts.set(len, (cuts.get(len) ?? 0) + qty);
    for (const [len, ends, qty] of parts.butt ?? []) butt.set(`${len}|${ends}`, (butt.get(`${len}|${ends}`) ?? 0) + qty);
    const { qty, length } = parts.braces;
    if (qty) {
      const b = braces.get(length) ?? { qty: 0, frames: [] };
      b.qty += qty;
      b.frames.push(qty > 1 ? `${pos} (${qty})` : pos);
      braces.set(length, b);
    }
    for (const [code, q] of parts.loose) loose.set(code, (loose.get(code) ?? 0) + q);
  }
  if (cuts.size) {
    const p = fogaPart(tf.profile);
    const pieces = [...cuts.values()].reduce((a, b) => a + b, 0);
    const lm = [...cuts].reduce((a, [len, qty]) => a + (len * qty) / 1000, 0);
    put(BOM_GROUP.textile, p.code, { artnr: p.artnr, name: `${p.code} · ${p.name}`, detail: cutDetail(cuts, butt), preassembled: false, lm }, pieces);
  }
  if (s.cornerPosts?.length) {
    const p = fogaPart(tf.feet.cornerPost);
    const qty = s.cornerPosts.reduce((a, x) => a + x.qty, 0);
    const detail = s.cornerPosts.map((x) => `${x.qty} × ${x.H} mm`).join(', ');
    const lm = s.cornerPosts.reduce((a, x) => a + x.qty * x.H, 0) / 1000;
    put(BOM_GROUP.textile, p.code, { artnr: p.artnr, name: `${p.code} · ${p.name}`, detail, preassembled: false, lm }, qty);
  }
  if (s.textilePosts?.length) {
    // Byggeregel X23: picked whole, as tall as the textile, no foot (Bjørn 6.12.2026)
    const p = fogaPart(tf.feet.post);
    const qty = s.textilePosts.reduce((a, x) => a + x.qty, 0);
    const detail = s.textilePosts.map((x) => `${x.qty} × ${x.H} mm`).join(', ');
    put(
      BOM_GROUP.textile,
      `${p.code}-stolpe`,
      { artnr: p.artnr, name: `Stolpe ${p.code}`, detail, note: 'koblingspunkt for tekstilvegger', preassembled: true },
      qty,
    );
  }
  for (const [len, b] of braces) unit(BOM_GROUP.textile, 'Støttestag', tf.brace, len, tf.braceCoupling, b.qty, `til ${b.frames.join(', ')}`);
  // Loose parts in a fixed order (connectors, splices, brackets), then the foot plates as they come
  const first = [tf.corner, tf.splice.thread, tf.splice.slide.code, tf.wall.fixing.code];
  for (const code of [...first, ...[...loose.keys()].filter((c) => !first.includes(c))]) part(BOM_GROUP.textile, code, loose.get(code) ?? 0);
}

/** Shelves: brackets, corner rails and boards (H2, H3, H10–H13). */
function shelfLines(s: FogaStructure, k: Kit): void {
  const { put, r } = k;
  // Hyller (Byggeregler H2, H3, H10–H12): the brackets with their 600 into the post, stored mounted, and the boards (not Foga)
  const sh = r.shelf;
  const bracket = (code: string, qty: number, note: string) =>
    put(
      BOM_GROUP.shelves,
      `bracket|${code}`,
      {
        artnr: '',
        name: `Hylleknekt ${code}, ${sh.bracket} mm, med ${sh.coupling}`,
        detail: `${code} × ${sh.bracket} mm · ${endSeats(code)} × ${sh.coupling} (${fogaPart(sh.coupling).artnr}) · ${note}`,
        note,
        preassembled: true,
      },
      qty,
    );
  bracket(sh.end, s.shelves?.end ?? 0, 'ende');
  bracket(sh.twin, s.shelves?.twin ?? 0, 'mellom to hylleplater');
  // In inner corners (Byggeregler H10–H13): the short 91 under a corner board at the back and under a lone one at the
  // front, the 01 rails with their krok
  const co = sh.corner;
  put(
    BOM_GROUP.shelves,
    'bracket|short',
    {
      artnr: '',
      name: `Hylleknekt ${co.bracket}, ${co.short} mm, med ${sh.coupling}`,
      detail: `${co.bracket} (${fogaPart(co.bracket).artnr}) × ${co.short} mm · ${endSeats(co.bracket)} × ${sh.coupling} (${fogaPart(sh.coupling).artnr}) · i 01-skinne under hjørnehylle`,
      note: 'bak under hjørneplate, og foran når den står alene',
      preassembled: true,
    },
    s.shelves?.short ?? 0,
  );
  for (const [len, qty] of Object.entries(s.shelves?.rails ?? {}).sort((a, b) => Number(b[0]) - Number(a[0])))
    put(
      BOM_GROUP.shelves,
      `rail|${len}`,
      {
        artnr: '',
        name: `Hylleskinne ${co.rail}, ${len} mm, med ${co.hook}`,
        detail: `${co.rail} (${fogaPart(co.rail).artnr}) × ${len} mm · 1 × ${co.hook} · henger på toppskinne i hjørnet`,
        preassembled: true,
      },
      qty,
    );
  const kinds = s.shelves?.kinds ?? { standard: s.shelves?.boards ?? 0 };
  const board = fogaPart(sh.board.code).name;
  put(BOM_GROUP.shelves, 'board', { artnr: '', name: board, detail: `${sh.board.w} × ${sh.board.d} mm`, preassembled: false }, kinds.standard ?? 0);
  for (const k of ['corner', 'twoThirds'] as const) {
    const b = co.boards[k];
    put(BOM_GROUP.shelves, `board|${k}`, { artnr: '', name: b.name, detail: `${b.w} × ${b.d} mm · ${board}`, preassembled: false }, kinds[k] ?? 0);
  }
}

/** Counters built on site (K13, K23): posts, rails, plates, boards, inserts. */
function counterLines(s: FogaStructure, k: Kit): void {
  const { put, unit, putPlate, r } = k;
  // Disker built on site (Byggeregler K13): posts by profile, rails with their 600 mounted (stored so, like the wall's),
  // plates in their colour, tops and shelves. A standard counter is a calc line, picked whole (K22)
  const dk = r.counter;
  const cp = s.counters;
  // Profiles in code order, then longest first; plates by colour, then largest first; boards largest first
  const sizes = (k: string) => k.split('×').map(Number);
  const larger = (a: string, b: string) => sizes(b)[0] - sizes(a)[0] || sizes(b)[1] - sizes(a)[1];
  const split = (k: string) => k.split('|') as [string, string];
  const of = (m?: Record<string, number>) => Object.entries(m ?? {});
  // Posts by profile, then longest first: a podium's posts are as high as its parts (K12)
  for (const [k, qty] of of(cp?.posts).sort(([a], [b]) => split(a)[0].localeCompare(split(b)[0]) || +split(b)[1] - +split(a)[1])) {
    const [code, len] = split(k);
    put(
      BOM_GROUP.counters,
      `post|${k}`,
      { artnr: '', name: `Diskstolpe ${code}, ${len} mm`, detail: `${code} (${fogaPart(code).artnr}) × ${len} mm`, preassembled: false },
      qty,
    );
  }
  for (const [k, qty] of of(cp?.rails).sort(([a], [b]) => split(a)[0].localeCompare(split(b)[0]) || +split(b)[1] - +split(a)[1])) {
    const [code, len] = split(k);
    const name = code === dk.bottomRail ? 'Bunnskinne' : code === dk.innerRail ? 'Tverrskinne' : 'Skinne';
    unit(BOM_GROUP.counters, `Disk ${name.toLowerCase()}`, code, +len, dk.coupling, qty);
  }
  for (const [k, qty] of of(cp?.plates).sort(([a], [b]) => split(a)[0].localeCompare(split(b)[0]) || larger(split(a)[1], split(b)[1]))) {
    const [ral, size] = split(k);
    const [w, h] = sizes(size);
    for (let i = 0; i < qty; i++) putPlate({ group: 'counter', ral, w, h });
  }
  for (const [size, qty] of of(cp?.boards).sort(([a], [b]) => larger(a, b)))
    put(
      BOM_GROUP.counters,
      `board|${size}`,
      { artnr: '', name: `Topp- og hylleplate, ${fogaPart(dk.board.code).name}`, detail: `${size.replace('×', ' × ')} mm`, preassembled: false },
      qty,
    );
  // K23: under a counter over a foot plate, standard counters too, an insert 700 without set screw in each upright
  const ins = fogaPart(dk.insert.code);
  put(
    BOM_GROUP.counters,
    'insert',
    {
      artnr: ins.artnr,
      name: `${ins.code} · ${ins.name}`,
      detail: 'Under disk over fotplate, uten settskrue: i stolpene på gulvet, ikke på platen',
      preassembled: false,
    },
    s.counterInserts ?? 0,
  );
}

export function bom(s: FogaStructure, r: Recipes, z: BomSizes): Bom {
  const k = kit(r, z);
  const { lines } = k;
  // The order lines are added in decides the order within a subgroup where size does not
  for (const section of [postLines, railAndPlateLines, raisedLines, beamLines, textileLines, shelfLines, counterLines]) section(s, k);

  // Tree order; inside a subgroup beams longest first, plates tallest first then by RAL, the rest as added
  const order = (l: BomLine) => resolveGroup(l.group).order;
  return {
    lines: [...lines.values()]
      .sort((a, b) => order(a.line) - order(b.line) || b.size - a.size || (a.line.ral ?? '').localeCompare(b.line.ral ?? ''))
      .map((e) => e.line),
  };
}
