import type { ParamDef } from './types';

export function matchesPattern(pattern: string, value: string): boolean | null {
  try {
    return new RegExp(pattern).test(value);
  } catch {
    return null;
  }
}

export function paramProblem(param: ParamDef, value: unknown): string | null {
  const pattern = param.type === 'string' ? param.validation?.pattern : undefined;
  if (pattern && matchesPattern(pattern, '') === null)
    return "The template's rule for this value is broken";
  const empty = value === undefined || value === null || value === '';
  if (empty) return param.required ? `${param.displayName} is required` : null;
  if (param.type === 'number') {
    const n = Number(value);
    if (Number.isNaN(n)) return 'Enter a number';
    if (param.validation?.min !== undefined && n < param.validation.min)
      return `At least ${param.validation.min}`;
    if (param.validation?.max !== undefined && n > param.validation.max)
      return `At most ${param.validation.max}`;
  }
  if (pattern && !matchesPattern(pattern, String(value)))
    return param.validation?.message ?? "This value isn't valid";
  return null;
}
