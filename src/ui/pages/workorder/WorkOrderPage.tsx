// Arbeidsordre: a prototype of what the OMS will issue once the quote is confirmed. Delivery, expected time from the
// order is started until it is signed off as delivered (A to B), the picking list, the stand sketch, the wall drawings
// with shelves and the print list.
// It can be filtered by product group, so carpet goes to the carpet layer and the stand to the stand builders. It shows the requirement to
// the OMS in practice: everything here comes from the drawing and the price list. Background: docs/prismodell.md.
// The plan carries the mållinjer of drawn beams off the grid (T15). Byggeregler P4, H8, T15 (docs/byggeregler.md).
import { useCalc, useSketch, useSketchDispatch } from '../../sketch';
import { motifLibrary } from '../../motifs';
import { Printer } from 'lucide-react';
import { useMemo, useState } from 'react';
import { FILL_NAME, foilRows, textileRows } from '../../../calc/textile/production';
import { groupItems, PRODUCT_GROUPS } from '../../../catalog/groups';
import { dateText, DELIVERY_FIELDS, today } from '../../../domain/delivery';
import { customerName, projectField } from '../../../domain/variant';
import { addTime, type HandlingStep, type Time } from '../../../cost/time';
import { Button } from '../../controls';
import { useGrunnlag } from '../../grunnlag';
import { raiseLen } from '../../../rules/rules';
import { CUT_FOOT, cutRows } from '../../cutList';
import { lanesOf, rollPieces } from '../../../domain/floor/lanes';
import { cornerLayout } from '../../../domain/shelves/corners';
import { shelfFaces } from '../../../domain/shelves/model';
import { hours } from '../../format';
import { standScope, standSize, TYPE_NAME } from '../../names';
import { pickRows, type PickRow } from './pickRows';
import { CornerNotes, ShelfElevation } from './ShelfElevation';
import { platedPosts, wiredPosts } from '../../editor/plan/raiseDrawing';
import { PodiumSides } from './PodiumSides';
import { PLAN_MARGIN } from '../../editor/plan/planStyle';
import { PlanPreview } from '../../editor/plan/PlanPreview';
import { PageBand } from '../../shell/PageBand';
import { VariantTabs } from '../../shell/VariantTabs';

/** From the order is started until it is delivered (docs/prismodell.md §5, Arbeidsordren). Vask and demontering come after the fair:
 *  they stay in the data for planning, but not on the work order. */
const A_TO_B: HandlingStep[] = ['plukk', 'forhåndsmontering', 'transport', 'montering'];
const STEP_NAME: Partial<Record<HandlingStep, string>> = { plukk: 'Plukk', forhåndsmontering: 'Forh.mont.', transport: 'Transport', montering: 'Montering' };

/** Minutes from the order is started until it is delivered. */
const aToB = (t: Time) => A_TO_B.reduce((a, st) => a + (t[st] ?? 0), 0);

/** Hours with one decimal, '–' for none. */
const h = (min: number | undefined) => (min ? hours(min) : '–');

