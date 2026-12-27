<script lang="ts">
  import { CodeEditor, Field } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'value', type: 'string', default: "''", description: 'The text, bindable.' },
    { name: 'label', type: 'string', description: 'Name for screen readers.' },
    {
      name: 'syntax',
      type: 'SyntaxLanguage | null',
      default: 'null',
      description: 'Language to highlight.'
    },
    {
      name: 'readonly',
      type: 'boolean',
      default: 'false',
      description: 'Blocks changes but keeps selection.'
    },
    {
      name: 'error',
      type: 'boolean',
      default: 'false',
      description: 'Red edge. A Field with an error does the same.'
    },
    { name: 'minHeight', type: 'string', default: "'16rem'", description: 'Height to start at.' },
    { name: 'onsave', type: '() => void', description: 'Called on Ctrl+S or ⌘S.' }
  ];
  const keys = [
    { keys: ['Tab'], action: 'Indents.' },
    { keys: ['Esc', 'Tab'], action: 'Leaves the editor.' },
    { keys: ['Ctrl', 'S'], action: 'Saves.' }
  ];

  const config = `name: storefront\nreplicas: 3\nhealth:\n  path: /healthz\n  timeout: 5`;
  let text = $state(config);
  const long = Array.from(
    { length: 12 },
    (_, i) =>
      `export const route${i} = { path: '/api/v1/organizations/:organization/projects/:project/items/${i}', method: 'GET' };`
  ).join('\n');
</script>

<ComponentDoc
  title="Code editor"
  {props}
  {keys}
  guide={['Use it to edit a file or config.', 'Use it for one line.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Default"
      ><CodeEditor label="orchard.yaml" syntax="yaml" minHeight="8rem" bind:value={text} /></State
    >
    <State align="fill" label="Empty"><CodeEditor label="New file" minHeight="8rem" /></State>
    <State align="fill" label="Error"
      ><Field label="Config" error="Line 2: replicas needs a number."
        ><CodeEditor
          label="Config"
          syntax="yaml"
          minHeight="8rem"
          value={'name: storefront\nreplicas: three'}
        /></Field
      ></State
    >
    <State align="fill" label="Read only, while saving"
      ><CodeEditor
        label="orchard.yaml"
        syntax="yaml"
        minHeight="8rem"
        value={config}
        readonly
      /></State
    >
    <State align="fill" label="Long lines"
      ><div class="w-full" data-allow-clip>
        <CodeEditor label="server.ts" syntax="typescript" minHeight="8rem" value={long} />
      </div></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-72">
      <CodeEditor label="orchard.yaml" syntax="yaml" minHeight="7.5rem" value={config} />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-72">
      <CodeEditor label="App name" minHeight="2.75rem" value="storefront" />
    </div>{/snippet}
</ComponentDoc>
