export type SparkShape = { stroke: number; dot: number; pad: number; area: boolean };

export function shapeOf(height: number, plain = false): SparkShape {
  if (plain) return { stroke: 1.75, dot: 2.5, pad: height * 0.075, area: true };
  if (height < 16) return { stroke: 1.75, dot: 1.5, pad: 2.5, area: false };
  if (height < 24) return { stroke: 1.75, dot: 2, pad: 3, area: true };
  if (height <= 32) return { stroke: 1.75, dot: 2.5, pad: 3.5, area: true };
  return { stroke: 1.75, dot: 2.5, pad: 4, area: true };
}

export function knobOf(height: number) {
  if (height < 16) return { size: 3, ring: 0.5 };
  if (height < 24) return { size: 4, ring: 1 };
  return { size: 5, ring: 1.5 };
}

export const padOf = (height: number, room: number) => Math.min(25, (room / height) * 100);
