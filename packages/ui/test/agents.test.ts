import { existsSync, readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';
import { compile } from 'svelte/compiler';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import * as ui from '../src/index';
import * as tokens from '../src/tokens/theme';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const guide = read('AGENTS.md');
const skill = read('SKILL.md');
const manifest = JSON.parse(read('package.json'));

const samples = [...guide.matchAll(/^```(\w+)\n(.*?)^```$/gms)].map(([block, lang, code]) => ({
  lang,
  code,
  section: guide
    .slice(0, guide.indexOf(block))
    .match(/^#+ (.+)$/gm)!
    .at(-1)!
}));
const imports = (from: string) =>
  samples.flatMap(({ code }) =>
    [...code.matchAll(/import \{([^}]+)\} from '([^']+)'/g)]
      .filter((found) => found[2] === from)
      .flatMap((found) => found[1].split(',').map((name) => name.trim()))
      .filter(Boolean)
  );
const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');

type Toast = { title: string; action?: { label: string; onClick: () => void } };

function runSample<T>(section: string, returned: string, globals: Record<string, unknown> = {}) {
  const { code } = samples.find(
    (sample) => sample.section === `### ${section}` && sample.lang === 'svelte'
  )!;
  const script = code
    .match(/<script lang="ts">(.*?)<\/script>/s)![1]
    .replace(/import .*? from '[^']+';/gs, '');
  const { outputText } = ts.transpileModule(script, {
    compilerOptions: { target: ts.ScriptTarget.ESNext }
  });
  const toasted: Toast[] = [];
  const scope: Record<string, unknown> = {
    $state: (value: unknown) => value,
    $derived: (value: unknown) => value,
    toasts: { add: (toast: Toast) => toasted.push(toast) },
    ...globals
  };
  const run = runInThisContext(
    `(({ ${Object.keys(scope).join(', ')} }) => { ${outputText}; return ${returned}; })`
  );
  return { sample: run(scope) as T, toasted };
}

describe('AGENTS.md', () => {
  const svelte = samples.filter(({ lang }) => lang === 'svelte');

  it.each(svelte)('compiles the sample under "$section"', ({ code }) => {
    const { warnings } = compile(code, { filename: 'Sample.svelte', generate: 'client' });
    expect(warnings.map(({ message }) => message)).toEqual([]);
  });

  it('imports only what the package exports', () => {
    expect(svelte.length).toBeGreaterThan(5);
    expect(imports('@orchardlabs/ui').filter((name) => !(name in ui))).toEqual([]);
    expect(imports('@orchardlabs/ui/tokens').filter((name) => !(name in tokens))).toEqual([]);
    const paths = samples.flatMap(({ code }) =>
      [...code.matchAll(/'@orchardlabs\/ui(\/[^']*)?'/g)].map(([, path = '']) => `.${path}`)
    );
    expect(paths.filter((path) => !(path in manifest.exports))).toEqual([]);
  });

  it('names components that exist', () => {
    const tables = guide.slice(guide.indexOf('## Components'), guide.indexOf('## Layouts'));
    const named = [...tables.matchAll(/^\| (`\w+`(?:, `\w+`)*) +\|/gm)].flatMap(([, cell]) =>
      cell.replaceAll('`', '').split(', ')
    );
    expect(named.length).toBeGreaterThan(30);
    expect(named.filter((name) => !(name in ui))).toEqual([]);
  });

  it('names theme utilities that exist', () => {
    const css = read('src/tokens/theme.css') + read('src/tokens/semantic.css');
    const section = guide.slice(guide.indexOf('## Tokens'), guide.indexOf('## Pick a component'));
    const missing = [...section.matchAll(/`(text|bg|border|divide|rounded)-([a-z0-9-]+)`/g)]
      .filter(([, kind, name]) => {
        if (kind === 'rounded') return !css.includes(`--radius-${name}:`);
        return !css.includes(`--color-${name}:`) && !css.includes(`--${kind}-${name}:`);
      })
      .map(([utility]) => utility);
    expect(missing).toEqual([]);
  });
});

describe('Undo in the guide', () => {
  it('puts back each removed member and nothing else', () => {
    const { sample, toasted } = runSample<{
      list: () => string[];
      add: (name: string) => void;
      remove: (name: string) => void;
    }>(
      'Undo instead of asking',
      '{ list: () => members, add: (name) => members.push(name), remove }'
    );
    const [first, second] = sample.list();
    sample.remove(first);
    sample.remove(second);
    sample.add('Jo Li');
    expect(toasted.map(({ title }) => title)).toEqual(['Member removed', 'Member removed']);

    toasted[0].action!.onClick();
    expect(sample.list()).toEqual([first, 'Jo Li']);
    toasted[1].action!.onClick();
    expect(sample.list().toSorted()).toEqual([first, 'Jo Li', second].toSorted());
    toasted[1].action!.onClick();
    expect(sample.list()).toHaveLength(3);
  });

  it('puts back a deleted task and keeps later edits', () => {
    type Task = { id: number; title: string; due: string; done: boolean };
    const { sample, toasted } = runSample<{ list: () => Task[]; remove: (task: Task) => void }>(
      'Rows you tick and open',
      '{ list: () => tasks, remove }'
    );
    const [first, second] = sample.list();
    sample.remove(first);
    second.title = 'Send the new rota';
    toasted[0].action!.onClick();
    expect(sample.list().map(({ title }) => title)).toEqual([first.title, 'Send the new rota']);

    sample.remove(first);
    sample.remove(second);
    toasted[1].action!.onClick();
    toasted[2].action!.onClick();
    toasted[2].action!.onClick();
    expect(
      sample
        .list()
        .map(({ id }) => id)
        .toSorted()
    ).toEqual([first.id, second.id].toSorted());
  });
});

describe('the theme in the guide', () => {
  function browser(dark: boolean) {
    const classes = new Set<string>();
    const blocked = () => {
      throw new Error('SecurityError');
    };
    return {
      classes,
      globals: {
        matchMedia: () => ({ matches: dark, addEventListener: () => {} }),
        localStorage: { getItem: blocked, setItem: blocked, removeItem: blocked },
        document: {
          documentElement: {
            classList: {
              toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name))
            }
          }
        }
      }
    };
  }

  it.each([true, false])('follows the system when storage is blocked (dark: %s)', (dark) => {
    const { classes, globals } = browser(dark);
    const html = samples.find(({ lang }) => lang === 'html')!.code;
    const script = html.match(/<script>(.*?)<\/script>/s)![1];
    runInThisContext(`(({ matchMedia, localStorage, document }) => {${script}})`)(globals);
    expect(classes.has('dark')).toBe(dark);
  });

  it('still switches from the picker when storage is blocked', () => {
    const { classes, globals } = browser(false);
    const { sample } = runSample<{ pick: (value: string) => void; scheme: () => string }>(
      'Light, dark or system',
      '{ pick, scheme: () => scheme }',
      { ...globals, onMount: (run: () => void) => run() }
    );
    expect(sample.scheme()).toBe('system');
    sample.pick('dark');
    expect([sample.scheme(), classes.has('dark')]).toEqual(['dark', true]);
    sample.pick('system');
    expect([sample.scheme(), classes.has('dark')]).toEqual(['system', false]);
  });
});

