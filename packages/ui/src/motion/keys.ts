const MOVES = /^(Arrow(Up|Down|Left|Right)|Home|End|Page(Up|Down))$/;

let watching = false;

export function watchKeys() {
  if (watching) return;
  watching = true;
  const { dataset } = document.documentElement;
  const pointed = () => {
    if ('keys' in dataset) delete dataset.keys;
  };
  addEventListener(
    'keydown',
    ({ key }) => {
      if (MOVES.test(key)) dataset.keys = '';
    },
    { capture: true, passive: true }
  );
  addEventListener('pointermove', pointed, { capture: true, passive: true });
  addEventListener('pointerdown', pointed, { capture: true, passive: true });
}
