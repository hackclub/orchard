import { parse } from 'svelte/compiler';

export const RULES = {
  color: 'use ColorPicker or ColorField',
  date: 'use Input type="date"',
  'datetime-local': 'use Input type="datetime-local"',
  time: 'use Input type="datetime-local"',
  month: 'use Input type="date"',
  week: 'use Input type="date"',
  range: 'use Slider or AmountSlider',
  file: 'use FilePicker',
  number: 'use Input type="number" or Stepper',
  image: 'use Button or IconButton',
  checkbox: 'use Checkbox, Switch or CheckList',
  radio: 'use Radio or SegmentedControl',
  select: 'use Select or Dropdown',
  datalist: 'use Combobox',
  progress: 'use Progress',
  meter: 'use Progress or Ring',
  details: 'use Disclosure',
  title: 'use the tip attachment or the tooltip prop',
  alert: 'use a toast or Alert',
  confirm: 'use ConfirmDialog',
  prompt: 'use a Dialog with an Input',
  label: 'use Field; a label around a picker closes it on every click inside',
  scrollbar: 'set --scroll-thumb; base.css draws the scrollbar'
};

export const WRAPPERS = {
  'packages/ui/src/components/forms/Checkbox.svelte': ['checkbox'],
  'packages/ui/src/components/forms/Radio.svelte': ['radio'],
  'packages/ui/src/components/forms/Select.svelte': ['select'],
  'packages/ui/src/components/forms/internal/NativeSelect.svelte': ['select'],
  'packages/ui/src/components/forms/internal/DatePanel.svelte': ['time'],
  'packages/ui/src/components/forms/FilePicker.svelte': ['file'],
  'packages/ui/src/components/settings/AmountSlider.svelte': ['range'],
  'packages/ui/src/components/settings/Stepper.svelte': ['number'],
  'packages/ui/src/tokens/base.css': ['scrollbar']
};

const ELEMENTS = ['select', 'datalist', 'progress', 'meter', 'details'];
const INPUTS = [
  'color',
  'date',
  'datetime-local',
  'time',
  'month',
  'week',
  'range',
  'file',
  'number',
  'image',
  'checkbox',
  'radio'
];
const TEXT_INPUT_ONLY = [
  'color',
  'time',
  'month',
  'week',
  'range',
  'file',
  'image',
  'checkbox',
  'radio'
];
const DIALOGS = ['alert', 'confirm', 'prompt'];
const PASSES_TITLE = [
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
];

function* nodes(node) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) yield* nodes(item);
    return;
  }
  if (typeof node.type === 'string') yield node;
  for (const [key, value] of Object.entries(node)) {
    if (key !== 'metadata' && key !== 'parent') yield* nodes(value);
  }
}

function words(value) {
  if (value === true || value == null) return [];
  const found = [];
  for (const node of nodes(value)) {
    if (node.type === 'Text') found.push(node.data);
    if (node.type === 'Literal' && typeof node.value === 'string') found.push(node.value);
  }
  return found;
}

function named(attributes, name) {
  return attributes.find(
    (each) =>
      (each.type === 'Attribute' || each.type === 'BindDirective') &&
      each.name.toLowerCase() === name
  );
}

function spreadsTitle(node) {
  return node.attributes.some(
    (each) =>
      each.type === 'SpreadAttribute' &&
      each.expression.type === 'ObjectExpression' &&
      each.expression.properties.some((one) => (one.key?.name ?? one.key?.value) === 'title')
  );
}

function declared(ast) {
  const names = new Set();
  const take = (pattern) => {
    if (!pattern) return;
    if (pattern.type === 'Identifier') names.add(pattern.name);
    if (pattern.type === 'ObjectPattern') pattern.properties.forEach((one) => take(one.value));
    if (pattern.type === 'AssignmentPattern') take(pattern.left);
  };
  for (const node of nodes(ast)) {
    if (node.type === 'FunctionDeclaration') take(node.id);
    if (node.type === 'VariableDeclarator') take(node.id);
    if (node.type === 'ImportSpecifier' || node.type === 'ImportDefaultSpecifier') take(node.local);
    if (node.params) node.params.forEach(take);
  }
  return names;
}

