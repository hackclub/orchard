import { morph, type MorphOptions } from '../../motion/index';
import { typing } from './typing';

export function swap(key: () => unknown, options: MorphOptions = {}) {
  return morph(key, { ...options, quiet: typing });
}
