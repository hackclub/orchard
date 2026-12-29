<script lang="ts">
  import { DeltaChip } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'value', type: 'number | null', description: 'The number now.' },
    {
      name: 'previous',
      type: 'number | null',
      description: 'The number before. Nothing shows without it.'
    },
    {
      name: 'better',
      type: "'up' | 'down' | 'neither'",
      default: "'neither'",
      description: 'Which way is good.'
    },
    {
      name: 'label',
      type: 'string',
      description: 'What it is measured against, read aloud and shown on hover.'
    },
    {
      name: 'format',
      type: '(value: number) => string',
      default: 'String',
      description: 'Writes the change when the number before was zero.'
    },
    {
      name: 'size',
      type: "'sm' | 'md'",
      default: "'md'",
      description: 'sm sits beside a small sparkline.'
    }
  ];
</script>

<ComponentDoc
  title="Delta chip"
  {props}
  guide={['Set which way is good.', 'Turn more errors green.']}
>
  <StateGrid columns={3}>
    <State align="center" label="Better">
      <DeltaChip value={940} previous={760} better="up" label="last week" />
    </State>
    <State align="center" label="Worse">
      <DeltaChip value={940} previous={760} better="down" label="last week" />
    </State>
    <State align="center" label="No judgement">
      <DeltaChip value={700} previous={760} label="last week" />
    </State>
    <State align="center" label="No change">
      <DeltaChip value={760} previous={760} better="up" />
    </State>
    <State align="center" label="From zero">
      <DeltaChip value={14} previous={0} better="down" />
    </State>
    <State align="center" label="Small">
      <DeltaChip value={940} previous={760} better="up" size="sm" />
    </State>
  </StateGrid>
  {#snippet good()}
    <DeltaChip value={14} previous={9} better="down" label="last week" />
  {/snippet}
  {#snippet bad()}
    <DeltaChip value={14} previous={9} better="up" label="last week" />
  {/snippet}
</ComponentDoc>
