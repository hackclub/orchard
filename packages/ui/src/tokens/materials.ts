import { contrastRatio, hexToOklch, mixHex, oklch } from './color';
import { PRESS_WASH } from './scales';
import type { Scheme } from './spec';

export type Material = 'thin' | 'regular' | 'thick' | 'chrome';

export const MATERIAL_STRENGTH: Record<Scheme, Record<Material, number>> = {
  light: { thin: 60, regular: 78, thick: 92, chrome: 78 },
  dark: { thin: 76, regular: 88, thick: 92, chrome: 84 }
};

const STEP = 2;
const TEXT = 4.5;
const MARK = 3;
const DEPLOY: Record<Scheme, string> = {
  light: oklch(0.5, 0.19, 293),
  dark: oklch(0.78, 0.13, 293)
};

function halfWay(a: string, b: string): string {
  const [p, q] = [a, b].map((hex) => {
    const { l, c, h } = hexToOklch(hex);
    const rad = (h * Math.PI) / 180;
    return { l, a: c * Math.cos(rad), b: c * Math.sin(rad) };
  });
  const [x, y] = [(p.a + q.a) / 2, (p.b + q.b) / 2];
  return oklch((p.l + q.l) / 2, Math.hypot(x, y), (Math.atan2(y, x) * 180) / Math.PI);
}

export function materialVars(
  scales: Record<string, string>,
  scheme: Scheme
): Record<string, string> {
  const ground = (material: Material) =>
    scales[
      scheme === 'dark' && (material === 'thick' || material === 'chrome')
        ? '--neutral-surface'
        : '--neutral-raised'
    ];
  const ink = scales['--neutral-10'];
  const soft = [
    scales['--neutral-9'],
    scales['--neutral-8'],
    ...['accent', 'green', 'amber', 'red', 'blue'].map((hue) => scales[`--${hue}-9`]),
    DEPLOY[scheme]
  ];
  const mixed = [ink, ...soft.map((tone) => halfWay(tone, ink))];

  const holds = (tint: string, tones: string[], strength: number, need: number, wash = 0) =>
    ['#000000', '#ffffff'].every((backdrop) => {
      const under = mixHex(ink, mixHex(tint, backdrop, strength / 100), wash);
      return tones.every((tone) => contrastRatio(tone, under) >= need);
    });
  const passes = (material: Material, strength: number) => {
    const tint = ground(material);
    if (material === 'thin') return holds(tint, [ink], strength, TEXT, PRESS_WASH);
    const resting = material === 'thick' ? [ink, ...soft] : mixed;
    return (
      holds(tint, resting, strength, TEXT) &&
      holds(tint, mixed, strength, TEXT, PRESS_WASH) &&
      holds(tint, soft, strength, MARK)
    );
  };

  return Object.fromEntries(
    Object.entries(MATERIAL_STRENGTH[scheme]).map(([material, lowest]) => {
      let strength = lowest;
      while (strength < 100 && !passes(material as Material, strength)) strength += STEP;
      return [`--material-${material}-strength`, `${strength}%`];
    })
  );
}
