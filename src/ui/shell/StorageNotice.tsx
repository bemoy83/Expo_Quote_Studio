// The banner over the page when something stored in this browser was not read or not kept (persistence/storage.ts):
// text that could not be opened is kept aside and offered for download until it is downloaded or thrown away, and a
// sketch the browser would not store is offered as a file. It stays until it is acted on: a toast goes after 3.5 s.
import { useState } from 'react';
import { discardUnread, KEYS, unreadStored, type Unread } from '../../persistence/storage';
import { Button } from '../controls';
import { download } from '../download';
import { feilTekst } from '../feilTekster';

/** What each kept key holds, as the banner names it, and the file it downloads as. */
const WHAT: Record<string, { name: string; it: string; file: string }> = {
  [KEYS.sketch]: { name: 'Skissen', it: 'Den', file: 'skisse-som-ikke-kunne-apnes.json' },
  [KEYS.catalog]: { name: 'Produktendringene', it: 'De', file: 'produktendringer-som-ikke-kunne-apnes.json' },
  [KEYS.inFrame]: { name: 'Rammemålene', it: 'De', file: 'rammemal-som-ikke-kunne-apnes.json' },
  [KEYS.costBasis]: { name: 'Kostgrunnlaget', it: 'Det', file: 'kostgrunnlag-som-ikke-kunne-apnes.json' },
  [KEYS.costHistory]: { name: 'Kostgrunnlagets historikk', it: 'Den', file: 'kostgrunnlag-historikk-som-ikke-kunne-apnes.json' },
};
const whatOf = (key: string) => WHAT[key] ?? { name: 'Data', it: 'De', file: 'data-som-ikke-kunne-apnes.txt' };

interface Props {
  /** The sketch was not stored in this browser at the last save. */
  unsaved: boolean;
  /** Download the sketch as a file (Lagre fil). */
  onSaveFile: () => void;
}

export function StorageNotice({ unsaved, onSaveFile }: Props) {
  const [list, setList] = useState<Unread[]>(() => unreadStored());
  if (!list.length && !unsaved) return null;
  return (
    <div className="storage-notice" role="alert">
      {list.map((u) => (
        <UnreadRow key={u.key} u={u} onGone={() => setList((l) => l.filter((x) => x.key !== u.key))} />
      ))}
      {unsaved && (
        <div className="storage-notice-row">
          <span>Skissen ble ikke lagret i nettleseren. Last ned filen.</span>
          <Button variant="primary" onClick={onSaveFile}>
            Last ned
          </Button>
        </div>
      )}
    </div>
  );
}

function UnreadRow({ u, onGone }: { u: Unread; onGone: () => void }) {
  const [asking, setAsking] = useState(false);
  const what = whatOf(u.key);
  const discard = () => {
    discardUnread(u.key);
    onGone();
  };
  return (
    <div className="storage-notice-row">
      <span>
        {what.name} som var lagret i nettleseren kunne ikke åpnes ({feilTekst(u.error).replace(/\.$/, '')}).{' '}
        {asking ? 'Forkaste for godt?' : `${what.it} er tatt vare på.`}
      </span>
      {asking ? (
        <>
          <Button onClick={() => setAsking(false)}>Avbryt</Button>
          <Button variant="primary" onClick={discard}>
            Ja, forkast
          </Button>
        </>
      ) : (
        <>
          <Button variant="primary" onClick={() => download(u.text, 'application/json', what.file)}>
            Last ned
          </Button>
          <Button onClick={() => setAsking(true)}>Forkast</Button>
        </>
      )}
    </div>
  );
}
