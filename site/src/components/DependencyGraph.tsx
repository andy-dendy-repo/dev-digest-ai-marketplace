import { dependencyGraph, type GraphEdge, type GraphRow } from '../catalog/derive';
import type { PluginEntry } from '../catalog/types';
import { en } from '../i18n/en';
import { Link } from '../router/Link';
import { pluginHref } from '../router/router';

const ROW = 52;
const LANE = 14;
const DOT = 5;

/** An arc in the gutter: the further apart two rows are, the wider it bows. */
function arc(from: number, to: number, x: number): string {
  const start = from * ROW + ROW / 2;
  const end = to * ROW + ROW / 2;
  const direction = Math.sign(end - start);
  const bow = x - DOT - Math.abs(to - from) * LANE;
  return `M${x - DOT} ${start}C${bow} ${start + direction * 8} ${bow} ${end - direction * 8} ${x - DOT - 3} ${end}`;
}

function rowNote(row: GraphRow, edges: GraphEdge[], self: string): string {
  if (row.role === 'self') return en.graph.self;
  if (row.role === 'dependent') return en.graph.dependent(edges.find((edge) => edge.from === row.name)?.range ?? null);
  const note = edges
    .filter((edge) => edge.to === row.name)
    .map((edge) => (edge.from === self ? en.graph.requires(edge.range) : en.graph.requiredBy(edge.from, edge.range)))
    .join(', ');
  return row.known ? note : `${note}. ${en.graph.unknown}`;
}

export function DependencyGraph({ plugins, self }: { plugins: PluginEntry[]; self: PluginEntry }) {
  const { rows, edges } = dependencyGraph(plugins, self);
  if (rows.length === 1) return <p className="muted">{en.plugin.noDependencies}</p>;

  const position = new Map(rows.map((row, index) => [row.name, index]));
  const spans = edges.map((edge) => Math.abs((position.get(edge.from) ?? 0) - (position.get(edge.to) ?? 0)));
  const x = Math.max(...spans) * LANE * 0.75 + DOT * 2 + 4;
  const width = x + DOT + 2;

  return (
    <div className="graph">
      <svg width={width} height={rows.length * ROW} role="img" aria-label={en.graph.label(self.name)}>
        <defs>
          <marker id="graph-arrow" viewBox="0 0 6 6" refX="4" refY="3" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0 0 6 3 0 6z" />
          </marker>
        </defs>
        {edges.map((edge) => (
          <path
            key={`${edge.from}>${edge.to}`}
            className="graph-edge"
            d={arc(position.get(edge.from) ?? 0, position.get(edge.to) ?? 0, x)}
            markerEnd="url(#graph-arrow)"
          />
        ))}
        {rows.map((row, index) => (
          <circle key={row.name} className={`graph-${row.role}`} cx={x} cy={index * ROW + ROW / 2} r={DOT} />
        ))}
      </svg>
      <ul>
        {rows.map((row) => (
          <li key={row.name} style={{ height: ROW }}>
            {row.known && row.role !== 'self' ? (
              <Link href={pluginHref(row.name)}>{row.name}</Link>
            ) : (
              <strong>{row.name}</strong>
            )}
            <span title={rowNote(row, edges, self.name)}>{rowNote(row, edges, self.name)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
