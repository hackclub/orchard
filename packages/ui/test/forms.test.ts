import { readFileSync, readdirSync } from 'node:fs';
import { createRawSnippet, type Component, type Snippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { IconButtonProps } from '../src/contracts';
import { stepFree } from '../src/components/forms/internal/native';
import {
  Button,
  Checkbox,
  Field,
  IconButton,
  Input,
  Kbd,
  Radio,
  SegmentedControl,
  Select,
  SelectTrigger,
  Switch,
  Textarea,
  ToggleRow
} from '../src/components/forms';
import { withHandlers } from '../src/components/forms/internal/handlers';
import { Check as Icon } from '@lucide/svelte';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

const html = (component: unknown, props: Record<string, unknown>) =>
  render(component as Component<Record<string, unknown>>, { props }).body.replace(
    /<!--.*?-->/g,
    ''
  );

const inside =
  (component: unknown, props: Record<string, unknown>): Snippet =>
  (...args: unknown[]) =>
    (component as (payload: unknown, props: Record<string, unknown>) => void)(
      args[0],
      props
    ) as never;

const tag = (markup: string, name: string) => {
  const found = markup.match(new RegExp(`<${name}\\b[^>]*>`));
  if (!found) throw new Error(`no <${name}> in ${markup}`);
  return found[0];
};

const attr = (element: string, name: string) =>
  element.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

const byId = (markup: string, id: string) => markup.includes(` id="${id}"`);

describe('Button', () => {
  it('renders variant, size, type and content', () => {
    const body = html(Button, {
      variant: 'primary',
      size: 'lg',
      type: 'submit',
      children: text('Save')
    });
    const button = tag(body, 'button');
    expect(attr(button, 'type')).toBe('submit');
    expect(button).toContain('button--primary');
    expect(button).toContain('button--lg');
    expect(body).toContain('Save');
  });

  it('is a link with an href, and a disabled button when it cannot be followed', () => {
    expect(attr(tag(html(Button, { href: '/apps', children: text('Apps') }), 'a'), 'href')).toBe(
      '/apps'
    );
    for (const state of [{ disabled: true }, { loading: true }]) {
      const body = html(Button, { href: '/apps', children: text('Apps'), ...state });
      expect(body).not.toContain('<a');
      expect(tag(body, 'button')).toMatch(/\sdisabled/);
    }
  });

  it('cannot be pressed while loading and says it is busy', () => {
    const button = tag(html(Button, { loading: true, children: text('Save') }), 'button');
    expect(button).toMatch(/\sdisabled/);
    expect(attr(button, 'aria-busy')).toBe('true');
  });
});

describe('IconButton', () => {
  it('uses the label as its name and tooltip', () => {
    const body = html(IconButton, { icon: Icon, label: 'Restart' });
    expect(attr(tag(body, 'button'), 'aria-label')).toBe('Restart');
    expect(body).toMatch(/role="tooltip"[^>]*>Restart/);
  });

  it('throws without a label', () => {
    // @ts-expect-error label is required
    const missing: IconButtonProps = { icon: Icon };
    expect(() => html(IconButton, missing)).toThrow('IconButton needs a label');
    expect(() => html(IconButton, { icon: Icon, label: '  ' })).toThrow('IconButton needs a label');
  });
});

describe('Input, Textarea and Select', () => {
  it('render value, state and name', () => {
    const input = tag(
      html(Input, { value: 'web', label: 'Name', error: true, disabled: true }),
      'input'
    );
    expect(attr(input, 'value')).toBe('web');
    expect(attr(input, 'aria-label')).toBe('Name');
    expect(attr(input, 'aria-invalid')).toBe('true');
    expect(input).toMatch(/\sdisabled/);

    const body = html(Textarea, { value: 'hello', counter: true, maxlength: 20, label: 'Note' });
    expect(attr(tag(body, 'textarea'), 'maxlength')).toBe('20');
    expect(body).toContain('5/20');
    expect(byId(body, attr(tag(body, 'textarea'), 'aria-describedby')!)).toBe(true);

    const select = tag(
      html(Select, { label: 'Region', size: 'sm', children: text('x') }),
      'select'
    );
    expect(attr(select, 'aria-label')).toBe('Region');
    expect(select).toContain('select--sm');

    const listed = html(Select, {
      label: 'Region',
      value: 'fra',
      options: [{ value: 'fra', label: 'Frankfurt' }]
    });
    expect(listed).not.toContain('<select');
    expect(attr(tag(listed, 'button'), 'aria-label')).toBe('Region: Frankfurt');
    expect(attr(tag(listed, 'button'), 'aria-haspopup')).toBe('listbox');

    const sent = html(Select, {
      label: 'Region',
      value: 'fra',
      name: 'region',
      required: true,
      'aria-describedby': 'note',
      'data-kind': 'region',
      options: [{ value: 'fra', label: 'Frankfurt' }]
    });
    expect(attr(tag(sent, 'button'), 'aria-describedby')).toBe('note');
    expect(attr(tag(sent, 'button'), 'data-kind')).toBe('region');
    expect(attr(tag(sent, 'select'), 'name')).toBe('region');
    expect(tag(sent, 'select')).toMatch(/\srequired/);
    expect(sent).toMatch(/<option value="fra" selected/);
  });

  it("runs the caller's handler before the added one, unless it is prevented", () => {
    const calls: string[] = [];
    const { onclick, id } = withHandlers(
      { id: 'own', onclick: () => calls.push('own') },
      { id: 'added', onclick: () => calls.push('added') }
    ) as { onclick: (event: Event) => void; id: string };
    onclick(new Event('click', { cancelable: true }));
    expect(calls).toEqual(['own', 'added']);
    const prevented = new Event('click', { cancelable: true });
    prevented.preventDefault();
    onclick(prevented);
    expect(calls).toEqual(['own', 'added', 'own']);
    expect(id).toBe('added');
  });

  it('SelectTrigger shows its value or placeholder', () => {
    expect(html(SelectTrigger, { placeholder: 'Pick a region' })).toContain('Pick a region');
    const body = html(SelectTrigger, { value: 'Helsinki', prefix: 'Region', loading: true });
    expect(body).toContain('Helsinki');
    expect(attr(tag(body, 'button'), 'aria-busy')).toBe('true');
  });
});

describe('Checkbox, Switch, ToggleRow and Radio', () => {
  it('Checkbox ties its label and hint to the input', () => {
    const body = html(Checkbox, { checked: true, label: 'Notify me', hint: 'By email' });
    const input = tag(body, 'input');
    expect(input).toMatch(/\schecked/);
    expect(attr(tag(body, 'label'), 'for')).toBe(attr(input, 'id'));
    expect(byId(body, attr(input, 'aria-describedby')!)).toBe(true);
  });

  it('Switch reports its state', () => {
    const button = tag(html(Switch, { checked: true, label: 'Auto deploy' }), 'button');
    expect(attr(button, 'role')).toBe('switch');
    expect(attr(button, 'aria-checked')).toBe('true');
    expect(attr(button, 'aria-label')).toBe('Auto deploy');
  });

  it('ToggleRow labels its switch and describes it with the hint', () => {
    const body = html(ToggleRow, { label: 'Auto deploy', hint: 'On every push' });
    const button = tag(body, 'button');
    expect(attr(tag(body, 'label'), 'for')).toBe(attr(button, 'id'));
    expect(byId(body, attr(button, 'aria-describedby')!)).toBe(true);
  });

  it('Radio checks the current value and disables single options', () => {
    const body = html(Radio, {
      label: 'Plan',
      value: 'b',
      options: [
        { value: 'a', label: 'Small', disabled: true },
        { value: 'b', label: 'Large', description: '4 GB' }
      ]
    });
    const [small, large] = [...body.matchAll(/<input\b[^>]*>/g)].map((match) => match[0]);
    expect(small).toMatch(/\sdisabled/);
    expect(large).toMatch(/\schecked/);
    expect(attr(small, 'name')).toBe(attr(large, 'name'));
    expect(byId(body, attr(large, 'aria-describedby')!)).toBe(true);
  });
});

describe('Radio ids', () => {
  it('keep the name and description when a value has spaces', () => {
    const body = html(Radio, {
      label: 'Plan',
      value: '',
      options: [
        { value: 'a b', label: 'Small', description: '1 GB', meta: 'Free' },
        { value: 'a "b" c', label: 'Large' }
      ]
    });
    const [small, large] = [...body.matchAll(/<input\b[^>]*>/g)].map((match) => match[0]);
    for (const input of [small, large]) {
      expect(attr(input, 'id')).toMatch(/^\S+$/);
      expect(attr(input, 'aria-labelledby')).toMatch(/^\S+$/);
      expect(byId(body, attr(input, 'aria-labelledby')!)).toBe(true);
    }
    const described = attr(small, 'aria-describedby')!.split(' ');
    expect(described).toHaveLength(2);
    expect(described.every((id) => byId(body, id))).toBe(true);
  });
});

describe('SegmentedControl', () => {
  const options = [
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month', disabled: true, tip: 'Needs a month of data' }
  ];

  it('has one tab stop, on the current option', () => {
    const body = html(SegmentedControl, { options, value: 'week', label: 'Range' });
    const buttons = [...body.matchAll(/<button\b[^>]*>/g)].map((match) => match[0]);
    expect(buttons.map((button) => attr(button, 'tabindex'))).toEqual(['-1', '0', '-1']);
    expect(buttons.map((button) => attr(button, 'aria-checked'))).toEqual([
      'false',
      'true',
      'false'
    ]);
    expect(attr(buttons[2], 'aria-disabled')).toBe('true');
  });

  it('names icon-only options', () => {
    const body = html(SegmentedControl, {
      options: [{ value: 'grid', label: 'Grid', icon: Icon }],
      value: 'grid',
      label: 'View',
      iconOnly: true
    });
    expect(attr(tag(body, 'button'), 'aria-label')).toBe('Grid');
  });
});

describe('Kbd', () => {
  it('renders one key per entry', () => {
    expect(html(Kbd, { keys: ['Ctrl', 'K'] }).match(/<kbd/g)).toHaveLength(2);
    expect(html(Kbd, { keys: 'Esc' }).match(/<kbd/g)).toHaveLength(1);
  });
});

describe('Field', () => {
  it.each([
    ['Checkbox', Checkbox, {}, 'input'],
    ['Checkbox with a tooltip', Checkbox, { tooltip: 'Runs nightly' }, 'input'],
    ['Switch', Switch, {}, 'button']
  ])('names a %s by its label and passes on error and required', (_, component, props, name) => {
    const body = html(Field, {
      label: 'Backups',
      error: 'Turn on backups first',
      required: true,
      children: inside(component, props)
    });
    const control = tag(body, name);
    expect(attr(control, 'aria-label')).toBeUndefined();
    expect(attr(control, 'id')).toBeTruthy();
    expect(attr(tag(body, 'label'), 'for')).toBe(attr(control, 'id'));
    expect(attr(control, 'aria-invalid')).toBe('true');
    expect(attr(control, 'aria-required')).toBe('true');
    expect(byId(body, attr(control, 'aria-describedby')!.split(' ')[0])).toBe(true);
  });

  it('names a set of checkboxes without taking the label of one', () => {
    const body = html(Field, {
      label: 'Open on',
      error: 'Pick a day',
      required: true,
      group: true,
      children: inside(Checkbox, { label: 'Monday' })
    });
    const group = tag(body, 'div');
    expect(attr(group, 'role')).toBe('group');
    expect(byId(body, attr(group, 'aria-labelledby')!)).toBe(true);
    expect(byId(body, attr(group, 'aria-describedby')!)).toBe(true);
    expect(body).toMatch(/<span[^>]*class="label[^>]*>Open on/);
    const box = tag(body, 'input');
    for (const name of ['aria-invalid', 'aria-required', 'aria-describedby'])
      expect(attr(box, name)).toBeUndefined();
  });

  it('names a SelectTrigger by its label and value, unless the caller named it', () => {
    const body = html(Field, {
      label: 'Branch',
      children: inside(SelectTrigger, { value: 'release' })
    });
    const [label, value] = attr(tag(body, 'button'), 'aria-labelledby')!.split(' ');
    expect(attr(tag(body, 'label'), 'id')).toBe(label);
    expect(body).toMatch(new RegExp(`id="${value}"[^>]*>\\s*release`));

    const own = html(Field, {
      label: 'Branch',
      error: 'Pick a branch',
      children: inside(SelectTrigger, { value: 'release', 'aria-label': 'Source branch' })
    });
    const button = tag(own, 'button');
    expect(attr(button, 'aria-label')).toBe('Source branch');
    expect(attr(button, 'aria-labelledby')).toBeUndefined();
    expect(byId(own, attr(button, 'aria-describedby')!)).toBe(true);
  });

  it.each([
    ['input', Input, {}],
    ['textarea', Textarea, {}],
    ['select', Select, { children: text('x') }]
  ])('wires label, error and required to a %s', (name, component, props) => {
    const body = html(Field, {
      label: 'Name',
      hint: 'Lowercase only',
      error: 'That name is taken',
      required: true,
      children: inside(component, props)
    });
    const control = tag(body, name);
    const label = tag(body, 'label');
    expect(attr(label, 'for')).toBeTruthy();
    expect(attr(label, 'for')).toBe(attr(control, 'id'));
    expect(attr(control, 'aria-invalid')).toBe('true');
    expect(attr(control, 'aria-required')).toBe('true');
    const message = attr(control, 'aria-describedby')!;
    expect(byId(body, message)).toBe(true);
    expect(body).toContain('That name is taken');
    expect(body).not.toContain('Lowercase only');
  });

  it('describes a valid control with the hint only', () => {
    const body = html(Field, {
      label: 'Name',
      hint: 'Lowercase only',
      children: inside(Input, {})
    });
    const input = tag(body, 'input');
    expect(attr(input, 'aria-invalid')).toBeUndefined();
    expect(byId(body, attr(input, 'aria-describedby')!)).toBe(true);
    expect(body).toContain('Lowercase only');
  });

  it('keeps an id and description the caller set', () => {
    const body = html(Field, {
      label: 'Name',
      for: 'app-name',
      hint: 'Lowercase only',
      children: inside(Input, { id: 'app-name', 'aria-describedby': 'other' })
    });
    const input = tag(body, 'input');
    expect(attr(tag(body, 'label'), 'for')).toBe('app-name');
    expect(attr(input, 'id')).toBe('app-name');
    expect(attr(input, 'aria-describedby')).toMatch(/^other \S+-message$/);
  });
});

describe('one size for every control', () => {
  const options = [{ value: 'day', label: 'Day' }];
  it.each(['sm', 'md', 'lg'])('%s draws every control from the same measures', (size) => {
    const bodies = [
      html(Button, { size, children: text('Export') }),
      html(IconButton, { size, label: 'Refresh', icon: Icon }),
      html(Input, { size }),
      html(Select, { size, options, value: 'day' }),
      html(SelectTrigger, { size, value: 'Day' }),
      html(SegmentedControl, { size, options, value: 'day', label: 'Range' })
    ];
    for (const body of bodies) expect(body).toContain(`ui-control ui-control--${size}`);
  });

  it.each([Input, Textarea, SelectTrigger])('says where its text starts', (control) => {
    expect(html(control, { size: 'lg' })).toContain('data-text-edge="lg"');
  });
});

describe('first paint', () => {
  it('Checkbox draws the mixed state without waiting for the script', () => {
    expect(html(Checkbox, { indeterminate: true })).toContain('native--mixed');
    expect(html(Checkbox, {})).not.toContain('native--mixed');
  });

  it.each([Button, IconButton, Switch, SelectTrigger])(
    'is ready to lift, so nothing moves when the script starts',
    (control) => {
      expect(html(control, { label: 'Refresh', icon: Icon })).toContain('data-lift="control"');
    }
  );

  it('Field shows one message, and only an error is announced', () => {
    const slot = text('control');
    const hint = html(Field, { label: 'Name', hint: 'Part of the address', children: slot });
    const error = html(Field, {
      label: 'Name',
      hint: 'Part of the address',
      error: 'Taken',
      children: slot
    });
    expect(hint).toContain('Part of the address');
    expect(hint).not.toContain('role="alert"');
    expect(error).toContain('role="alert"');
    expect(error).not.toContain('Part of the address');
    for (const body of [hint, error]) expect(body).toContain('ui-field-hint--auto');
  });
});

describe('motion', () => {
  it.each(['forms', 'pickers'])('%s take every time and curve from the tokens', (folder) => {
    const root = new URL(`../src/components/${folder}/`, import.meta.url);
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((file) =>
      /\.(svelte|css)$/.test(file)
    );
    expect(files.length).toBeGreaterThan(5);
    for (const file of files) {
      const source = readFileSync(new URL(file, root), 'utf8');
      for (const [declared] of source.matchAll(/\btransition:\s[^;}]+;/g))
        expect(declared, file).not.toMatch(/\ball\b|\d+m?s\b|--dur-|\bease|cubic-bezier/);
    }
  });
});

describe('hover', () => {
  const folders = ['forms', 'forms/internal', 'pickers', 'pickers/internal'].map(
    (name) => new URL(`../src/components/${name}/`, import.meta.url)
  );
  const files = folders.flatMap((folder) =>
    readdirSync(folder)
      .filter((name) => /\.(svelte|css)$/.test(name))
      .map((name) => new URL(name, folder))
  );

  const loose = (css: string) => {
    const open: string[] = [];
    const found: string[] = [];
    for (const [, before, brace] of css.matchAll(/([^{};]*)([{};])/g)) {
      if (brace === '}') open.pop();
      if (brace !== '{') continue;
      const rule = before.trim();
      open.push(rule);
      const real = open.some((each) => each.includes('(hover: hover) and (pointer: fine)'));
      if (rule.includes(':hover') && !real) found.push(rule);
    }
    return found;
  };

  it.each(files.map((file) => [file.pathname.split('/components/')[1], file] as const))(
    '%s changes on hover only with a mouse',
    (_, file) => {
      const source = readFileSync(file, 'utf8');
      const css = file.pathname.endsWith('.css')
        ? source
        : (source.match(/<style[^>]*>([\s\S]*)<\/style>/)?.[1] ?? '');
      expect(loose(css)).toEqual([]);
    }
  );
});

describe("main's look", () => {
  const source = (name: string) =>
    readFileSync(new URL(`../src/components/forms/${name}`, import.meta.url), 'utf8');
  const rule = (css: string, selector: string) => {
    const at = css.indexOf(`\n  ${selector} {`);
    if (at < 0) throw new Error(`no ${selector}`);
    return css.slice(at, css.indexOf('}', at)).replace(/\s+/g, ' ');
  };

  it('Button sizes its icon by the button and only a capsule is a circle', () => {
    for (const [size, px] of [
      ['sm', 14],
      ['md', 16],
      ['lg', 18]
    ] as const) {
      const svg = tag(html(Button, { size, icon: Icon, children: text('Save') }), 'svg');
      expect(attr(svg, 'width'), size).toBe(String(px));
      expect(attr(svg, 'height'), size).toBe(String(px));
    }
    const square = tag(html(IconButton, { icon: Icon, label: 'Copy' }), 'button');
    expect(attr(square, 'class')).toContain('button--icon');
    expect(attr(square, 'class')).not.toContain('button--capsule');
    const round = tag(html(IconButton, { icon: Icon, label: 'Copy', shape: 'capsule' }), 'button');
    expect(attr(round, 'class')).toContain('button--capsule');
    const lead = tag(html(Button, { icon: Icon, children: text('Save') }), 'button');
    expect(attr(lead, 'class')).not.toMatch(/button--(lead|trail)/);
  });

  it('Button has one padding, a lifted primary and a square icon shape', () => {
    const css = source('Button.svelte');
    expect(rule(css, '.button')).toContain('padding: 0 var(--ctl-pad);');
    expect(rule(css, '.button--primary')).toContain(
      'box-shadow: 0 1px 2px color-mix(in oklab, var(--neutral-10) 14%, transparent);'
    );
    expect(rule(css, '.button--secondary')).toContain('var(--neutral-10) 7%');
    expect(rule(css, '.button--tinted')).toContain('var(--accent-solid) 13%');
    expect(rule(css, '.button--icon')).toContain(
      'border-radius: calc(var(--ctl-square) * var(--corner-scale));'
    );
    expect(rule(css, '.button--capsule')).toContain('border-radius: var(--radius-pill);');
    expect(css).not.toContain('margin-inline');
  });

  it('fields are 36px at the large size and pad their text like main', () => {
    const css = source('internal/controls.css').replace(/\s+/g, ' ');
    expect(css).toContain('--ctl-field-h: calc(var(--space-1) * 9);');
    expect(css).toContain('--ctl-field-pad: calc(var(--space-1) * 2.75);');
    expect(rule(source('Input.svelte'), '.control')).toContain('height: var(--ctl-field-h);');
    expect(rule(source('Input.svelte'), '.control')).toContain('padding: 0 var(--ctl-field-pad);');
    expect(rule(source('Textarea.svelte'), '.area')).toContain('min-height: var(--ctl-field-h);');
  });

  it('a select is raised at rest and swaps that edge for the ring', () => {
    for (const [file, name] of [
      ['SelectTrigger.svelte', '.trigger'],
      ['internal/NativeSelect.svelte', '.select']
    ]) {
      const css = source(file);
      expect(rule(css, name), file).toContain('box-shadow: var(--shadow-raised);');
      expect(rule(css, name), file).toContain('background-color: var(--bg-raised);');
      expect(rule(css, name), file).toContain('height: var(--ctl-field-h);');
      const focus = css.slice(css.indexOf(`${name}:focus-visible,`));
      expect(focus.slice(0, focus.indexOf('}')), file).toContain('box-shadow: none;');
      expect(focus.slice(0, focus.indexOf('{')), file).toContain('--error:focus-visible');
    }
  });

  it('the switch has a flat white knob with two shadows', () => {
    const css = source('Switch.svelte');
    const knob = rule(css, '.thumb');
    expect(knob).toContain('background: var(--on-solid);');
    expect(knob).toContain('box-shadow: 0 1px 2px rgb(0 0 0 / 0.2), 0 2px 6px rgb(0 0 0 / 0.1);');
    expect(css).not.toContain('--depth-knob');
    expect(rule(css, '.switch')).toContain('width: calc(var(--space-1) * 9);');
    expect(rule(css, '.switch')).toContain(
      'background-color: var(--switch-track, var(--neutral-5));'
    );
    expect(rule(css, '.switch')).toContain('box-shadow: var(--switch-well, none);');
    expect(rule(css, ".switch[aria-checked='true']")).toContain(
      'background-color: var(--green-7);'
    );
    expect(rule(css, ".switch[aria-checked='true']")).toContain(
      'box-shadow: var(--switch-well, none);'
    );
    expect(css).not.toContain('--green-10');
    const strong = css.slice(css.indexOf('html.contrast-high'));
    expect(strong).toContain('--switch-track: var(--control-well);');
    expect(css.slice(css.indexOf('prefers-contrast: more'))).toContain(
      '--switch-track: var(--control-well);'
    );
  });

  it('a keycap inside a button or a field is a flat tint with no edge', () => {
    const css = source('Kbd.svelte');
    expect(rule(css, '.kbd')).toContain('box-shadow: var(--shadow-raised);');
    for (const around of ['.ui-control', '.ui-textbox']) {
      const flat = rule(css, `:global(${around}) .kbd`);
      expect(flat).toContain('box-shadow: none;');
      expect(flat).toContain('background: color-mix(in oklab, currentColor 12%, transparent);');
    }
  });

  it("the segmented thumb and the checked mark carry main's depth", () => {
    const thumb = rule(source('SegmentedControl.svelte'), '.thumb');
    expect(thumb).toContain('box-shadow: 0 1px 2px rgb(0 0 0 / 0.1), 0 2px 6px rgb(0 0 0 / 0.04);');
    expect(rule(source('SegmentedControl.svelte'), '.seg')).not.toContain('--depth-recessed');
    for (const file of ['Checkbox.svelte', 'Radio.svelte']) {
      const css = source(file).replace(/\s+/g, ' ');
      const on = css.slice(
        css.indexOf(file === 'Radio.svelte' ? '.opt--on .dot {' : '.native--mixed {')
      );
      const mark = on.slice(0, on.indexOf('}'));
      expect(mark, file).toContain('background: var(--accent);');
      expect(mark, file).toContain(
        'box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--accent-10) 30%, transparent), inset 0 1px 0 color-mix(in oklab, var(--accent-contrast) 18%, transparent), 0 1px 2px color-mix(in oklab, var(--accent-10) 24%, transparent);'
      );
      expect(mark, file).not.toContain('--ring-open');
    }
    expect(rule(source('Checkbox.svelte'), '.native')).toContain('width: var(--space-4);');
  });

  it("disabled and loading controls dim the way main's did", () => {
    const flat = (file: string) => source(file).replace(/\s+/g, ' ');
    const button = source('Button.svelte');
    expect(rule(button, '.button:disabled')).toContain('opacity: 0.4;');
    expect(rule(button, '.button--loading:disabled')).toContain('opacity: 0.75;');
    expect(flat('internal/controls.css')).toContain(
      '.ui-textbox:disabled, .ui-textbox[data-disabled] { opacity: 0.5;'
    );
    expect(rule(source('SelectTrigger.svelte'), '.trigger:disabled')).toContain('opacity: 0.5;');
    expect(rule(source('internal/NativeSelect.svelte'), '.select:disabled')).toContain(
      'opacity: 0.5;'
    );
    const seg = source('SegmentedControl.svelte');
    expect(rule(seg, '.seg--disabled')).toContain('opacity: 0.5;');
    expect(flat('SegmentedControl.svelte')).toContain(
      ".seg:not(.seg--disabled) .opt:disabled, .opt[aria-disabled='true'] { opacity: 0.4; }"
    );
    expect(rule(source('ToggleRow.svelte'), '.row--disabled')).toContain(
      'opacity: var(--opacity-disabled);'
    );
    for (const file of [
      'Button.svelte',
      'internal/controls.css',
      'SelectTrigger.svelte',
      'internal/NativeSelect.svelte',
      'SegmentedControl.svelte',
      'ToggleRow.svelte'
    ]) {
      const all = flat(file);
      const strong = all.indexOf('html.contrast-high');
      expect(strong, file).toBeGreaterThan(0);
      expect(all.slice(strong), file).toContain('var(--text-faint)');
      const css = all.slice(0, strong);
      for (const rest of css.split('disabled').slice(1)) {
        const block = rest.slice(0, rest.indexOf('}'));
        expect(block, file).not.toContain('var(--neutral-2)');
        expect(block, file).not.toContain('var(--text-faint)');
      }
    }
  });

  it("the selected segment has main's weight and thumb, icons too", () => {
    const css = source('SegmentedControl.svelte');
    expect(rule(css, '.opt')).toContain('font-weight: var(--weight-medium);');
    const strong = css.indexOf('html.contrast-high');
    const rest = css.slice(0, strong);
    expect(rest).not.toContain('--weight-semibold');
    expect(rest).not.toContain('--neutral-solid');
    expect(rest).not.toContain('--on-solid');
    expect(css.slice(strong)).toContain('font-weight: var(--weight-semibold);');
    expect(css.slice(strong)).toContain('background: var(--neutral-solid);');
    expect(rule(css, '.thumb')).toContain('background: var(--bg-raised);');
  });

  it('a hovered field keeps its resting edge outside high contrast', () => {
    const css = source('internal/controls.css');
    const hover = css.slice(
      css.indexOf('.ui-textbox:hover'),
      css.indexOf('.ui-textbox:focus-visible')
    );
    expect(hover).toContain('inset 0 0 0 1px var(--ctl-edge-hover, var(--ctl-edge))');
    expect(hover).not.toContain('--ctl-edge-strong');
    expect(css.match(/--ctl-edge-hover: var\(--ctl-edge-strong\);/g)).toHaveLength(2);
  });

  it('small inputs and small full-width selects have an 8px corner', () => {
    expect(rule(source('Input.svelte'), '.control--sm')).toContain(
      '--ctl-radius: var(--radius-mark-sm);'
    );
    expect(rule(source('Textarea.svelte'), '.area--sm')).toContain(
      '--ctl-radius: var(--radius-mark-sm);'
    );
    expect(rule(source('SelectTrigger.svelte'), '.wrap--block > .trigger--sm')).toContain(
      '--ctl-radius: var(--radius-mark-sm);'
    );
    expect(source('internal/NativeSelect.svelte')).not.toContain('--radius-mark-sm');
  });

  it('fields and full-width selects are squircles, and only pills stay round', () => {
    const flat = (file: string) => source(file).replace(/\s+/g, ' ');
    expect(flat('internal/controls.css')).toContain(
      'border-radius: calc(var(--ctl-r) * var(--ctl-corner-scale, var(--corner-scale))); corner-shape: var(--ctl-corner, var(--corner));'
    );
    const squircle =
      'border-radius: calc(var(--radius-field) * var(--corner-scale)); corner-shape: var(--corner);';
    expect(rule(source('Textarea.svelte'), '.area')).toContain(squircle);
    const field =
      'border-radius: calc(var(--ctl-r) * var(--corner-scale)); corner-shape: var(--corner);';
    expect(rule(source('SelectTrigger.svelte'), '.wrap--block > .trigger')).toContain(field);
    expect(rule(source('internal/NativeSelect.svelte'), '.select')).toContain(field);
    expect(rule(source('SelectTrigger.svelte'), '.trigger')).toContain(
      'corner-shape: var(--corner-capsule);'
    );
  });
});

describe('number arrows with step="any"', () => {
  it.each([
    ['1.5', '', '', 1, '2.5'],
    ['0.1', '', '', 1, '1.1'],
    ['', '', '', 1, '1'],
    ['0.5', '0', '', -1, '0'],
    ['0', '0', '', -1, '0'],
    ['2.5', '', '3', 1, '3'],
    ['3', '', '3', 1, '3']
  ] as const)('%s within %s and %s by %i is %s', (value, min, max, dir, next) => {
    expect(stepFree({ value, min, max }, dir)).toBe(next);
  });
});
