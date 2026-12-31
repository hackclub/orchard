export type FontGateOptions = {
  wait?: number;
  also?: string[];
};

const STYLE = `<style>
.font-wait body { opacity: 0; }
html.font-late {
  --font-sans: 'Allo Fallback', ui-sans-serif, system-ui, sans-serif !important;
  --font-mono: 'JetBrains Mono Fallback', ui-monospace, monospace !important;
  --font-setup: 'Allo Fallback';
}
</style>`;

function gate(wait: number, also: string[]) {
  const root = document.documentElement;
  let done = false;
  const show = () => {
    if (done) return;
    done = true;
    root.classList.remove('font-wait');
  };
  const release = () => {
    const from = location.pathname;
    const { navigation } = window as unknown as { navigation?: EventTarget };
    const moved = () => {
      if (location.pathname === from) return;
      navigation?.removeEventListener('currententrychange', moved);
      root.classList.remove('font-late');
    };
    navigation?.addEventListener('currententrychange', moved);
  };
  const sans = getComputedStyle(root).getPropertyValue('--font-sans').split(',')[0].trim();
  const wanted = [sans || 'Allo', ...also];
  const loaded = Promise.all(
    wanted.flatMap((family) =>
      ['400', '700'].map((weight) => document.fonts.load(`${weight} 1em ${family}`))
    )
  );
  const late = () => {
    if (done) return;
    done = true;
    root.classList.add('font-late');
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('font-wait')));
    loaded.then(release, () => {});
  };
  loaded
    .then(() => {
      document.body.getBoundingClientRect();
      return document.fonts.ready;
    })
    .then(show, late);
  setTimeout(late, wait);
}

export function fontGate({ wait = 1000, also = [] }: FontGateOptions = {}) {
  return {
    head: `${STYLE}<script>document.documentElement.classList.add('font-wait')</script>`,
    body: `<script>(${gate})(${JSON.stringify(wait)}, ${JSON.stringify(also)})</script>`
  };
}
