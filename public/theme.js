// Theme before the first paint (same rule as src/ui/theme.ts), so a dark page does not flash light. A file of its own,
// not inline in index.html, so the Content Security Policy can allow only the app's own scripts.
try {
  var t = localStorage.getItem('expo-quote-studio.theme')
  if (t !== 'light' && t !== 'dark') t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  document.documentElement.dataset.theme = t
} catch {
  // storage blocked: the app sets the theme when it starts
}
