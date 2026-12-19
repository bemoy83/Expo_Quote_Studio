import { FineContext } from './editor/fine';
import { Maximize2 } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { r2 } from '../calc/referenceStands';
import { addObject } from '../domain/objects';
import { addDefaultRoom } from '../domain/rooms';
import { paintAllCounters, paintAllDoors, paintAllWalls } from '../domain/paint';
import { fillKeeping } from './editor/fillKeeping';
import { paintAllCurtains } from '../domain/doors';
import type { StandWallTerms, Variant } from '../domain/types';
import { customerName, fillFloor, standWallTerms } from '../domain/variant';
import { basisLabel, basisRef, sameBasis } from '../cost/basis';
import { newSketch, parse, serialize, type Sketch } from '../persistence/file';
import { KEYS, loadJson, loadSketch, saveJson, saveSketch } from '../persistence/storage';
import { createSketchStore } from '../state/sketchStore';
import { SketchContext } from './sketch';
import { CalcPanel } from './editor/calc/CalcPanel';
import { chosenLines } from './editor/calc/link';
import { positionsOf, type Positioned } from '../calc/positions';
import { calcOf } from './calcCache';
import { editNote, editResult, guarded, ratioFor, refused } from './editor/edits';
import { CatalogPage } from './pages/catalog/CatalogPage';
import { CostBasisPage } from './pages/costbasis/CostBasisPage';
import { setPage, useNav } from './nav';
import { IconButton, Toast } from './controls';
import { download } from './download';
import { current, plateColor, productOf, useGrunnlag } from './grunnlag';
import { hint, HINT_3D } from './editor/hints';
import { motifLibrary, readMotif } from './motifs';
import { NameTip } from './NameTip';
import { Rail } from './editor/panel/Rail';
import { DrawerHandle } from './editor/plan/DrawerHandle';
import { Drawers } from './editor/plan/Drawers';
import { PlanPreview } from './editor/plan/PlanPreview';
import { useAfterFirstPaint } from './afterFirstPaint';
import { PlanView } from './editor/plan/PlanView';
import { PriceChangePill } from './editor/plan/PriceChangePill';
import { QuickPicks } from './editor/plan/quick/QuickPicks';
import { keptFor } from './editor/plan/grips';
import { hasDrawer, type DrawerState, type PlanSelection } from './editor/plan/selection';
import { StandChip } from './editor/plan/StandChip';
import { ToolDock } from './editor/plan/ToolDock';
import { usePriceChange } from './editor/plan/usePriceChange';
import { QuotePage } from './pages/quote/QuotePage';
import { SketchBand, type Layout } from './shell/SketchBand';
import { StorageNotice } from './shell/StorageNotice';
import { ErrorBoundary, ViewError } from './ErrorBoundary';
import { TopNav } from './shell/TopNav';
import type { Highlight, PenTool } from './editor/tools';
import { useCloseRooms } from './editor/useCloseRooms';
import { useShortcuts } from './editor/useShortcuts';
import { useToast } from './useToast';
import { useTools } from './editor/useTools';
import { WorkOrderPage } from './pages/workorder/WorkOrderPage';
import { feilTekst } from './feilTekster';

// three.js is only loaded when the 3D view is opened
const Scene3D = lazy(() => import('./editor/scene3d/Scene3D').then((m) => ({ default: m.Scene3D })));
// The plan's 3D mini map shares three.js and the scene builder with it, so they load with the plan (and 3D opens quicker)
const Scene3DPreview = lazy(() => import('./editor/scene3d/Scene3DPreview').then((m) => ({ default: m.Scene3DPreview })));

function exampleSketch(): Sketch {
  let v: Variant = fillFloor(r2(), '5903');
  v = addObject(v, current().place, '5276', 4, 2.7) ?? v;
  v = addObject(v, current().place, '5186', 3.3, 2.7) ?? v;
  v = addObject(v, current().place, '5186', 4.7, 2.7) ?? v;
  return { ...newSketch(), variants: [v] };
}