describe('the guide and the skill', () => {
  it('cite rules that exist', () => {
    const cited = (guide + skill).match(/R-[A-Z]+-\d+/g) ?? [];
    const rules = read('docs/rules.md');
    expect(cited.filter((id) => !rules.includes(`**${id}**`))).toEqual([]);
  });

  it('link to files and headings that are published', () => {
    const headings = [...guide.matchAll(/^#+ (.+)$/gm)].map(([, title]) => `#${slug(title)}`);
    const links = [...(guide + skill).matchAll(/\]\(([^)]+)\)/g)].map(([, link]) => link);
    const broken = links.filter((link) => {
      const [path, anchor] = link.split('#');
      if (anchor !== undefined && !headings.includes(`#${anchor}`)) return true;
      if (!path) return false;
      const published = manifest.files.some((file: string) => `${path}/`.startsWith(`${file}/`));
      return !published || !existsSync(new URL(`../${path}`, import.meta.url));
    });
    expect(broken).toEqual([]);
  });

  it('has the frontmatter a skill loader reads', () => {
    const [, frontmatter] = skill.match(/^---\n(.*?)\n---\n/s)!;
    expect(frontmatter).toMatch(/^name: [a-z0-9-]{1,64}$/m);
    expect(frontmatter.match(/^description: (.+)$/m)![1].length).toBeLessThanOrEqual(1024);
  });
});
