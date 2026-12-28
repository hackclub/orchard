import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RULES, WRAPPERS, scan } from '../scripts/native-scan.mjs';

const kinds = (source: string, file = 'apps/frontend/src/lib/Page.svelte') =>
  scan(source, file).map((one: { kind: string }) => one.kind);

describe('browser controls outside the library', () => {
  it.each([
    ['color', '<input type="color" />'],
    ['date', '<input type="date" />'],
    ['time', '<input type={"time"} />'],
    ['datetime-local', '<input type="datetime-local" />'],
    ['month', '<Input type="month" />'],
    ['week', '<input type={wide ? "week" : "text"} />'],
    ['range', '<input class="volume" type="range" />'],
    ['file', '<input hidden type="file" />'],
    ['number', '<input type="number" />'],
    ['image', '<input type="image" src="/go.png" />'],
    ['checkbox', '<input type="checkbox" />'],
    ['radio', '<svelte:element this={"input"} type="radio" />'],
    ['select', '<select><option>One</option></select>'],
    ['select', '<svelte:element this={many ? "select" : "div"} />'],
    ['datalist', '<datalist id="a"></datalist>'],
    ['progress', '<progress value="1"></progress>'],
    ['meter', '<meter value="1"></meter>'],
    ['details', '<details><summary>More</summary></details>'],
    ['title', '<span title="Full name">Name</span>'],
    ['title', '<span {title}>Name</span>'],
    ['title', '<span {...{ title: "Full name" }}>Name</span>'],
    ...[
      'Button',
      'FilePicker',
      'IconButton',
      'Input',
      'MenuItem',
      'NavItem',
      'Popover',
      'SearchField',
      'SecretInput',
      'Select',
      'SelectTrigger',
      'Textarea'
    ].map((name) => ['title', `<${name} title="Save" />`]),
    ['alert', '<script>alert("Saved")</script>'],
    ['confirm', '<button onclick={() => confirm("Sure?") && go()}>Go</button>'],
    ['prompt', '<script lang="ts">const name: string = window.prompt("Name")!;</script>'],
    ['title', '<script>el.title = "Full name";</script>'],
    ['title', '<script>row.setAttribute("title", "Full name");</script>'],
    ['label', '<label>From <Input type="datetime-local" /></label>'],
    ['label', '<label>Accent <span><ColorPicker value="#fff" /></span></label>'],
    ['scrollbar', '<p>a</p><style>p { scrollbar-width: thin; }</style>'],
    ['scrollbar', '<p>a</p><style>p::-webkit-scrollbar { width: 9px; }</style>']
  ])('finds %s in %s', (kind, source) => {
    expect(kinds(source)).toEqual([kind]);
    expect(RULES[kind as keyof typeof RULES]).toMatch(/^(use|set) /);
  });

  it.each([
    '<input type="text" /><input /><input type="search" /><input type="hidden" />',
    '<Input type="date" /><Input type="number" /><Checkbox label="Keep" /><Card title="Apps" /><ActivityRow title="Build" />',
    '<Field label="From"><Input type="date" /></Field><label>Name <Input /></label>',
    '<iframe title="Preview"></iframe><svg><title>Orchard</title></svg>',
    '<script>function confirm() {}</script><button onclick={() => confirm()}>Go</button>',
    '<script>let { alert } = $props(); alert();</script>',
    '<script>document.title = "Apps"; item.title = "x";</script>',
    '<p>a</p><style>p { scrollbar-width: none; } p::-webkit-scrollbar { display: none; }</style>'
  ])('allows %s', (source) => {
    expect(kinds(source)).toEqual([]);
  });

  it('reads scripts and stylesheets, and gives the line', () => {
    expect(scan('const a = 1;\n\nwindow.alert(a);\n', 'apps/ui-docs/src/a.ts')).toEqual([
      { kind: 'alert', line: 3 }
    ]);
    expect(
      scan('a {}\n/* scrollbar-width: thin; */\nb { scrollbar-color: red blue; }', 'a.css')
    ).toEqual([{ kind: 'scrollbar', line: 3 }]);
    expect(scan('<p>a</p>\n<p\n  title="b">c</p>', 'a.svelte')).toEqual([
      { kind: 'title', line: 3 }
    ]);
  });

  it('lets a wrapper hold only its own control', () => {
    for (const [file, allowed] of Object.entries(WRAPPERS))
      expect(existsSync(fileURLToPath(new URL(`../../../${file}`, import.meta.url))), file).toBe(
        allowed.length > 0
      );
    const file = 'packages/ui/src/components/forms/Checkbox.svelte';
    expect(kinds('<input type="checkbox" /><input type="radio" />', file)).toEqual(['radio']);
  });
});
