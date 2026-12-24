import { useEffect, useRef, useState } from 'react';
import { en } from '../i18n/en';
import { CheckIcon, CloseIcon, CopyIcon } from './icons';

const CONFIRM_MS = 2000;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and insecure origins have no async clipboard.
    const field = document.createElement('textarea');
    field.value = text;
    field.className = 'visually-hidden';
    document.body.append(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    return copied;
  }
}

type CopyState = 'idle' | 'done' | 'failed';

const stateIcon = { idle: CopyIcon, done: CheckIcon, failed: CloseIcon };

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef<number>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    const copied = await copyText(text);
    clearTimeout(timer.current);
    setState(copied ? 'done' : 'failed');
    timer.current = window.setTimeout(() => setState('idle'), CONFIRM_MS);
  };
  const StateIcon = stateIcon[state];
  const message = state === 'idle' ? '' : en.copy[state];

  return (
    <button type="button" className={`copy copy-${state}`} onClick={copy} aria-label={en.copy.label(text)}>
      <StateIcon />
      <span className="copy-text" aria-hidden="true">
        {message || en.copy.action}
      </span>
      <span className="visually-hidden" role="status">
        {message}
      </span>
    </button>
  );
}

/** A command with its copy button. Long commands wrap, so nothing is hidden on small screens. */
export function Command({ text }: { text: string }) {
  return (
    <div className="command">
      <code>{text}</code>
      <CopyButton text={text} />
    </div>
  );
}
