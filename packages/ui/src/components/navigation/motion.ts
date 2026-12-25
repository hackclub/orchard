export function motionLevel(): 'full' | 'reduced' | 'off' {
  const root = document.documentElement.classList;
  if (root.contains('motion-off')) return 'off';
  if (
    root.contains('motion-reduce') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return 'reduced';
  return 'full';
}
