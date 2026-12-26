<script lang="ts">
  import { Spinner } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const usage = `<script>
  import { Spinner } from '@orchardlabs/ui';
${'</'}script>

<Spinner label="Loading logs" />

<button aria-busy="true"><Spinner size={14} /> Saving</button>`;

  const props = [
    { name: 'size', type: 'number', default: '16', description: 'Width and height in pixels.' },
    {
      name: 'label',
      type: 'string',
      description: 'Announced to screen readers. Leave out when text sits beside it.'
    }
  ];
</script>

<ComponentDoc
  title="Spinner"
  description="Work is running and its length is unknown. Takes the colour of the text around it."
  {usage}
  {props}
>
  <StateGrid>
    {#each [12, 16, 24, 32] as size (size)}
      <State label="{size} px"><Spinner {size} label="Loading, {size} px" /></State>
    {/each}
    <State label="beside text">
      <span class="inline-flex items-center gap-2 text-body text-fg"
        ><Spinner size={14} />Saving</span
      >
    </State>
    <State label="inherits colour">
      <span class="flex gap-4">
        <span class="text-muted"><Spinner label="Loading, muted" /></span>
        <span class="text-link"><Spinner label="Loading, link colour" /></span>
      </span>
    </State>
  </StateGrid>
</ComponentDoc>
