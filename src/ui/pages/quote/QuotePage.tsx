// Tilbud: an A4 document built from the calc. Printing from the browser gives the PDF.
import { useCalc, useSketch, useSketchDispatch } from '../../sketch';
import { motifLibrary } from '../../motifs';
import { openingsOf } from '../../../domain/doorList';
import { neighbourNotes } from '../../../domain/neighbour';
import { lazy, Suspense, useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { positionsOf } from '../../../calc/positions';
import { printFiles } from '../../../calc/textile/production';
import { frameSizes, mountName } from '../../../calc/textile/lines';
import { quoteGroups } from '../../../calc/quoteLines';
import { roomName, roomSize } from '../../../domain/rooms';
import { rooms, type RoomAt } from '../../../domain/areas';
import { standardBeamsOn } from '../../../domain/walls';
import { dateText, DELIVERY_FIELDS, today, validUntil } from '../../../domain/delivery';
import { isFixedField, projectField, standWallTerms } from '../../../domain/variant';
import { Button } from '../../controls';
import { download } from '../../download';
import { artnrName, plateName, productOf, useGrunnlag } from '../../grunnlag';
import { count, fmt, kr, mm } from '../../format';
import { discountName } from '../../../pricing/discount';
import { beamSummary, capitalise, frameCount, fromOrganiser, standSize, TYPE_NAME } from '../../names';
import { PLAN_MARGIN } from '../../editor/plan/planStyle';
import { PlanPreview } from '../../editor/plan/PlanPreview';
import { PageBand } from '../../shell/PageBand';
import { VariantTabs } from '../../shell/VariantTabs';
import { printCsv } from './printCsv';

// three.js stays in its own chunk, loaded when the quote opens
const QuoteRender = lazy(() => import('../../editor/scene3d/QuoteRender').then((m) => ({ default: m.QuoteRender })));

/** The page for the sketch being edited, read from the store (ui/sketch.ts). */
export function QuotePage() {
  const { sketch, current } = useSketch();
  const { project, variants } = sketch;
  const dispatch = useSketchDispatch();
  const onSelect = (index: number) => dispatch({ type: 'select', index });
  const calcOf = useCalc();
  const motifs = useMemo(() => motifLibrary(sketch.motifs), [sketch.motifs]);
  const { catalog, rules } = useGrunnlag();
  const v = variants[current];
  const res = calcOf(v);
  const k = res.keyFigures;
  const field = (id: string) => projectField(project, id);
  const customer = field('kunde');
  const sub = [field('prosjekt'), field('standnr') && `stand ${field('standnr')}`].filter(Boolean).join(' · ');
  const extra = project.fields.filter((f) => !isFixedField(f.id) && f.value.trim());
  // Sent today: the quote holds 30 days, but ends 14 days before montering when that comes first (rules.quote)
  const [sent] = useState(() => today());
  const valid = validUntil(sent, project.delivery, rules.quote);
  const delivery = DELIVERY_FIELDS.filter((d) => project.delivery?.[d.key]).map((d) => `${d.name} ${dateText(project.delivery?.[d.key])}`);
  const groups = quoteGroups(res.groups);
  const lines = groups.flatMap((g) => g.lines);
  // Position numbers: the article each drawn thing is priced on (calc/positions.ts)
  const pos = positionsOf(v, res, catalog);
  const placeholders = lines.filter((l) => l.placeholder).length;
  const labourLines = lines.some((l) => l.group === 'tjen.montering');
  const inFrame = rules.textile.inFrame;

  // Summary next to the sketch
  const plates = [...new Set(res.built.mods.filter((m) => !m.opening).map((m) => m.plate))];
  const openingNames = Object.entries(
    openingsOf(v).reduce<Record<string, number>>((a, o) => {
      const n = productOf(o.product)?.name.toLowerCase() ?? o.product;
      a[n] = (a[n] ?? 0) + 1;
      return a;
    }, {}),
  ).map(([n, q]) => `${q} ${n}`);
  const floorNames = Object.keys(k.floor).map(artnrName);
  const facts: [string, string][] = [
    [standSize(v.stand), `${fmt(k.area)} m² · ${TYPE_NAME[v.stand.type]} · ${k.openSides} åpne sider`],
    [
      `${fmt(k.wallLm - k.organiserWallLm, 2)} lm vegg`,
      [
        `veggplate ${plates.map((r) => `${plateName(r).toLowerCase()} RAL ${r}`).join(', ')}`,
        ...openingNames,
        ...(k.organiserWallLm ? [`${fmt(k.organiserWallLm, 2)} lm standvegg fra arrangøren`] : []),
      ].join(' · '),
    ],
    k.beamLm
      ? [
          `${fmt(k.beamLm)} m takdrager`,
          [
            k.organiserBeamLm ? `${fmt(k.organiserBeamLm)} m fra arrangøren` : beamSummary(k),
            ...(k.innerBeamLm ? [`${fmt(k.innerBeamLm)} m innvendig`] : []),
          ].join(' · '),
        ]
      : ['Uten takdrager', !standardBeamsOn(v) ? 'åpen stand etter ønske' : 'ingen åpne sider å avstive'],
    k.floorTotal
      ? [floorNames.join(', '), `${fmt(k.floorTotal)} m² ferdig lagt${v.floor.protection ? ' med monteringsbeskyttelse' : ''}`]
      : ['Hallgulv uten belegg', ''],
  ];
  // Rooms (R1), whatever walls they have, in one line: each with its doors and curtains
  const all = rooms(v);
  if (all.length) {
    const flex = new Map(v.doors.map((d) => [d.id, d]));
    const kind = (at: RoomAt) => {
      const ps = at.area.doors.map((d) => {
        const f = flex.get(d.id);
        return f ? (productOf(f.product)?.name.toLowerCase() ?? f.product) : 'tekstildør';
      });
      return `med ${ps.join(' og ')}`;
    };
    facts.splice(2, 0, [
      all.map((x) => `${roomName(x.room)} ${roomSize(x.area)}`).join(', '),
      all.map(kind).join(' · ') + (k.roomWallLm ? ` · ${fmt(k.roomWallLm)} lm vegg rundt` : ''),
    ]);
  }
  const P = res.production;
  const files = printFiles(P, customer);
  if (P.pieces.length || P.free.length) {
    facts.push([
      `${fmt(k.textileM2)} m² tekstil`,
      [
        P.pieces.length ? `${frameCount(P.pieces.length)} på systemvegg` : '',
        P.free.some((f) => f.mount !== 'disk') ? `${frameCount(P.free.filter((f) => f.mount !== 'disk').length)} på fotplater` : '',
        P.free.some((f) => f.mount === 'disk') ? `${frameCount(P.free.filter((f) => f.mount === 'disk').length)} på disk` : '',
      ]
        .filter(Boolean)
        .join(' · '),
    ]);
  }

  const unpriced = v.loose.filter((l) => !l.price);
  const neighbour = neighbourNotes(v, rules);
  // Stand walls and takdrager the organiser pays: not the exhibitor's lines, only named
  const organiser = fromOrganiser(k, plateName(standWallTerms(project).ral));

  return (
    <>
      <PageBand title="Tilbud" meta={`Variant ${v.name} · ${kr(res.sum)} kr eks. mva.`}>
        {variants.length > 1 && <VariantTabs variants={variants} current={current} onSelect={onSelect} />}
        {(P.pieces.length > 0 || P.free.length > 0) && (
          <Button onBand icon={Download} onClick={() => download(printCsv(P, inFrame, customer), 'text/csv;charset=utf-8', `trykkliste-variant-${v.name}.csv`)}>
            Trykkliste
          </Button>
        )}
        <Button onBand icon={Printer} onClick={() => window.print()}>
          Skriv ut
        </Button>
      </PageBand>
      <div className="doc-scroll">
        <div className="doc-note no-print">
          Forhåndsvisning · utskrift gir PDF
          {!customer && <span className="warn"> · kundenavn mangler, legg det inn under kunde og prosjekt øverst</span>}
          {!project.delivery?.montering && <span className="warn"> · monteringsdato mangler, tilbudet gjelder da {rules.quote.validDays} dager</span>}
          {valid.late && <span className="warn"> · montering er nærmere enn {rules.quote.beforeMount} dager</span>}
        </div>
        <article className="qdoc">
          <header className="qdoc-head">
            <div>
              <div className="eyebrow">Tilbud · standbygg · variant {v.name}</div>
              <h1 className={customer ? '' : 'missing'}>{customer || 'Kundenavn'}</h1>
              {sub && <div className="muted">{sub}</div>}
              {delivery.length > 0 && <div className="muted num">{delivery.join(' · ')}</div>}
              {extra.length > 0 && (
                <div className="muted extra">
                  {extra.map((f) => (
                    <span key={f.id}>
                      <span className="faint">{f.name}</span> {f.value}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="qdoc-from">
              <strong>Expo Planner</strong>
              <span className="muted num">{dateText(sent)}</span>
              <span className={'num' + (valid.late ? ' warn' : ' muted')}>Gyldig til {dateText(valid.until)}</span>
              <span className="faint">Veiledende · ikke bindende</span>
            </div>
          </header>

          <Suspense fallback={<div className="qdoc-render" />}>
            <QuoteRender v={v} res={res} motifs={motifs} />
          </Suspense>

          <section className="qdoc-summary">
            <div className="qdoc-plan" style={{ aspectRatio: `${v.stand.width + 2 * PLAN_MARGIN} / ${v.stand.depth + 2 * PLAN_MARGIN}` }}>
              <PlanPreview v={v} res={res} positions />
            </div>
            <dl>
              {facts.map(([a, b], i) => (
                <div key={i}>
                  <dt className="num">{a}</dt>
                  {b && <dd>{b}</dd>}
                </div>
              ))}
            </dl>
          </section>

          <section className="qdoc-lines">
            <div className="qgrid eyebrow">
              <span>Pos.</span>
              <span>Post</span>
              <span>Antall</span>
              <span>Á pris</span>
              <span>Sum</span>
            </div>
            {groups.map((g) => (
              <div key={g.id} className="qgroup">
                <div className="qgrid qgroup-head">
                  <span className="qhead-name">{g.name}</span>
                  <span />
                  <span />
                  <span className="num">{kr(g.sum)}</span>
                </div>
                {g.lines.map((l, i) => (
                  <div key={l.artnr + l.name + i} className="qgrid qline">
                    <span className="qpos">
                      {pos.ofLine(l).map((n) => (
                        <PosChip key={n} n={n} />
                      ))}
                    </span>
                    <span>
                      {l.name}
                      {l.placeholder && <span className="mark"> *</span>}
                      {l.terms && <span className="muted"> · {l.terms}</span>}
                      {/* Byggeregel X16: a frame whose two faces differ, named per side under its one line */}
                      {l.quote?.sides && <span className="muted qsides">Per ramme: {l.quote.sides.join(' · ')}</span>}
                      {/* Byggeregel X23: a fabric carried whole across a T, a side of its own */}
                      {l.quote?.whole && <span className="muted qsides">Hel duk: {l.quote.whole.join(' · ')}</span>}
                    </span>
                    <span className="num muted">
                      {fmt(l.qty, l.unit === 'lm' ? 2 : 1)} {l.unit}
                    </span>
                    <span className="num muted">{kr(l.price)}</span>
                    <span className="num">{kr(l.sum)}</span>
                  </div>
                ))}
              </div>
            ))}
            <div className="qdoc-total">
              {res.discount > 0 && (
                <>
                  <div className="row">
                    <span>Sum</span>
                    <span className="num">{kr(res.gross)} kr</span>
                  </div>
                  <div className="row">
                    <span>{discountName(v.discount)}</span>
                    <span className="num">−{kr(res.discount)} kr</span>
                  </div>
                </>
              )}
              <div className="row">
                <span>Sum eks. mva.</span>
                <span className="num">{kr(res.sum)} kr</span>
              </div>
              <div className="row">
                <span>Mva. {fmt(rules.vat * 100, 0)} %</span>
                <span className="num">{kr(res.sum * rules.vat)} kr</span>
              </div>
              <div className="row grand">
                <span>Sum inkl. mva.</span>
                <span className="num big">{kr(res.sum * (1 + rules.vat))}</span>
                <span className="num muted">kr</span>
              </div>
            </div>
            {organiser && <p className="foot">{capitalise(organiser)} leveres av arrangøren og inngår ikke i tilbudet.</p>}
            {placeholders > 0 && <p className="foot">* {count(placeholders, 'linje', 'linjer')} har plassholderpris og må bekreftes før tilbudet sendes.</p>}
          </section>

          {files.length > 0 && (
            <section className="qdoc-terms qdoc-files">
              <div className="eyebrow">Trykkfiler</div>
              <div>
                <p className="lead">
                  Lever én PDF per tekstil i {inFrame.scale} % av full størrelse, med {inFrame.bleed} mm bleed på hver side i full størrelse, og med filnavnet
                  under.
                </p>
                <div className="qfile eyebrow">
                  <span>Pos</span>
                  <span>Vegg</span>
                  <span className="r">Tekstil B × H</span>
                  <span className="r">Fil {inFrame.scale} %</span>
                  <span>Filnavn</span>
                </div>
                {files.map((f) => (
                  <div key={f.pos} className="qfile qline">
                    <span className="num">{f.pos}</span>
                    <span>{f.where}</span>
                    <span className="num r">
                      {fmt(f.W, 0)} × {fmt(f.H, 0)}
                    </span>
                    <span className="num r">
                      {fmt(f.fw ?? 0, 1)} × {fmt(f.fh ?? 0, 1)}
                    </span>
                    <span className="num muted qfile-name">{f.fileName}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="qdoc-terms">
            <div className="eyebrow">Forutsetninger</div>
            <ul>
              <li>
                Standvegger i systemprofil {mm(rules.wall.post)} × {mm(rules.wall.post)} mm, cc {mm(rules.wall.span.max)}, høyde {mm(rules.wall.height)} mm på
                justerbare føtter ({mm(rules.wall.feet)} mm). Plater {rules.wall.plate.width} × {rules.wall.plate.height} mm.
              </li>
              {k.beamLm > 0 && (
                <li>
                  Takdrager {mm(rules.beam.height)} × {mm(rules.beam.thickness)} mm langs åpne sider, lengder inntil {fmt(rules.beam.max)} m, skjøtt med stolpe
                  og tverrdrager.
                  {k.innerBeamLm > 0 && ' Innvendige takdragere henger på krok i andre takdragere, ellers på stolpe med fotplate.'}
                </li>
              )}
              {/* Byggeregel X16: one sentence on textile walls, the mounting per size */}
              {(P.pieces.length > 0 || P.free.length > 0) && (
                <li>
                  Tekstilvegger i InFrame, 43TX-ramme med duk, mål er synlig flate:{' '}
                  {frameSizes(P)
                    .map((x) => `${x.qty} stk ${x.size.name} ${mountName(x.mount)}${x.mount === 'fotplater' ? ' med duk på begge sider' : ''}`)
                    .join(', ')}
                  .{files.length > 0 && ' Trykkfilene leveres som beskrevet over.'}
                </li>
              )}
              {/* Byggeregel N1: approval from the neighbour for what is tall near them */}
              {neighbour.length > 0 && (
                <li>
                  Over {mm(rules.wall.height + rules.wall.feet)} mm nærmere enn {mm(rules.neighbour.distance)} mm fra nabostand (
                  {[
                    ...new Set(neighbour.map((n) => (n.kind === 'wall' ? 'hevet vegg' : n.kind === 'textileDoor' ? 'høy tekstildør' : 'høy tekstilvegg'))),
                  ].join(' og ')}
                  ): krever godkjenning fra nabo, og siden mot naboen skal være nøytral (hvit tekstil, systemvegg eller slett plate i arrangørens farge, uten
                  print eller dekal) om ikke annet er avtalt med naboen.
                </li>
              )}
              {k.floorTotal > 0 && <li>Gulv ferdig lagt{v.floor.protection ? ' med monteringsbeskyttelse' : ''}.</li>}
              {unpriced.length > 0 && <li>Løse linjer uten pris avtales separat: {unpriced.map((l) => l.name).join(', ')}.</li>}
              <li>
                Montering og demontering inngår i prisene.{labourLines ? ' Arbeidstimer gjelder hjelp med eget utstyr.' : ''} Strøm og lys bestilles via hallens
                leverandør der det kreves.
              </li>
              <li>
                Alle priser er eks. mva. Tilbudet gjelder til {dateText(valid.until)}
                {valid.byMount ? `, ${rules.quote.beforeMount} dager før montering` : ''}. Det er veiledende og bekreftes ved bestilling.
              </li>
            </ul>
          </section>
        </article>
      </div>
    </>
  );
}

/** A position number: a small ink-edged square, as on the drawing. */
function PosChip({ n }: { n: number }) {
  return <span className="pos-chip num">{n}</span>;
}
