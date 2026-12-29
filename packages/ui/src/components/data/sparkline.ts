export type SparkShape = { stroke: number; dot: number; pad: number; area: boolean };

export function shapeOf(height: number): SparkShape {
  if (height < 16) return { stroke: 1, dot: 1.5, pad: 2.5, area: false };
  if (height < 24) return { stroke: 1.5, dot: 2, pad: 3, area: true };
  if (height <= 32) return { stroke: 1.75, dot: 2.5, pad: 3.5, area: true };
  return { stroke: 2, dot: 3, pad: 4, area: true };
}
