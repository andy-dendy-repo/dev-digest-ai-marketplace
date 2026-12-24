import { useState } from 'react';
import { en } from '../i18n/en';
import type { FacetOption } from '../search/search';

const COLLAPSED = 8;

interface Props<T extends string> {
  title: string;
  options: FacetOption<T>[];
  selected: readonly T[];
  label?: (value: T) => string;
  onChange: (selected: T[]) => void;
}

export function FacetGroup<T extends string>({ title, options, selected, label = String, onChange }: Props<T>) {
  const [expanded, setExpanded] = useState(false);
  if (options.length === 0) return null;
  // Selected options stay visible even when they fall below the fold.
  const visible = expanded ? options : options.filter((option, index) => index < COLLAPSED || selected.includes(option.value));
  const toggle = (value: T) =>
    onChange(selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value]);
  return (
    <fieldset className="facet">
      <legend>{title}</legend>
      {visible.map(({ value, count }) => (
        <label key={value}>
          <input type="checkbox" checked={selected.includes(value)} onChange={() => toggle(value)} />
          <span className="facet-label">{label(value)}</span>
          <span className="facet-count">{count}</span>
        </label>
      ))}
      {options.length > COLLAPSED && (
        <button type="button" className="link-button" onClick={() => setExpanded(!expanded)}>
          {expanded ? en.search.showFewer : en.search.showAll(options.length)}
        </button>
      )}
    </fieldset>
  );
}
