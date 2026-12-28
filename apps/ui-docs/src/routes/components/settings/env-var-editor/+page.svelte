<script lang="ts">
  import { untrack } from 'svelte';
  import { Button, EnvVarEditor, type EnvVarEditorRow, type EnvVarIssue } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'rows',
      type: 'EnvVarEditorRow[]',
      default: '[]',
      description: 'The variables, bindable. Each has a key, value and secret.'
    },
    {
      name: 'mode',
      type: "'grid' | 'raw'",
      default: "'grid'",
      description: 'Rows or a .env file, bindable.'
    },
    { name: 'raw', type: 'string', default: "''", description: 'The .env text, bindable.' },
    {
      name: 'secrets',
      type: 'boolean',
      default: 'false',
      description:
        'Adds a lock to each row and masks the secret ones. Without it every value is masked.'
    },
    {
      name: 'stored',
      type: 'ReadonlySet<string>',
      description: 'Keys saved as secrets. Their value is never shown.'
    },
    {
      name: 'issues',
      type: 'ReadonlyMap<string, EnvVarIssue[]>',
      description: 'Problems to mark beside a key.'
    },
    {
      name: 'reference',
      type: '(key: string) => string',
      description: 'Adds a button that copies a reference to the key.'
    },
    {
      name: 'confirmSecret',
      type: 'boolean',
      default: 'false',
      description: 'Asks before making a value secret.'
    },
    { name: 'minRows', type: 'number', default: '0', description: 'Rows that must stay.' },
    {
      name: 'stack',
      type: 'boolean',
      default: 'true',
      description: 'Puts the value under its name below 416px.'
    },
    {
      name: 'disabled',
      type: 'boolean',
      default: 'false',
      description: 'Blocks changes while saving.'
    },
    {
      name: 'accessory',
      type: 'Snippet<[EnvVarEditorRow, number]>',
      description: 'Drawn at the end of a value.'
    },
    {
      name: 'tokenized',
      type: '(row: EnvVarEditorRow) => boolean',
      description: 'Rows whose value the accessory draws.'
    },
    { name: 'addon', type: 'Snippet', description: 'Drawn beside Add variable.' },
    { name: 'onedit', type: '() => void', description: 'Called on every change.' }
  ];
  const keys = [
    { keys: ['Tab'], action: 'Moves through keys, values and row buttons.' },
    { keys: ['Ctrl', 'V'], action: 'Pasting .env lines fills a row for each.' },
    { keys: ['Esc'], action: 'Keeps the saved secret while replacing it.' }
  ];

  let rows = $state<EnvVarEditorRow[]>([
    { key: 'PORT', value: '8080', secret: false },
    { key: 'API_TOKEN', value: 'demo-token', secret: true }
  ]);
  let saved = $state<EnvVarEditorRow[]>([
    { key: 'DATABASE_URL', value: '', secret: true },
    { key: 'NODE_ENV', value: 'production', secret: false }
  ]);
  const stored = new Set(['DATABASE_URL']);
  let wrong = $state<EnvVarEditorRow[]>([
    { key: '2FAST', value: 'yes', secret: false },
    { key: 'PORT', value: '8080', secret: false }
  ]);
  const issues = new Map<string, EnvVarIssue[]>([
    ['2FAST', [{ tone: 'error', text: 'Start the name with a letter or underscore.' }]],
    ['PORT', [{ tone: 'warning', text: 'The platform sets PORT too. This value wins.' }]]
  ]);
  let locked = $state<EnvVarEditorRow[]>([
    { key: 'PORT', value: '8080', secret: false },
    { key: 'API_TOKEN', value: 'demo-token', secret: true }
  ]);
  let plain = $state<EnvVarEditorRow[]>([
    { key: 'REGION', value: 'eu-west-1' },
    { key: 'LOG_LEVEL', value: 'info' }
  ]);
  let shared = $state<EnvVarEditorRow[]>([
    { key: 'REGION', value: 'eu-west-1', secret: false },
    { key: 'SMTP_PASSWORD', value: 'demo-password', secret: true }
  ]);
  let long = $state<EnvVarEditorRow[]>([
    {
      key: 'NEXT_PUBLIC_FEATURE_FLAG_DEFAULTS_FOR_NEW_ORGANIZATIONS',
      value:
        'https://flags.example.com/v2/environments/production/defaults.json?include=organizations,projects',
      secret: false
    }
  ]);
  const staging = $state<EnvVarEditorRow[]>([
    { key: 'API_TOKEN', value: 'demo-token', secret: true },
    { key: 'SMTP_PASSWORD', value: 'demo-password', secret: true },
    { key: 'REGION', value: 'eu-west-1', secret: false }
  ]);
  const production = $state<EnvVarEditorRow[]>([
    { key: 'API_TOKEN', value: 'live-token', secret: true },
    { key: 'DATABASE_PASSWORD', value: 'demo-password', secret: true },
    { key: 'LOG_LEVEL', value: 'info', secret: false }
  ]);
  let live = $state(false);
  let loaded = $state<EnvVarEditorRow[]>(untrack(() => staging));
  function load() {
    live = !live;
    loaded = live ? production : staging;
  }
  let rebuilt = $state<EnvVarEditorRow[]>([
    { key: 'API_TOKEN', value: 'demo-token', secret: true },
    { key: '', value: '', secret: false }
  ]);
  let goodRows = $state<EnvVarEditorRow[]>([
    { key: 'PASSWORD', value: 'demo-password', secret: true }
  ]);
  let badRows = $state<EnvVarEditorRow[]>([
    { key: 'PASSWORD', value: 'demo-password', secret: false }
  ]);
</script>

<ComponentDoc
  title="Env var editor"
  {props}
  {keys}
  guide={['Mark tokens and passwords as secret.', 'Leave a password readable.']}
>
  <StateGrid columns={1}>
    <State align="fill" label="Secrets masked"><EnvVarEditor secrets bind:rows /></State>
    <State align="fill" label="Saved secret, hidden"
      ><EnvVarEditor secrets rows={saved} {stored} /></State
    >
    <State align="fill" label="Error and warning"
      ><EnvVarEditor secrets rows={wrong} {issues} /></State
    >
    <State align="fill" label="Disabled, while saving"
      ><EnvVarEditor secrets rows={locked} disabled /></State
    >
    <State align="fill" label="Every value masked"><EnvVarEditor rows={plain} /></State>
    <State align="fill" label="As a .env file"
      ><EnvVarEditor mode="raw" raw={'PORT=8080\nNODE_ENV=production'} /></State
    >
    <State align="fill" label="Asks before making secret, copies references"
      ><EnvVarEditor
        secrets
        confirmSecret
        rows={shared}
        reference={(key) => `$\{{shared.${key}}}`}
      /></State
    >
    <State align="fill" label="Loads another set, masked again"
      ><div class="grid w-full gap-3">
        <EnvVarEditor secrets bind:rows={loaded} />
        <div><Button onclick={load}>Load {live ? 'staging' : 'production'}</Button></div>
      </div></State
    >
    <State align="fill" label="Rows rebuilt by the page on each change"
      ><EnvVarEditor
        secrets
        bind:rows={rebuilt}
        onedit={() => (rebuilt = rebuilt.map((row) => ({ ...row })))}
      /></State
    >
    <State align="fill" label="Long values"
      ><div class="w-full" data-allow-clip><EnvVarEditor secrets rows={long} /></div></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full"><EnvVarEditor secrets rows={goodRows} /></div>{/snippet}
  {#snippet bad()}<div class="w-full"><EnvVarEditor secrets rows={badRows} /></div>{/snippet}
</ComponentDoc>
