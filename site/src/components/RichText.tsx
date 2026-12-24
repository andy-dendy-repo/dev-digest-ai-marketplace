/** Renders `backticked` parts of a string as code. */
export function RichText({ children }: { children: string }) {
  return children.split('`').map((part, index) => (index % 2 === 1 ? <code key={index}>{part}</code> : part));
}
