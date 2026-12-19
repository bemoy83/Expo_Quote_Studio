// Kostgrunnlag: every number the cost engine runs on, by tab, with where it came from (status, kilde, dato) and whether
// it is the owner's or the app's example. A path from «Slik er det regnet» opens the page on the rows it names.
// Rules (byggeregler) and the formulas are shown beside them so the whole calculation can be read in one place.
// docs/kostmodell.md.
import { ClipboardPaste, Download, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { basisLabel, serializeBasis } from '../../../cost/basis';
import { basisFields, fieldsAt, FIELD_OWNERS, FIELD_TABS, placeholders, withValues, type Field, type FieldOwner, type FieldTab } from '../../../cost/fields';
import { readSheet, toSheet } from '../../../cost/sheet';
import { download } from '../../download';
import { entryFor, nextVersion } from '../../../cost/history';
import { Button, Segmented } from '../../controls';
import { revertBasis, saveBasisVersion, useGrunnlag } from '../../grunnlag';
import { PageBand } from '../../shell/PageBand';
import type { ToastMsg } from '../../useToast';
import { CostBasisCard } from './CostBasisCard';
import { FieldSheet, PasteSheet, PendingBar } from './Edit';
import { Formulas, PerUse, Rules } from './Explain';
import { History } from './History';
import { References } from './References';
import { changesOf, today, valueText, type Pending } from './text';

type Tab = FieldTab | 'regler' | 'formler' | 'referanser' | 'historikk';
const isFieldTab = (t: Tab): t is FieldTab => FIELD_TABS.some((x) => x.id === t);

/** Where the numbers are, then the tabs that explain or follow them. */
const TABS: { value: Tab; label: string }[] = [
  ...FIELD_TABS.map((t) => ({ value: t.id as Tab, label: t.name })),
  { value: 'regler', label: 'Regler' },
  { value: 'formler', label: 'Formler' },
  { value: 'referanser', label: 'Referanser' },
  { value: 'historikk', label: 'Historikk' },
];

const INTRO: Record<Tab, string> = {
  innkjop: 'Innpriser fra prislistene motoren slår opp i, med valuta, frakt og materialindeksen som flytter dem til kostgrunnlagets år (regel 1).',
  avskrivning: 'Hva eid utstyr koster per bruk: levetid og bruk i året per artikkelgruppe, rente på bundet kapital og tap per jobb (regel 1).',
  arbeid: 'Montørens timekost, som er lik for gulv, Foga, tekstil og møbler, og personminutter per prisartikkel og steg (regel 4).',
  ordrekost: 'Kost som kommer én gang per tilbud. Den ligger i kosten, aldri i linjeprisene (regel 5).',
  paslag: 'Indirekte kost og DG-mål per gruppe. Gjelder bare det motoren priser; katalogvarer med fast pris (OMS) brukes som de er.',
  katalog: 'Katalogvarer uten oppskrift: kost som andel av salgsprisen og minutter per enhet, per gruppe, til OMS gir dem per produkt.',
  oppskrifter: 'Hvor mye av hver del en prisartikkel bruker, i leverandørens enhet. En del uten pris gir artikkelen ingen kost.',
  regler:
    'Byggereglene kostgrunnlaget bygger på (docs/byggeregler.md). De styrer mengdene, ikke prisene. Tekstilrammen kan endres her og gjelder både kalkylen og trykkfilmålene på tilbudet.',
  formler: 'Slik blir tallene til kost og pris. Regel 2 og 6 er med i kostgrunnlaget, men kalkylen bruker dem ikke ennå.',
  referanser:
    'De tre standene kalibreringen bygger på og frittstående tekstilvegger på 3 til 6 m, regnet med kostgrunnlaget i bruk. Med endringer som ikke er lagret, vises de før og etter, så du ser hva et tall gjør før du lagrer det.',
  historikk: 'Versjonene som er lagret her, med gammel og ny verdi for hvert tall. Historikken ligger bare i denne nettleseren, som kostgrunnlaget.',
};

/** `focus` is a path from «Slik er det regnet»: the page opens on its tab with its rows lit. App gives each new path a
 *  new key, so the page starts again on it. */
export function CostBasisPage({ focus, onToast }: { focus: string | null; onToast: (t: ToastMsg | string) => void }) {
  const { costBasis, costHistory, rules } = useGrunnlag();
  const fields = basisFields(costBasis, rules);
  const [start] = useState(() => (focus ? fieldsAt(fields, focus) : []));
  const [tab, setTab] = useState<Tab>(start[0]?.tab ?? 'innkjop');
  const [onlyPlaceholder, setOnlyPlaceholder] = useState(false);
  const [owner, setOwner] = useState<FieldOwner | 'Alle'>('Alle');
  const sheetFile = useRef<HTMLInputElement>(null);
  const [lit, setLit] = useState<Set<string>>(() => new Set(start.map((f) => f.path)));
  const [pending, setPending] = useState<Map<string, Pending>>(new Map());
  const [sheet, setSheet] = useState<{ kind: 'field'; path: string } | { kind: 'paste' } | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroll.current?.querySelector('.kg-row.lit')?.scrollIntoView({ block: 'center' });
  }, []);

  const left = placeholders(fields);
  const unused = fields.filter((f) => f.unused).length;
  const mine = (f: Field) => owner === 'Alle' || f.owner === owner;
  const shown = fields.filter((f) => f.tab === tab && mine(f) && (!onlyPlaceholder || f.status === 'plassholder'));
  const groups = [...new Set(shown.map((f) => f.group))];
  const count = (t: Tab) => fields.filter((f) => f.tab === t && mine(f) && f.status === 'plassholder').length;
  const leftText = left.total
    ? `${left.total} plassholdere (${FIELD_OWNERS.filter((o) => left.byOwner[o])
        .map((o) => `${o} ${left.byOwner[o]}`)
        .join(' · ')})`
    : 'ingen plassholdere';

  // A filled-in sheet: its rows become changes waiting to be saved, as if typed in one by one
  const readFilled = async (file: File) => {
    const r = readSheet(await file.text(), fields, today());
    if (r.bad.length && !r.changes.length && !r.rows) return onToast(r.bad[0]);
    put(r.changes.map((c) => ({ path: c.field.path, p: { value: c.value, note: c.note } })));
    setLit(new Set(r.changes.map((c) => c.field.path)));
    const skipped = [
      r.unknown.length ? `${r.unknown.length} ukjente stier` : '',
      r.bad.length ? `${r.bad.length} rader som ikke kunne leses (${r.bad.slice(0, 2).join('; ')})` : '',
    ].filter(Boolean);
    onToast(
      `${r.changes.length} ${r.changes.length === 1 ? 'endring' : 'endringer'} fra regnearket${skipped.length ? ` · hoppet over ${skipped.join(', ')}` : ''}. Lagre som ny versjon for å ta dem i bruk.`,
    );
  };
  const editing = sheet?.kind === 'field' ? fields.find((f) => f.path === sheet.path) : undefined;
  const suppliers = [...new Set(fields.flatMap((f) => (f.list ? [f.list.supplier] : [])))];

  const put = (changes: { path: string; p: Pending }[]) =>
    setPending((m) => {
      const n = new Map(m);
      for (const c of changes) {
        const f = fields.find((x) => x.path === c.path);
        if (f && c.p.value === f.value && !c.p.note) n.delete(c.path);
        else n.set(c.path, c.p);
      }
      return n;
    });
  const drop = (path: string) =>
    setPending((m) => {
      const n = new Map(m);
      n.delete(path);
      return n;
    });

  const save = (version: string, comment: string) => {
    const changes = changesOf(pending, fields);
    const b = costBasis;
    const r = withValues(b, changes, { version, date: today(), ...(b.version === 'eksempel' ? { source: 'Kostgrunnlag-siden' } : {}) });
    if (!r.ok) return onToast(r.error);
    const before = b.version === 'eksempel' ? null : serializeBasis(b);
    const kept = saveBasisVersion(r.basis, entryFor(b, before, version, comment, changes, new Date().toISOString()));
    setPending(new Map());
    setSheet(null);
    onToast({
      text: `Lagret som ${basisLabel(r.basis)} · ${changes.length} ${changes.length === 1 ? 'endring' : 'endringer'}${kept ? '' : ' · nettleseren lagret det ikke'}`,
      action: 'Angre',
      onAction: () => revertBasis(new Date().toISOString()),
    });
  };

  return (
    <>
      <PageBand title="Kostgrunnlag" meta={`${fields.length} tall · ${leftText}${unused ? ` · ${unused} ikke i bruk` : ''}`}>
        <Button
          onBand
          icon={Download}
          title="Alle tallene som regneark, med eier, status, kilde og anbefaling"
          onClick={() => download(toSheet(fields), 'text/csv;charset=utf-8', `kostgrunnlag-${costBasis.version.replace(/\s+/g, '-')}-skjema.csv`)}
        >
          Skjema for økonomi
        </Button>
        <Button onBand icon={Upload} title="Les inn et utfylt skjema som endringer" onClick={() => sheetFile.current?.click()}>
          Les inn skjema
        </Button>
        <Button onBand icon={ClipboardPaste} onClick={() => setSheet({ kind: 'paste' })}>
          Lim inn prisliste
        </Button>
        <input
          ref={sheetFile}
          type="file"
          accept=".csv,text/csv,text/plain"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void readFilled(f);
          }}
        />
      </PageBand>
      <div className="page-scroll" ref={scroll}>
        <div className="page-narrow">
          <CostBasisCard onToast={onToast} />
          <div className="kg-tabs">
            <Segmented
              label="Del av kostgrunnlaget"
              options={TABS.map((t) => ({ value: t.value, label: t.label, title: count(t.value) ? `${count(t.value)} plassholdere` : undefined }))}
              value={tab}
              onChange={(t) => {
                setTab(t);
                setLit(new Set());
              }}
            />
          </div>
          <div className="cat-tools">
            <p className="page-intro">{INTRO[tab]}</p>
            {isFieldTab(tab) && (
              <>
                <Segmented label="Eier" options={(['Alle', ...FIELD_OWNERS] as const).map((o) => ({ value: o, label: o }))} value={owner} onChange={setOwner} />
                <button type="button" className="chip-toggle" aria-pressed={onlyPlaceholder} onClick={() => setOnlyPlaceholder(!onlyPlaceholder)}>
                  <i className="ph-dot" />
                  Bare plassholdere <span className="num">{count(tab)}</span>
                </button>
              </>
            )}
          </div>
          {tab === 'referanser' ? (
            <References changes={changesOf(pending, fields)} />
          ) : tab === 'historikk' ? (
            <History entries={costHistory} onToast={onToast} />
          ) : tab === 'regler' ? (
            <Rules onToast={onToast} />
          ) : tab === 'formler' ? (
            <Formulas fields={fields} onRule={(r) => setTab(r)} />
          ) : (
            <>
              {tab === 'avskrivning' && <PerUse />}
              <div className="kg-grid tbl-head">
                <span>Tall</span>
                <span className="r">Verdi</span>
                <span>Status</span>
                <span>Kilde</span>
              </div>
              {groups.map((g) => (
                <section key={g} className="tbl-sec">
                  <div className="tbl-sec-head">{g}</div>
                  {shown
                    .filter((f) => f.group === g)
                    .map((f) => (
                      <FieldRow
                        key={f.path}
                        f={f}
                        lit={lit.has(f.path) || editing === f}
                        pending={pending.get(f.path)}
                        onOpen={() => setSheet({ kind: 'field', path: f.path })}
                      />
                    ))}
                </section>
              ))}
              {!shown.length && <div className="tbl-empty">{onlyPlaceholder ? 'Ingen plassholdere her: alle tallene er satt.' : 'Ingen tall her.'}</div>}
            </>
          )}
          {pending.size > 0 && (
            <PendingBar
              count={pending.size}
              version={nextVersion(
                costBasis.version,
                today(),
                costHistory.map((e) => e.version),
              )}
              current={costBasis.version}
              onSave={save}
              onEffect={tab === 'referanser' ? undefined : () => setTab('referanser')}
              onDiscard={() => {
                setPending(new Map());
                setSheet(null);
              }}
            />
          )}
        </div>
      </div>
      {editing && (
        <FieldSheet
          key={editing.path}
          f={editing}
          pending={pending.get(editing.path)}
          onApply={(p) => {
            put([{ path: editing.path, p }]);
            setSheet(null);
          }}
          onUndo={() => {
            drop(editing.path);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === 'paste' && (
        <PasteSheet
          fields={fields}
          suppliers={suppliers}
          onApply={(c) => {
            put(c.map((x) => ({ path: x.field.path, p: { value: x.value, note: { status: 'fastsatt', kilde: 'Innlimt prisliste', dato: today() } } })));
            setSheet(null);
            setTab('innkjop');
            setLit(new Set(c.map((x) => x.field.path)));
          }}
          onClose={() => setSheet(null)}
        />
      )}
    </>
  );
}

function StatusChip({ f }: { f: Pick<Field, 'own' | 'status'> }) {
  return (
    <span className={`kg-status s-${f.status}`}>
      {!f.own && <i className="ph-dot" />}
      {f.status}
    </span>
  );
}

function FieldRow({ f, lit, pending, onOpen }: { f: Field; lit: boolean; pending?: Pending; onOpen: () => void }) {
  return (
    <div
      className={`kg-grid kg-row tbl-row tap${lit ? ' lit' : ''}${pending ? ' changed' : ''}`}
      role="button"
      tabIndex={0}
      title={f.path}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        onOpen();
      }}
    >
      <span className="n">
        {f.label}
        {f.unused && <span className="kg-unused">ikke i bruk</span>}
      </span>
      <span className="r num">
        {pending ? (
          <>
            <s className="faint">{valueText(f)}</s> {valueText({ value: pending.value, unit: f.unit })}
          </>
        ) : (
          valueText(f)
        )}
      </span>
      <StatusChip f={pending?.note?.status ? { own: true, status: pending.note.status } : f} />
      <span className="kg-src">
        {pending ? (
          `${pending.note?.kilde ?? 'Ny verdi'} · ikke lagret`
        ) : (
          <>
            <span className="kg-owner">{f.owner}</span> · <Source text={f.source} /> · {f.by ? `${f.by} · ` : ''}
            {f.date}
            {f.status === 'plassholder' && f.recommendation && (f.recommendation.value !== undefined || f.recommendation.url) && (
              <span className="kg-rec-line">
                {' '}
                · Anbefalt{f.recommendation.value !== undefined ? ` ${valueText({ value: f.recommendation.value, unit: f.unit })}` : ''}
                {f.recommendation.url ? ': ' : ''}
                {f.recommendation.url && <Source text={f.recommendation.url} label="kilde" />}
              </span>
            )}
          </>
        )}
      </span>
    </div>
  );
}

/** A source as text, or a link when it is one; a click on it does not open the number. */
function Source({ text, label }: { text: string; label?: string }) {
  if (!/^https?:\/\//.test(text)) return <>{text}</>;
  return (
    <a href={text} target="_blank" rel="noreferrer" className="kg-link" onClick={(e) => e.stopPropagation()}>
      {label ?? new URL(text).hostname.replace(/^www\./, '')}
    </a>
  );
}
