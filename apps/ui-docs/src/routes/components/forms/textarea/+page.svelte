<script lang="ts">
  import { Field, Textarea } from '@orchardlabs/ui';
  import ComponentDoc from '$lib/ComponentDoc.svelte';
  import State from '$lib/State.svelte';
  import StateGrid from '$lib/StateGrid.svelte';
  import { show } from '../pseudo';

  const note = 'Storefront for the spring sale.';
  const long =
    'Serves the storefront, the invoice pages customers open from email, and the export that finance downloads at the end of each month. Restart the worker after changing the timezone.';

  const usage = `<script lang="ts">
  import { Field, Textarea } from '@orchardlabs/ui';

  let notes = $state('');
</${'script'}>

<Field label="Notes">
  <Textarea bind:value={notes} maxlength={280} counter autoGrow />
</Field>`;

  const props = [
    { name: 'value', type: 'string | null', default: "''", description: 'Bindable.' },
    { name: 'rows', type: 'number', default: '3', description: 'Starting height in lines.' },
    { name: 'autoGrow', type: 'boolean', default: 'false', description: 'Grows with its text.' },
    {
      name: 'maxRows',
      type: 'number',
      default: '12',
      description: 'Where autoGrow stops and scrolling starts.'
    },
    { name: 'maxlength', type: 'number', description: 'Longest text allowed.' },
    {
      name: 'counter',
      type: 'boolean',
      default: 'false',
      description: 'Shows the length. Needs maxlength.'
    },
    { name: 'error', type: 'boolean', default: 'false', description: 'Marks the value invalid.' },
    { name: 'mono', type: 'boolean', default: 'false', description: 'Monospace text.' },
    { name: 'size', type: "'md' | 'lg'", default: "'md'", description: 'Text size and padding.' },
    { name: 'label', type: 'string', description: 'Accessible name when there is no Field.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks typing.' },
    { name: 'tooltip', type: 'string', description: 'Tooltip on hover and focus.' }
  ];
</script>

<ComponentDoc title="Textarea" description="Text over several lines." {usage} {props}>
  <StateGrid>
    <State label="Empty"
      ><Textarea label="Notes" placeholder="What this app does" class="w-full" /></State
    >
    <State label="Filled"><Textarea label="Notes" value={note} class="w-full" /></State>
    <State label="Hover">
      <div class="w-full" {@attach show('hover', '.area')}>
        <Textarea label="Notes" value={note} />
      </div>
    </State>
    <State label="Focus">
      <div class="w-full" {@attach show('focus', '.area')}>
        <Textarea label="Notes" value={note} />
      </div>
    </State>
    <State label="Disabled"><Textarea label="Notes" value={note} disabled class="w-full" /></State>
    <State label="Invalid, in a Field with an error">
      <Field label="Notes" error="Write at least 10 characters" class="w-full">
        <Textarea value="Shop" />
      </Field>
    </State>
    <State label="Counter">
      <Textarea label="Notes" value={note} maxlength={280} counter class="w-full" />
    </State>
    <State label="Counter near the limit">
      <Textarea label="Notes" value={note} maxlength={32} counter class="w-full" />
    </State>
    <State label="Grows with its text">
      <Textarea label="Notes" value={long} rows={1} autoGrow class="w-full" />
    </State>
    <State label="Monospace">
      <Textarea label="Environment" value={'NODE_ENV=production\nPORT=8080'} mono class="w-full" />
    </State>
    <State label="Large"><Textarea size="lg" label="Notes" value={note} class="w-full" /></State>
    <State label="Long label">
      <Field
        label="What should someone know before they restart this app during the monthly export?"
        class="w-full"
      >
        <Textarea value={long} />
      </Field>
    </State>
  </StateGrid>
</ComponentDoc>
