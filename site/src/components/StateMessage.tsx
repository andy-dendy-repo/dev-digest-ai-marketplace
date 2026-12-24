import type { ReactNode } from 'react';
import { en } from '../i18n/en';

const REPO_URL = 'https://github.com/andy-dendy-repo/dev-digest-ai-marketplace';

interface Props {
  title: string;
  body?: string;
  level?: 'h1' | 'h2';
  role?: 'alert';
  children?: ReactNode;
}

/** One layout for empty, not-found and error states: what happened, then what to do. */
export function StateMessage({ title, body, level: Heading = 'h1', role, children }: Props) {
  return (
    <div className="state" role={role}>
      <Heading>{title}</Heading>
      {body && <p>{body}</p>}
      {children && <div className="state-actions">{children}</div>}
    </div>
  );
}

export function Loading() {
  return (
    <main className="boot">
      <p role="status" className="boot-status">
        {en.state.loading}
      </p>
    </main>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="boot">
      <StateMessage title={en.state.errorTitle} body={en.state.errorBody} role="alert">
        <button type="button" className="button primary" onClick={onRetry}>
          {en.state.retry}
        </button>
        <a className="button" href={REPO_URL}>
          {en.state.openGithub}
        </a>
      </StateMessage>
    </main>
  );
}
