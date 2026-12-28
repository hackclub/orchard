import type { Size } from '../../contracts';

export type MeterTone = 'neutral' | 'accent' | 'success' | 'warning' | 'error';

export interface MeterProps {
  value?: number | null;
  shape?: 'bar' | 'ring';
  size?: Size;
  tone?: MeterTone;
  color?: string;
  working?: boolean;
  settle?: boolean;
  diameter?: number;
  thickness?: number;
  missing?: boolean;
}