function markup(node, add) {
  const title = named(node.attributes, 'title');
  if (node.type === 'Component') {
    if (PASSES_TITLE.includes(node.name) && title) add('title', title);
    if (node.name !== 'Input') return;
    const type = named(node.attributes, 'type');
    for (const word of words(type?.value)) if (TEXT_INPUT_ONLY.includes(word)) add(word, node);
    return;
  }
  const tag =
    node.type === 'SvelteElement'
      ? words(node.tag)
      : node.type === 'RegularElement'
        ? [node.name]
        : [];
  for (const name of tag) if (ELEMENTS.includes(name)) add(name, node);
  if (!tag.includes('iframe') && (title || spreadsTitle(node))) add('title', title ?? node);
  if (tag.includes('label'))
    for (const child of nodes(node.fragment)) if (opensPicker(child)) add('label', child);
  if (!tag.includes('input')) return;
  const type = named(node.attributes, 'type');
  for (const word of words(type?.value)) if (INPUTS.includes(word)) add(word, node);
}

function opensPicker(node) {
  if (node.type !== 'Component') return false;
  if (['ColorPicker', 'ColorField'].includes(node.name)) return true;
  if (node.name !== 'Input') return false;
  const type = named(node.attributes, 'type');
  return words(type?.value).some((word) => ['date', 'datetime-local'].includes(word));
}

function script(node, locals, add) {
  if (node.type === 'CallExpression') {
    const { callee } = node;
    if (callee.type === 'Identifier' && DIALOGS.includes(callee.name) && !locals.has(callee.name))
      add(callee.name, node);
    if (callee.type !== 'MemberExpression') return;
    const name = callee.property.name;
    if (DIALOGS.includes(name) && ['window', 'globalThis', 'self'].includes(callee.object.name))
      add(name, node);
    if (name === 'setAttribute' && node.arguments[0]?.value === 'title') add('title', node);
  }
  if (
    node.type === 'AssignmentExpression' &&
    node.left.type === 'MemberExpression' &&
    node.left.property.name === 'title' &&
    node.left.object.type === 'Identifier' &&
    /^(el|elem|element|node|button|target)$/.test(node.left.object.name)
  )
    add('title', node);
}

const blank = (text) => text.replace(/[^\n]/g, ' ');

function styles(css, start, add) {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, blank);
  for (const match of plain.matchAll(/scrollbar-(?:width|color)\s*:\s*([^;}]+)/g))
    if (match[1].trim() !== 'none') add('scrollbar', { start: start + match.index });
  for (const match of plain.matchAll(/::-webkit-scrollbar[^{]*\{([^}]*)\}/g))
    if (!/display:\s*none/.test(match[1])) add('scrollbar', { start: start + match.index });
}

export function scan(source, file) {
  const allowed = WRAPPERS[file] ?? [];
  const found = [];
  const add = (kind, node, shift = 0) => {
    if (allowed.includes(kind)) return;
    const line = source.slice(0, Math.max(0, node.start - shift)).split('\n').length;
    if (!found.some((one) => one.kind === kind && one.line === line)) found.push({ kind, line });
  };
  if (file.endsWith('.css')) {
    styles(source, 0, add);
    return found;
  }
  const open = '<script lang="ts">';
  const shift = file.endsWith('.ts') ? open.length : 0;
  const text = shift ? `${open}${source.replaceAll('</script', '<_script')}</script>` : source;
  const ast = parse(text, { modern: true, filename: 'scan.svelte' });
  const locals = declared(ast);
  for (const node of nodes(ast)) {
    if (['RegularElement', 'SvelteElement', 'Component'].includes(node.type)) markup(node, add);
    else script(node, locals, (kind, at) => add(kind, at, shift));
  }
  if (ast.css) styles(ast.css.content.styles, ast.css.content.start, add);
  return found;
}