/** The page for the sketch being edited, read from the store (ui/sketch.ts). */
export function WorkOrderPage() {
  const { sketch, current } = useSketch();
  const { project, variants } = sketch;
  const dispatch = useSketchDispatch();
  const onSelect = (index: number) => dispatch({ type: 'select', index });
  const calcOf = useCalc();
  const motifs = useMemo(() => motifLibrary(sketch.motifs), [sketch.motifs]);
  const { idx, rules } = useGrunnlag();
  const v = variants[current];
  const res = calcOf(v);
  const k = res.keyFigures;
  const customer = customerName(project);
  const sub = [projectField(project, 'prosjekt'), projectField(project, 'standnr') && `stand ${projectField(project, 'standnr')}`].filter(Boolean).join(' · ');
  const [issued] = useState(() => today());

  // Product groups on this order: those with something to pick or time to spend. The filter shows a subset.
  const allTime = res.groups.map((g) => ({ id: g.id, name: g.name, time: g.lines.reduce<Time>((a, l) => addTime(a, l.time), {}) }));
  const allPicks = groupItems(pickRows(res), (r) => r.group);
  const groupIds = PRODUCT_GROUPS.map((g) => g.id).filter(
    (id) => allPicks.some((x) => x.group.id === id) || allTime.some((t) => t.id === id && aToB(t.time) > 0),
  );
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const shown = new Set(groupIds.filter((id) => !hidden.has(id)));
  const toggle = (id: string) => setHidden((s) => (s.has(id) ? new Set([...s].filter((x) => x !== id)) : new Set([...s, id])));
  const filtered = shown.size < groupIds.length;

  // Once per order, not per product group: walking to and from the stand at montering (docs/kostmodell.md, Ordrekost); demontering
  // is only in the cost
  const orderTime = res.margin.order.filter((o) => o.minutes).map((o) => ({ id: o.id, name: o.name, time: { montering: o.minutes } as Time }));
  const timeRows = [...allTime.filter((r) => shown.has(r.id) && aToB(r.time) > 0), ...orderTime];
  const total = timeRows.reduce<Time>((a, r) => addTime(a, r.time), {});
  const steps = A_TO_B.filter((st) => timeRows.some((r) => r.time[st]));
  const tree = allPicks.filter((x) => shown.has(x.group.id));
  // Engangsteppe: the cut list in words for the carpet layer, per colour, lanes numbered as in the plan
  const carpets = shown.has('gulv')
    ? [...new Set(v.floor.tiles.filter((t) => t.roll).map((t) => t.product))].flatMap((a) => {
        const roll = idx.byArtnr.get(a)?.product.roll;
        if (!roll) return [];
        const r = idx.byArtnr.get(a)!;
        return [{ artnr: a, name: `${r.product.name} ${r.variant.name.toLowerCase()}`, rows: cutRows(rollPieces(lanesOf(v.floor.tiles, a, roll)), roll) }];
      })
    : [];
  // Shelves: each wall face with shelves seen straight on, measured from the floor (Byggeregel H8)
  const shelfFacesShown = shown.has('hyll') ? shelfFaces(v, rules) : [];
  // Raised walls (Byggeregler V18, S9): one face each with its raise and where the ceiling wires hang, unless the wall is
  // already drawn for its shelves
  const raisedWalls = shown.has('vegg')
    ? v.walls.filter((w) => raiseLen(w) > 0 && !shelfFacesShown.some((f) => f.wallId === w.id)).map((w) => ({ wallId: w.id, s: 1 as const, shelves: [] }))
    : [];
  const shelfWalls = [...shelfFacesShown, ...raisedWalls];
  const wired = wiredPosts(res);
  const plated = platedPosts(res);
  const shelfLayout = cornerLayout(v, rules);
  const prints = shown.has('prof') ? [...textileRows(res.production, customer), ...foilRows(v, rules.wall.plate, customer)] : [];
  const groupName = (id: string) => PRODUCT_GROUPS.find((g) => g.id === id)?.name ?? id;
  const missingDates = !DELIVERY_FIELDS.some((d) => project.delivery?.[d.key]);

  return (
    <>
      <PageBand title="Arbeidsordre" meta={`Variant ${v.name} · prototype`}>
        {variants.length > 1 && <VariantTabs variants={variants} current={current} onSelect={onSelect} />}
        {groupIds.length > 1 && (
          <div className="seg on-band wo-filter" role="group" aria-label="Produktgrupper på arbeidsordren">
            {groupIds.map((id) => (
              <button key={id} type="button" aria-pressed={shown.has(id)} onClick={() => toggle(id)}>
                {groupName(id)}
              </button>
            ))}
          </div>
        )}
        <Button onBand icon={Printer} onClick={() => window.print()}>
          Skriv ut
        </Button>
      </PageBand>
      <div className="doc-scroll">
        <div className="doc-note no-print">
          Prototype av arbeidsordren OMS skal lage når tilbudet er bekreftet · tider og priser er eksempeltall
          {missingDates && <span className="warn"> · leveransedatoer mangler, legg dem inn under kunde og prosjekt øverst</span>}
        </div>
        <article className="qdoc wo">
          <header className="qdoc-head">
            <div>
              <div className="eyebrow">
                Arbeidsordre · variant {v.name}
                {filtered ? ` · ${[...shown].map(groupName).join(', ').toLowerCase()}` : ' · standbygg'}
              </div>
              <h1 className={customer ? '' : 'missing'}>{customer || 'Kundenavn'}</h1>
              {sub && <div className="muted">{sub}</div>}
            </div>
            <div className="qdoc-from">
              <strong>Expo Planner</strong>
              <span className="muted num">{dateText(issued)}</span>
              <span className="faint">Ikke bekreftet ordre</span>
            </div>
          </header>

          <section className="qdoc-summary">
            <div className="qdoc-plan" style={{ aspectRatio: `${v.stand.width + 2 * PLAN_MARGIN} / ${v.stand.depth + 2 * PLAN_MARGIN}` }}>
              <PlanPreview
                v={v}
                res={res}
                groups={filtered ? shown : undefined}
                floorFull={shown.has('gulv')}
                positions
                textileLabels
                beamMeasures
                counterMeasures
              />
            </div>
            <dl>
              {DELIVERY_FIELDS.map((d) => (
                <div key={d.key}>
                  <dt className="num">{d.name}</dt>
                  <dd>{dateText(project.delivery?.[d.key]) || 'dato mangler'}</dd>
                </div>
              ))}
              <div className="wo-stand">
                <dt className="num">{standSize(v.stand)}</dt>
                <dd>
                  {TYPE_NAME[v.stand.type]} · {standScope(k)}
                </dd>
              </div>
              <div>
                <dt className="num">Ca. {h(aToB(total))} timer</dt>
                <dd>fra plukk til levert · montering {h(total.montering)} t</dd>
              </div>
            </dl>
          </section>

          {timeRows.length > 0 && (
            <section className="wo-sec">
              <div className="eyebrow">Forventet tid fra ordre til levert, timer</div>
              <div className="wo-time" style={{ gridTemplateColumns: `minmax(0, 1fr) repeat(${steps.length + 1}, 88px)` }}>
                <span className="wo-th">Produktgruppe</span>
                {steps.map((s) => (
                  <span key={s} className="wo-th r">
                    {STEP_NAME[s]}
                  </span>
                ))}
                <span className="wo-th r">Sum</span>
                {timeRows.map((r) => (
                  <Row key={r.id} name={r.name} time={r.time} steps={steps} />
                ))}
                <Row name="Sum" time={total} steps={steps} total />
              </div>
              <p className="foot">
                Vask og demontering skjer etter messen og planlegges i OMS. Mannskap og tidspunkt settes i OMS. Montørene melder faktisk tid per produktgruppe,
                så etterkalkylen kan rette tidene.
              </p>
            </section>
          )}

          <section className="wo-sec">
            <div className="eyebrow">Plukkliste</div>
            {!tree.length && <p className="foot">Ingenting å plukke{filtered ? ' i valgte grupper' : ''}.</p>}
            {tree.map(({ group, subgroups }) => (
              <div key={group.id} className="qgroup">
                <div className="wo-pick qgroup-head">
                  <span />
                  <span>{group.name}</span>
                  <span />
                </div>
                {subgroups.flatMap(({ items }) =>
                  items.map((l) => (
                    <div key={l.key} className="wo-pick qline">
                      <span className="wo-box" aria-hidden />
                      <span>
                        {l.title}
                        {l.code && !l.nobb && <span className="faint num"> · {l.code}</span>}
                        {brief(l) && <span className="muted num"> · {brief(l)}</span>}
                      </span>
                      <span className="num">{l.qty}</span>
                    </div>
                  )),
                )}
              </div>
            ))}
          </section>

          {shelfWalls.length > 0 && (
            <section className="wo-sec wo-shelves">
              <div className="eyebrow">
                {raisedWalls.length ? (shelfFacesShown.length ? 'Veggriss med hyller og hevede vegger' : 'Veggriss, hevede vegger') : 'Veggriss med hyller'}
              </div>
              {shelfWalls.map((f) => (
                <div key={`${f.wallId}${f.s}`} className="wo-elev-box">
                  <ShelfElevation v={v} built={res.built} wallId={f.wallId} s={f.s} shelves={f.shelves} layout={shelfLayout} wired={wired} plated={plated} />
                  <CornerNotes v={v} wallId={f.wallId} s={f.s} layout={shelfLayout} />
                </div>
              ))}
              {shelfFacesShown.length > 0 && <p className="foot">Høyde er overkant hylle fra gulvet. Lysmål er fri høyde mellom hyllene over hverandre.</p>}
              {wired.size > 0 && <p className="foot">Sirkel med kryss: vaier fra taket, V-oppheng i øyebolt M5 i toppskinnen.</p>}
            </section>
          )}

          {shown.has('disk') && <PodiumSides v={v} motifs={motifs} />}

          {carpets.length > 0 && (
            <section className="wo-sec">
              <div className="eyebrow">Kappliste engangsteppe</div>
              {carpets.map((c) => (
                <div key={c.artnr} className="qgroup">
                  <div className="wo-cut qgroup-head">
                    <span />
                    <span>
                      {c.name} <span className="faint num">· {c.artnr}</span>
                    </span>
                  </div>
                  {c.rows.map((r, k) => (
                    <div key={k} className="wo-cut qline">
                      <span className="wo-box" aria-hidden />
                      <span>
                        <strong>
                          {k + 1}. {r.cut}.
                        </strong>{' '}
                        <span className="muted">{r.what}</span>
                      </span>
                    </div>
                  ))}
                </div>
              ))}
              <p className="foot">{CUT_FOOT} Banenumrene står i skissen.</p>
            </section>
          )}

          {prints.length > 0 && (
            <section className="wo-sec">
              <div className="eyebrow">Trykkliste</div>
              <div className="wo-print qline eyebrow">
                <span>Pos</span>
                <span>Vegg</span>
                <span className="r">Ramme B × H</span>
                <span className="r">Trykk m/bleed</span>
                <span>Fil</span>
              </div>
              {prints.map((p) => (
                <div key={p.pos} className="wo-print qline">
                  <span className="num">{p.pos}</span>
                  <span>{p.where}</span>
                  <span className="num r">{p.foil ? 'Folie' : `${p.W} × ${p.H}`}</span>
                  <span className="num r">{p.fill === 'reuse' ? '–' : `${p.pw} × ${p.ph}`}</span>
                  <span className="num muted wo-file">{p.fileName ?? FILL_NAME[p.fill]}</span>
                </div>
              ))}
            </section>
          )}
        </article>
      </div>
    </>
  );
}

/** The picker needs the piece, not what it is made of: a pre-assembled unit shows only where it goes, never its
 *  components and their art.nr. Cut lengths, plate sizes and carpet pieces stay. Foga parts are not picked by their
 *  Nobb number either, so it is left out (P4: no art.nr for Foga parts). */
const brief = (l: PickRow) => (l.preassembled ? l.note : l.detail);

function Row({ name, time, steps, total }: { name: string; time: Time; steps: HandlingStep[]; total?: boolean }) {
  return (
    <>
      <span className={total ? 'wo-total' : ''}>{name}</span>
      {steps.map((s) => (
        <span key={s} className={'num r' + (total ? ' wo-total' : '')}>
          {h(time[s])}
        </span>
      ))}
      <span className={'num r wo-sum' + (total ? ' wo-total' : '')}>{h(aToB(time))}</span>
    </>
  );
}
