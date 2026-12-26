import { existsSync, readFileSync } from 'node:fs';
import { compile } from 'svelte/compiler';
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
