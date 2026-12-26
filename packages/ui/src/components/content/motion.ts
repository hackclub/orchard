const REDUCED = '(prefers-reduced-motion: reduce)';

export function movementAllowed(): boolean {
  if (typeof document === 'undefined') return false;
  const { classList } = document.documentElement;
  if (classList.contains('motion-reduce') || classList.contains('motion-off')) return false;
  if (classList.contains('motion-full')) return true;
  return !window.matchMedia(REDUCED).matches;
}