export default function App() {
  // The grunnlag in use: a new one (product list, assumptions, kostgrunnlag) re-renders the app and calculates anew
  const { catalog, costBasis, grunnlag, idx, pricing } = useGrunnlag();
  // The sketch and its undo history (state/sketchStore.ts), read by the pages and the band through SketchContext
  const [store] = useState(() => createSketchStore(loadSketch() ?? exampleSketch()));
  const { dispatch } = store;
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const { sketch, current } = state;
  const v = sketch.variants[current];
  const vRef = useRef(v);
  useEffect(() => {
    vRef.current = v;
  }, [v]);
  const terms = standWallTerms(sketch.project);
  const calcFor = useCallback((x: Variant) => calcOf(x, terms, grunnlag), [terms, grunnlag]);
  /** Who pays the stand walls and their colour: a project setting, set from the stand chip. */
  const setTerms = (patch: Partial<StandWallTerms>) => dispatch({ type: 'standWalls', patch });
  const res = calcFor(v);
  // The page open, and a kostgrunnlag path from «Slik er det regnet» it opens on (ui/nav.ts)
  const { page, basisFocus } = useNav();
  const [view, setView] = useState<'plan' | '3d'>('plan');
  const painted = useAfterFirstPaint();
  /** Why what the plan's pointer aims at cannot be stored, shown in the hint line instead of the tool's help. */
  const [planHint, setPlanHint] = useState<string | null>(null);
  const [tab, setTabRaw] = useState('vegg');
  /** Panel and calc can be folded away for more drawing room; remembered on this machine. */
  const [layout, setLayout] = useState<Layout>(() => ({ ...LAYOUT, ...loadJson<Partial<Layout>>(KEYS.layout, {}) }));
  const fold = (k: keyof Layout, open: boolean) => setLayout((l) => ({ ...l, [k]: open }));
  useEffect(() => {
    saveJson(KEYS.layout, layout);
  }, [layout]);
  const [highlight, setHighlight] = useState<Highlight>(null);
  /** What the kalkyle line hovered or open prices, marked in the plan (ui/editor/calc/link.ts). */
  const [marks, setMarks] = useState<readonly Positioned[]>([]);
  const [selection, setSelectionRaw] = useState<PlanSelection>({});
  /** «Fin», one switch for all pens and drags, and «Fri», never on with it (ui/editor/fine.tsx). */
  const [steps, setSteps] = useState({ fine: false, free: false });
  const fineCtx = useMemo(
    () => ({ ...steps, setFine: (fine: boolean) => setSteps({ fine, free: false }), setFree: (free: boolean) => setSteps({ fine: false, free }) }),
    [steps],
  );
  /** The drawer has its own state: a plain click only selects; Detaljer in the pill opens it (docs/pille-og-skuff.md). */
  const [drawer, setDrawer] = useState<DrawerState>('closed');
  /** Select; the drawer stays open while the selection has one (another wall, a frame on it), else it closes. */
  const setSelection = useCallback((s: PlanSelection) => {
    setSelectionRaw(s);
    if (!hasDrawer(s, 'plan', vRef.current)) setDrawer('closed');
  }, []);
  /** Select and open the drawer in detail: Detaljer in the pill (plan and 3D), a frame chosen in the panel. */
  const openDrawer = useCallback((s: PlanSelection) => {
    setSelectionRaw(s);
    setDrawer(hasDrawer(s, 'plan', vRef.current) ? 'detail' : 'closed');
  }, []);
  const drawerOpen = drawer !== 'closed' && hasDrawer(selection, view, v);
  const [toast, showToast] = useToast();
  const fileInput = useRef<HTMLInputElement>(null);

  /** The sketch was not kept in this browser at the last save: the banner offers it as a file (StorageNotice). */
  const [unsaved, setUnsaved] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setUnsaved(!saveSketch(sketch)), 300);
    return () => window.clearTimeout(t);
  }, [sketch]);

  const motifs = useMemo(() => motifLibrary(sketch.motifs), [sketch.motifs]);
  const tools = useTools({
    v,
    res,
    motifs,
    onPick: (b) => {
      setView('plan');
      // What the pen has grips for stays chosen: a room for Vegg, a counter for Disker og podier (R8, K14)
      setSelection(keptFor(selection, b, v));
    },
    onErase: () => setView('plan'),
  });
  const { tool, setTool, brush, active, pick } = tools;
  const ratio = useMemo(() => ratioFor(motifs), [motifs]);
  const { closeSince, editDone, onCheckpoint, onDragEnd } = useCloseRooms({ v, vRef, dispatch, setSelection, showToast });
  // Every edit keeps textiles and foils valid: on a wall, off openings, inside their felt; an area it walls in with a
  // door becomes a room (useCloseRooms.ts).
  const onEdit = useCallback(
    (fn: (v: Variant) => Variant, history = true) => {
      const apply = (x: Variant) => guarded(x, fn, ratio);
      // A door left with no free floor on either side refuses the edit (Byggeregel D7), and so do foot plates that would
      // meet a plate or foot on the floor (F2); else what the neighbour rule did by itself (N1)
      const no = (history ? editNote : refused)(vRef.current, fn, ratio);
      if (no) showToast({ text: no });
      dispatch({ type: 'edit', fn: apply, history });
      if (!history) return;
      editDone();
      closeSince(vRef.current, apply(vRef.current));
    },
    [ratio, showToast, dispatch, editDone, closeSince],
  );
  /** How the plan, 3D and the drawers change the sketch. */
  const edit = useMemo(() => ({ onEdit, onCheckpoint, onDragEnd }), [onEdit, onCheckpoint, onDragEnd]);
  /** What an edit on the sketch shown would store, and its calc: the plan shows it dimmed before the click. */
  const preview = useMemo(() => ({ result: (fn: (x: Variant) => Variant) => editResult(v, fn, motifs), calc: calcFor }), [v, motifs, calcFor]);

  /** Changing panel tab always returns to Velg. */
  const setTab = (k: string) => {
    setTabRaw(k);
    setTool('select');
  };
  /** Plan or 3D, from the stand chip or a mini map: always in Velg. The brushes only draw in the plan, and the drawers only
   *  open in Velg, so a pen carried into 3D would leave a clicked wall without its drawer. */
  const showView = (x: 'plan' | '3d') => {
    setView(x);
    setTool('select');
  };

  useShortcuts({
    v,
    tools,
    selection,
    setSelection,
    drawerOpen,
    onEdit,
    onToast: showToast,
    undo: () => dispatch({ type: 'undo' }),
    redo: () => dispatch({ type: 'redo' }),
  });

  /** Sketches opened or started; a new one starts the price change over. */
  const [loads, setLoads] = useState(0);
  const change = usePriceChange(res.sum, `${loads}:${current}`);
  // The plan and the kalkyle point at each other through the position numbers (ui/editor/calc/link.ts)
  const pos = useMemo(() => positionsOf(v, res, catalog), [v, res, catalog]);
  const chosen = useMemo(() => chosenLines(selection, pos, res.built.mods, res.groups, catalog), [selection, pos, res, catalog]);
  const others = sketch.variants
    .filter((_, i) => i !== current)
    .map((x) => {
      const r = calcFor(x);
      return { name: x.name, sum: r.sum, res: r };
    });
  const saveFile = () => {
    const name = customerName(sketch.project).replace(/[^A-Za-z0-9æøåÆØÅ]+/g, '') || 'standskisse';
    // The file remembers which kostgrunnlag, and which grunnlag as a whole, the quote was calculated with
    const project = { ...sketch.project, costBasis: basisRef(costBasis, pricing.code), grunnlag: grunnlag.code };
    download(serialize({ ...sketch, project }), 'application/json', `${name}.standskisse.json`);
  };
  /** Replace the whole sketch (Ny, Åpne fil). One undo step, offered in the toast. */
  const load = (next: Sketch, text: string) => {
    dispatch({ type: 'load', sketch: next });
    setLoads((n) => n + 1);
    setSelection({});
    setTool('select');
    showToast({ text, action: 'Angre', onAction: () => dispatch({ type: 'undo' }) });
  };
  const newFile = () => {
    load(newSketch(), 'Nytt tilbud startet');
    setPage('skisse');
    setView('plan');
    setTabRaw('vegg');
  };
  const openFile = async (f: File) => {
    const r = parse(await f.text());
    if (!r.ok) return showToast(feilTekst(r.error));
    const was = r.sketch.project.costBasis;
    const now = basisRef(costBasis, pricing.code);
    // Same name with other numbers counts too: the code says the content differs
    const otherBasis = was && !sameBasis(was, now);
    // The rest of the grunnlag (rules, product list, the Foga system) is told only when the kostgrunnlag is the same
    const otherRest = !otherBasis && r.sketch.project.grunnlag !== undefined && r.sketch.project.grunnlag !== grunnlag.code;
    const other = otherBasis
      ? ` · regnet med kostgrunnlag ${basisLabel(was, true)}, nå ${basisLabel(now, true)}`
      : otherRest
        ? ' · regnet med andre regler eller en annen produktliste enn nå'
        : '';
    const left = r.dropped?.length ? ` · ${r.dropped.length === 1 ? 'motivet' : 'motivene'} ${r.dropped.join(', ')} kunne ikke brukes og er utelatt` : '';
    load(r.sketch, `Åpnet ${f.name}${other}${left}`);
  };

  const brushLabel = tools.describeBrush();

  const fillWithPen = () => {
    if (brush?.kind !== 'floor') return;
    const product = brush.product;
    const width = idx.byArtnr.get(product)?.product.roll;
    onEdit((x) => fillFloor(x, product, width ? { width, rates: pricing.carpet } : undefined));
  };
  /** Bakrom 1 × 1 m with a door in a free corner; from the wall tool's quick picks and the panel. */
  const addRoom = () => {
    const door = catalog.products.find((p) => p.opening === 'door')!.variants[0].artnr;
    const next = addDefaultRoom(v, door);
    if (next) onEdit(() => next);
    else showToast('Ingen ledige hjørner til bakrom');
  };
  /** A customer's own motif into the library. From the profiling tool it also becomes the pen; the panel only adds it. */
  const uploadMotif = async (f: File, take = true) => {
    try {
      const m = await readMotif(
        f,
        motifs.map((x) => x.id),
      );
      dispatch({ type: 'motifs', motifs: [...sketch.motifs, m] });
      if (take) pick({ kind: 'motif', motif: m.id });
      showToast(`${m.name} lagt til i grafikkbiblioteket`);
    } catch (e) {
      showToast((e as Error).message);
    }
  };
  const quick = (
    <QuickPicks
      tool={active}
      brush={brush}
      name={brushLabel.name}
      meta={brushLabel.meta}
      wallRal={tools.wallRal}
      motifs={motifs}
      onPick={(b) => pick(b)}
      onMore={() => {
        if (active === 'select' || active === 'erase') return;
        setTabRaw(PANEL_TAB[active]);
        fold('panel', true);
      }}
      onAddRoom={addRoom}
      onUpload={(f) => void uploadMotif(f)}
      floorSize={tools.floorSize}
      onFloorSize={tools.setFloorSize}
      otherSize={tools.otherSize}
      onOtherSize={tools.setOtherSize}
      onFill={fillWithPen}
      onFillWalls={() => fillKeeping(v, (x, prints) => paintAllWalls(x, tools.wallRal, prints), onEdit, showToast)}
      onFillPodiums={() => onEdit((x) => paintAllCounters(x, tools.podiumRal).v)}
      onFillDoors={(ral) => fillKeeping(v, (x, prints) => paintAllDoors(x, ral, (a) => productOf(a)?.opening === 'door', prints), onEdit, showToast)}
      onFillCurtains={(fabric) => onEdit((x) => paintAllCurtains(x, fabric, (a) => productOf(a)?.opening === 'curtain'))}
      standRal={v.defaultPlate}
      picks={tools.picks}
    />
  );
  return (
    <SketchContext.Provider value={store}>
      <FineContext.Provider value={fineCtx}>
        <div className="app">
          <TopNav onNew={newFile} onOpen={() => fileInput.current?.click()} onSave={saveFile} />
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void openFile(f);
              e.target.value = '';
            }}
          />
          <StorageNotice unsaved={unsaved} onSaveFile={saveFile} />
          {page === 'skisse' ? (
            <>
              <SketchBand res={res} others={others} layout={layout} fold={fold} />
              <div className="workspace">
                <Rail
                  v={v}
                  res={res}
                  tab={tab}
                  setTab={setTab}
                  open={layout.panel}
                  setOpen={(o) => fold('panel', o)}
                  tool={tool}
                  brush={brush}
                  pick={pick}
                  picks={tools.picks}
                  onEdit={onEdit}
                  onToast={showToast}
                  motifs={motifs}
                  onUpload={(f) => void uploadMotif(f, false)}
                  onAddRoom={addRoom}
                  onSelect={(s) => {
                    setTool('select');
                    openDrawer(s);
                  }}
                  selection={selection}
                />
                <main className="stage">
                  <div className="plan-wrap">
                    {view === 'plan' ? (
                      <>
                        <PlanView
                          v={v}
                          res={res}
                          tool={tool}
                          brush={brush}
                          floorSize={tools.floorSize}
                          highlight={highlight}
                          marks={marks}
                          selection={selection}
                          onSelect={setSelection}
                          drawerOpen={drawerOpen}
                          onOpenDrawer={openDrawer}
                          edit={edit}
                          onToast={showToast}
                          motifs={motifs}
                          onHint={setPlanHint}
                          preview={preview}
                        />
                        <div className="minimap">
                          <ErrorBoundary fallback={() => null}>
                            {painted && (
                              <Suspense fallback={null}>
                                <Scene3DPreview v={v} res={res} motifs={motifs} />
                              </Suspense>
                            )}
                          </ErrorBoundary>
                          <IconButton icon={Maximize2} label="Vis 3D" size={14} className="minimap-open" onClick={() => showView('3d')} />
                        </div>
                      </>
                    ) : (
                      <ErrorBoundary fallback={() => <ViewError />}>
                        <Suspense fallback={<div className="stage-empty">Laster 3D …</div>}>
                          <Scene3D
                            v={v}
                            res={res}
                            highlight={highlight}
                            selection={selection}
                            onSelect={setSelection}
                            drawerOpen={drawerOpen}
                            onOpenDrawer={openDrawer}
                            edit={edit}
                            onToast={showToast}
                            motifs={motifs}
                          />
                          <div className="minimap low">
                            <PlanPreview mini v={v} res={res} />
                            <IconButton icon={Maximize2} label="Vis plan" size={14} className="minimap-open" onClick={() => showView('plan')} />
                          </div>
                        </Suspense>
                      </ErrorBoundary>
                    )}
                    <StandChip
                      v={v}
                      res={res}
                      onEdit={onEdit}
                      terms={terms}
                      onTerms={setTerms}
                      view={view}
                      onView={showView}
                      hint={view === '3d' ? HINT_3D : planHint ? { text: planHint, more: planHint } : hint(tool, brush, tools.rollBrush)}
                    />
                    {view === 'plan' && change?.at && <PriceChangePill key={change.id} change={change} />}
                    <ToolDock
                      tools={view === 'plan'}
                      active={active}
                      onTool={tools.activate}
                      stripes={{
                        wall: plateColor(tools.wallRal),
                        podium: plateColor(tools.podiumRal),
                        floor: tools.floorPen?.kind === 'floor' ? idx.byArtnr.get(tools.floorPen.product)?.variant.color : undefined,
                      }}
                      canUndo={state.past.length > 0}
                      canRedo={state.future.length > 0}
                      onUndo={() => dispatch({ type: 'undo' })}
                      onRedo={() => dispatch({ type: 'redo' })}
                      change={change && !(view === 'plan' && change.at) ? change : null}
                    >
                      {quick}
                    </ToolDock>
                  </div>
                  {tool === 'select' && drawerOpen && (
                    <div className={`drawer-frame ${drawer}`}>
                      <DrawerHandle detail={drawer === 'detail'} onChange={(d) => setDrawer(d ? 'detail' : 'compact')} />
                      <Drawers
                        v={v}
                        res={res}
                        view={view}
                        selection={selection}
                        onSelect={setSelection}
                        edit={edit}
                        onToast={showToast}
                        motifs={motifs}
                        onUpload={(f) => void uploadMotif(f, false)}
                      />
                    </div>
                  )}
                </main>
                {layout.calc && (
                  <CalcPanel
                    res={res}
                    name={v.name}
                    others={others}
                    discount={v.discount}
                    // A new undo step when the field is entered; typing only changes the variant (pricing/discount.ts)
                    onDiscountStart={() => dispatch({ type: 'checkpoint' })}
                    onDiscount={(discount) => dispatch({ type: 'edit', fn: (x) => ({ ...x, discount }), history: false })}
                    onHover={setHighlight}
                    pos={pos}
                    chosen={chosen}
                    onMark={setMarks}
                    onQuote={() => setPage('tilbud')}
                  />
                )}
              </div>
            </>
          ) : page === 'tilbud' ? (
            <QuotePage />
          ) : page === 'arbeidsordre' ? (
            <WorkOrderPage />
          ) : page === 'kostgrunnlag' ? (
            <CostBasisPage key={basisFocus?.n ?? 0} focus={basisFocus?.path ?? null} onToast={showToast} />
          ) : (
            <CatalogPage onToast={showToast} onBasis={() => setPage('kostgrunnlag')} />
          )}
          <Toast msg={toast} />
          <NameTip />
        </div>
      </FineContext.Provider>
    </SketchContext.Provider>
  );
}

const LAYOUT: Layout = { panel: true, calc: true };

/** «…» on the quick picks opens the panel on the tool's tab, where all its options are. Fabric opens Profilering, where
 *  the textile walls still are (Bjørn 6.12.2026: the rail stays as it is for now). */
const PANEL_TAB: Record<PenTool, string> = { wall: 'vegg', floor: 'gulv', fabric: 'prof', profile: 'prof', fitting: 'hyll', podium: 'disk', object: 'mob' };
