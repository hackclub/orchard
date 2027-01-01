export type TypeStep =
  | 'display'
  | 'title-1'
  | 'title-2'
  | 'title-3'
  | 'headline'
  | 'body'
  | 'callout'
  | 'subhead'
  | 'footnote'
  | 'caption'
  | 'button'
  | 'label'
  | 'nav'
  | 'section'
  | 'table'
  | 'table-head'
  | 'metric'
  | 'ident'
  | 'badge'
  | 'kbd';

export type TypeFeature = 'figures' | 'ident' | 'caps';
export type TypeRond = 'heading' | 'label' | 'body' | 'control' | 'data' | 'ident';

export type TypeRole = {
  step: TypeStep;
  name: string;
  sample: string;
  rond: TypeRond;
  features?: TypeFeature;
};

export const TYPE_ROLES: readonly TypeRole[] = [
  { step: 'display', name: 'Large title', sample: 'Your apps', rond: 'heading' },
  { step: 'title-1', name: 'Title 1', sample: 'storefront-web', rond: 'heading' },
  { step: 'title-2', name: 'Title 2', sample: 'Delete database', rond: 'heading' },
  { step: 'title-3', name: 'Title 3', sample: 'Backups', rond: 'heading' },
  { step: 'headline', name: 'Headline', sample: 'Error rate', rond: 'heading' },
  {
    step: 'body',
    name: 'Body',
    sample: 'Traffic moved to the new release at 09:41.',
    rond: 'body'
  },
  { step: 'callout', name: 'Callout', sample: 'Deployed 4 minutes ago by Sam', rond: 'body' },
  { step: 'subhead', name: 'Subhead', sample: 'Environment variables', rond: 'label' },
  { step: 'footnote', name: 'Footnote', sample: 'Kept for 30 days', rond: 'body' },
  { step: 'caption', name: 'Caption', sample: 'Last 24 hours', rond: 'body' },
  { step: 'button', name: 'Button', sample: 'Redeploy', rond: 'control' },
  { step: 'label', name: 'Label', sample: 'Region', rond: 'label' },
  { step: 'nav', name: 'Sidebar item', sample: 'Databases', rond: 'control' },
  { step: 'section', name: 'Section label', sample: 'Platform', rond: 'label' },
  { step: 'table-head', name: 'Table heading', sample: 'Last seen', rond: 'label' },
  {
    step: 'table',
    name: 'Table cell',
    sample: '1,284 requests',
    rond: 'data',
    features: 'figures'
  },
  { step: 'metric', name: 'Metric', sample: '129.4 ms', rond: 'data', features: 'figures' },
  { step: 'ident', name: 'Identifier', sample: 'web-7f10lI-c91', rond: 'ident', features: 'ident' },
  { step: 'badge', name: 'Badge', sample: 'Running', rond: 'control', features: 'figures' },
  { step: 'kbd', name: 'Key', sample: '⌘K', rond: 'control', features: 'caps' }
];

export type AlloFeature = { tag: string; name: string; sample: string };

export const ALLO_AXES = {
  opsz: { min: 9, max: 32, default: 14 },
  wght: { min: 100, max: 900, default: 400 },
  ROND: { min: 0, max: 100, default: 50 }
} as const;

export const ALLO_FEATURES: readonly AlloFeature[] = [
  { tag: 'tnum', name: 'Tabular figures', sample: '111.10' },
  { tag: 'zero', name: 'Slashed zero', sample: '10.0.0.80' },
  { tag: 'ss02', name: 'Disambiguation', sample: 'Il1O0' },
  { tag: 'case', name: 'Case-sensitive forms', sample: '(A-B) @H' },
  { tag: 'frac', name: 'Fractions', sample: '1/2 3/4' },
  { tag: 'sups', name: 'Superscript', sample: 'x2' },
  { tag: 'subs', name: 'Subscript', sample: 'H2O' },
  { tag: 'numr', name: 'Numerator', sample: '123' },
  { tag: 'dnom', name: 'Denominator', sample: '123' },
  { tag: 'ss01', name: 'Single-story a', sample: 'data' },
  { tag: 'ss03', name: 'Open figures', sample: '4 6 9' },
  { tag: 'cv01', name: 'Footed 1', sample: '1101' },
  { tag: 'cv02', name: 'Slashed zero', sample: '2026' },
  { tag: 'cv03', name: 'Tailed l', sample: 'scale' },
  { tag: 'cv04', name: 'Serifed I', sample: 'Item ID' },
  { tag: 'cv05', name: 'Dotted zero', sample: '2026' },
  { tag: 'liga', name: 'Shared crossbar', sample: 'ff tt ft' },
  { tag: 'clig', name: 'Typed arrows', sample: 'a -> b' },
  { tag: 'calt', name: 'Raised beside capitals', sample: 'H-O (A) 1+2' }
];
