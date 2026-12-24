// Runs before first paint so a saved light theme does not flash dark. Key is shared with src/lib/theme.ts.
try {
  if (localStorage.getItem('marketplace-theme') === 'light') document.documentElement.dataset.theme = 'light';
} catch {
  // Storage can be blocked; dark stays the default.
}
