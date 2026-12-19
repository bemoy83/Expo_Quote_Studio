// What is shown when drawing the app throws, instead of a white page: the error, the stored sketch to download, a
// reload, and a new sketch with the stored one put aside (when the stored sketch is what throws, a reload only throws
// again). A boundary of its own around the 3D view, which is loaded late: after a new deploy the old chunk can be gone.
import { Component, useState, type ErrorInfo, type ReactNode } from 'react';
import { newSketch } from '../persistence/file';
import { KEYS, startOver, storedText } from '../persistence/storage';
import { download } from './download';

interface Props {
  /** What stands in place of the children once one has thrown. */
  fallback: (error: Error) => ReactNode;
  children: ReactNode;
}

export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    return this.state.error ? this.props.fallback(this.state.error) : this.props.children;
  }
}

const reload = () => window.location.reload();

/** The whole app could not be drawn. The sketch kept in this browser is offered as a file before anything else. */
export function AppError({ error }: { error: Error }) {
  const text = storedText(KEYS.sketch);
  const [stuck, setStuck] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  // The stored sketch goes to the reserve, where the banner offers it, before a new one takes its place
  const fresh = () => (startOver(newSketch(), downloaded) ? reload() : setStuck(true));
  return (
    <div className="app-error" role="alert">
      <h1>Noe gikk galt</h1>
      <p>Appen kunne ikke vises. Skissen som er lagret i nettleseren, er ikke rørt.</p>
      <p className="app-error-detail">{error.message}</p>
      <div className="app-error-actions">
        {text && (
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              download(text, 'application/json', 'skisse.standskisse.json');
              setDownloaded(true);
            }}
          >
            Last ned skissen
          </button>
        )}
        <button type="button" className="btn" onClick={reload}>
          Last inn på nytt
        </button>
        {text && (
          <button type="button" className="btn" onClick={fresh}>
            Start med tom skisse
          </button>
        )}
      </div>
      {stuck && <p>En eldre skisse som ikke kunne leses, ligger allerede til side. Last ned skissen først, så kan du starte med en tom.</p>}
    </div>
  );
}

/** The 3D view could not be loaded or drawn: the plan and the rest of the app go on. */
export function ViewError() {
  return (
    <div className="stage-empty" role="alert">
      3D kunne ikke lastes. Last inn siden på nytt.{' '}
      <button type="button" className="btn" onClick={reload}>
        Last inn på nytt
      </button>
    </div>
  );
}
