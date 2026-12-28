const QUIET = 500;
const FIELD =
  'textarea, input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"], [type="color"], [type="button"], [type="submit"])';

type Listener = (quiet: boolean) => void;

const listeners = new Set<Listener>();
let timer: ReturnType<typeof setTimeout> | undefined;

function typed(event: Event) {
  const { target } = event;
  if (!(target instanceof HTMLElement)) return;
  if (!target.matches(FIELD) && !target.isContentEditable) return;
  const already = timer !== undefined;
  clearTimeout(timer);
  timer = setTimeout(() => {
    timer = undefined;
    for (const listener of listeners) listener(false);
  }, QUIET);
  if (!already) for (const listener of listeners) listener(true);
}

if (typeof window !== 'undefined') window.addEventListener('input', typed, true);

export function typing(): boolean {
  return timer !== undefined;
}

export function onTyping(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
