import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useCatalog } from '../catalog/CatalogContext';
import { pluginsOf } from '../catalog/derive';
import { en } from '../i18n/en';
import { toggleTheme, useTheme } from '../lib/theme';
import { entryHref, formatRoute, navigate, searchHref } from '../router/router';
import type { Hit } from '../search/search';
import { Highlight } from './Highlight';
import { KindIcon, MoonIcon, PageIcon, SearchIcon, SunIcon } from './icons';

const MAX_HITS = 8;
/** From this length on, a word typed from a page or action name most likely means that page or action. */
const MIN_LABEL_QUERY = 3;

interface Item {
  id: string;
  icon: ReactNode;
  label: ReactNode;
  note: string;
  run: () => void;
}

/**
 * Quick search. A native modal dialog supplies the focus trap, Escape, and the return of focus to
 * the element that opened it; the input keeps focus while arrow keys move the active option.
 */
export function Palette({ onClose }: { onClose: () => void }) {
  const { index, engine } = useCatalog();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const theme = useTheme();
  const dialog = useRef<HTMLDialogElement>(null);
  const listId = useId();

  // A layout effect, because the dialog must close before React removes it to give focus back.
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const items = useMemo<Item[]>(() => {
    const text = query.trim();
    const page = (id: string, label: string, href: string): Item => ({
      id,
      icon: <PageIcon />,
      label,
      note: en.palette.page,
      run: () => navigate(href),
    });
    const hits: Hit[] = text
      ? engine(text).slice(0, MAX_HITS)
      : pluginsOf(index).map((entry) => ({ entry, terms: new Set<string>() }));
    const pages = [
      page('home', en.nav.home, '#/'),
      page('catalog', en.nav.catalog, searchHref()),
      page('whats-new', en.nav.whatsNew, formatRoute({ name: 'whatsNew' })),
      page('getting-started', en.nav.gettingStarted, formatRoute({ name: 'gettingStarted' })),
    ];
    const themeItem: Item = {
      id: 'theme',
      icon: theme === 'dark' ? <SunIcon /> : <MoonIcon />,
      label: theme === 'dark' ? en.nav.toLight : en.nav.toDark,
      note: en.palette.action,
      run: toggleTheme,
    };
    const matchesLabel = (item: Item) => ` ${item.label}`.toLowerCase().includes(` ${text.toLowerCase()}`);
    const fixed = [...pages, themeItem].filter(matchesLabel);
    const fixedFirst = text.length >= MIN_LABEL_QUERY;
    return [
      ...(fixedFirst ? fixed : []),
      ...hits.map(({ entry, terms }): Item => ({
        id: entry.id,
        icon: <KindIcon kind={entry.kind} />,
        label: <Highlight text={entry.displayName} terms={terms} />,
        note: entry.kind === 'plugin' ? en.kind.one.plugin : `${en.kind.one[entry.kind]} ${en.search.inPlugin} ${entry.plugin}`,
        run: () => navigate(entryHref(entry)),
      })),
      ...(fixedFirst ? [] : fixed),
      ...(text && hits.length > 0
        ? [{ ...page('search', en.palette.searchAll(text), searchHref({ q: text })), icon: <SearchIcon /> }]
        : []),
    ];
  }, [engine, index, query, theme]);

  const optionId = (position: number) => `${listId}-${position}`;
  const select = (item: Item | undefined) => {
    if (!item) return;
    onClose();
    item.run();
  };

  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, listId]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return;
    const last = items.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: active >= last ? 0 : active + 1,
      ArrowUp: active <= 0 ? last : active - 1,
    };
    const next = moves[event.key];
    if (next !== undefined) {
      event.preventDefault();
      setActive(Math.max(0, next));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      select(items[active]);
    }
  };

  return (
    <dialog
      ref={dialog}
      className="palette"
      aria-label={en.palette.title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose();
      }}
    >
      <div className="palette-box">
        <div className="palette-input">
          <SearchIcon />
          <input
            autoFocus
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls={listId}
            aria-activedescendant={items.length > 0 ? optionId(active) : undefined}
            aria-label={en.palette.placeholder}
            placeholder={en.palette.placeholder}
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
          />
        </div>
        <ul id={listId} role="listbox" aria-label={en.palette.results}>
          {items.map((item, position) => (
            <li
              key={item.id}
              id={optionId(position)}
              role="option"
              aria-selected={position === active}
              onPointerMove={() => setActive(position)}
              onClick={() => select(item)}
            >
              {item.icon}
              <span className="palette-label">{item.label}</span>
              <span className="palette-note">{item.note}</span>
            </li>
          ))}
        </ul>
        {items.length === 0 && (
          <p className="palette-empty" role="status">
            {en.palette.noResults}
          </p>
        )}
        <div className="palette-keys" aria-hidden="true">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> {en.palette.move}
          </span>
          <span>
            <kbd>↵</kbd> {en.palette.open}
          </span>
          <span>
            <kbd>Esc</kbd> {en.palette.close}
          </span>
        </div>
      </div>
    </dialog>
  );
}
