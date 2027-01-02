<script lang="ts">
  import { Button, Ring } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'value', type: 'number | null', description: 'null means not measured.' },
    { name: 'max', type: 'number', default: '100', description: 'The value of a full ring.' },
    {
      name: 'tone',
      type: "'accent' | 'neutral' | 'success' | 'warning' | 'error' | 'auto'",
      default: "'neutral'",
      description: 'auto turns amber at 80% and red at 90%.'
    },
    { name: 'label', type: 'string', description: 'What is measured, beside the ring.' },
    {
      name: 'labelHidden',
      type: 'boolean',
      default: 'false',
      description: 'Keeps the label for screen readers only.'
    },
    { name: 'detail', type: 'string', description: 'The amounts, under the label.' },
    { name: 'size', type: 'number', default: '48', description: 'In pixels.' },
    { name: 'thickness', type: 'number', description: 'In pixels. Follows the size.' },
    {
      name: 'showValue',
      type: 'boolean',
      default: 'true',
      description: 'The percentage inside, from 40 pixels up.'
    },
    { name: 'children', type: 'Snippet', description: 'Replaces the percentage.' }
  ];

  let used = $state(35);
</script>

<ComponentDoc
  title="Ring"
  {props}
  guide={['Use it for a share of a whole.', 'Compare several of them. Use a capacity list.']}
>
  <StateGrid>
    <State label="Accent"
      ><Ring value={38} tone="accent" label="Memory" detail="3.1 of 8 GB" /></State
    >
    <State label="Neutral"><Ring value={38} label="Memory" /></State>
    <State label="Success"><Ring value={100} tone="success" label="Setup" detail="5 of 5" /></State>
    <State label="Auto, 84%"
      ><Ring value={84} tone="auto" label="Storage" detail="42 of 50 GB" /></State
    >
    <State label="Auto, 96%"
      ><Ring value={96} tone="auto" label="Storage" detail="48 of 50 GB" /></State
    >
    <State label="Over the limit">
      <Ring value={112} tone="auto" label="Requests" detail="112k of 100k" />
    </State>
    <State label="Zero"><Ring value={0} label="Builds" detail="0 of 20" /></State>
    <State label="Not measured"><Ring value={null} label="Memory" /></State>
    <State label="Changes">
      <div class="flex items-center gap-4">
        <Ring value={used} label="Usage" labelHidden />
        <Button size="sm" onclick={() => (used = used >= 90 ? 10 : used + 25)}>Add 25%</Button>
      </div>
    </State>
    <State label="Warning"
      ><Ring value={70} tone="warning" label="Quota" detail="7 of 10 seats" /></State
    >
    <State label="Error"><Ring value={45} tone="error" label="Failed" detail="9 of 20" /></State>
    <State label="Long label">
      <div class="w-48">
        <Ring
          value={62}
          label="Persistent volume claim for the orders database"
          detail="31.4 of 50 GB, 18.6 GB left"
        />
      </div>
    </State>
    <State label="Own content">
      <Ring value={3} max={5} size={64} tone="accent" label="Steps" labelHidden>3/5</Ring>
    </State>
    <State label="Without a value"><Ring value={62} showValue={false} label="Memory" /></State>
    <State label="Sizes">
      <div class="flex flex-wrap items-center gap-4">
        {#each [24, 32, 48, 64, 80] as size (size)}
          <Ring value={42} {size} tone="accent" label="Memory" labelHidden />
        {/each}
      </div>
    </State>
    <State label="Thick">
      <Ring value={62} size={64} thickness={10} label="Memory" labelHidden />
    </State>
    <State label="Small"><Ring value={62} size={20} label="Memory" /></State>
    <State label="Large"><Ring value={62} size={96} label="Memory" labelHidden /></State>
  </StateGrid>

  {#snippet good()}
    <Ring value={62} label="Storage" detail="31 of 50 GB" />
  {/snippet}
  {#snippet bad()}
    <div class="flex flex-wrap justify-center gap-4">
      {#each [62, 58, 65, 60] as value (value)}<Ring {value} label="Pod" labelHidden />{/each}
    </div>
  {/snippet}
</ComponentDoc>
