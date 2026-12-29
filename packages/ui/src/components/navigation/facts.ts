import type { CellFact, TableStep } from '../../contracts';

const STEPS: TableStep[] = ['sm', 'md', 'lg'];

export const widest = (steps: (TableStep | null | undefined)[]) =>
  STEPS.findLast((step) => steps.includes(step));

export function factList(facts: CellFact[], until: TableStep) {
  const kept = facts
    .map((fact) => (typeof fact === 'string' ? { text: fact } : fact || {}))
    .filter((fact) => ('date' in fact ? fact.date != null : !!fact.text))
    .map(({ text, date, until: own = until }) => ({ text, date, until: own }));
  return kept.map((fact, i) => ({
    ...fact,
    dot: widest(kept.slice(i + 1).map((later) => later.until))
  }));
}
