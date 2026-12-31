import {
  Container,
  Database,
  FileCode,
  FileCog,
  FileDiff,
  FileJson,
  FileKey,
  FileText,
  SquareTerminal
} from '@lucide/svelte';
import type { IconComponent } from '../../contracts';
import type { SyntaxLanguage } from './types';

const BY_SYNTAX: Partial<Record<SyntaxLanguage, IconComponent>> = {
  json: FileJson,
  yaml: FileCog,
  toml: FileCog,
  dotenv: FileKey,
  shell: SquareTerminal,
  sql: Database,
  prisma: Database,
  dockerfile: Container,
  markdown: FileText
};

const BY_NAME: [RegExp, IconComponent][] = [
  [/\.(diff|patch)$/, FileDiff],
  [/(^|\/)(docker|container)file/, Container],
  [/(^|\/)\.env/, FileKey],
  [/\.jsonc?$/, FileJson],
  [/\.(ya?ml|toml|ini|conf)$/, FileCog],
  [/\.(ba|z)?sh$/, SquareTerminal],
  [/\.(sql|prisma)$/, Database],
  [/\.\w+$/, FileCode]
];

export function codeIcon(title = '', syntax?: SyntaxLanguage, diff = false): IconComponent {
  if (diff) return FileDiff;
  const name = title.toLowerCase();
  return (
    (syntax && BY_SYNTAX[syntax]) ??
    BY_NAME.find(([pattern]) => pattern.test(name))?.[1] ??
    (syntax ? FileCode : FileText)
  );
}
