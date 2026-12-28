<script lang="ts">
  import { Button, Field, Stepper } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'value', type: 'number', default: '1', description: 'The number, bindable.' },
    { name: 'min', type: 'number', default: '1', description: 'Lowest value.' },
    { name: 'max', type: 'number', default: '99', description: 'Highest value.' },
    { name: 'step', type: 'number', default: '1', description: 'Size of one press.' },
    { name: 'suffix', type: 'string', description: 'Unit shown after the number.' },
    { name: 'size', type: "'sm' | 'md'", default: "'md'", description: '28px or 32px high.' },
    {
      name: 'shape',
      type: "'rounded' | 'capsule'",
      default: "'rounded'",
      description: 'Both draw the same corners. Leave it out in new code.'
    },
    {
      name: 'label',
      type: 'string',
      description: 'Name for screen readers when there is no Field.'
    },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    {
      name: 'onchange',
      type: '(value: number) => void',
      description: 'Called once per step, and once after typing on Enter or blur.'
    }
  ];
  const keys = [
    { keys: ['↑'], action: 'Adds one step.' },
    { keys: ['↓'], action: 'Takes one step away.' },
    { keys: ['Enter'], action: 'Applies a typed number.' },
    { keys: ['Tab'], action: 'Moves to the number, then the buttons.' }
  ];

  let replicas = $state(3);
  let saved = $state(3);
  let changes = $state(0);
</script>

<ComponentDoc
  title="Stepper"
  {props}
  {keys}
  guide={['Use it for a small count.', 'Use it where people would press 100 times.']}
>
  <StateGrid columns={2}>
    <State align="start" label="Default"
      ><Stepper label="Replicas" bind:value={replicas} max={10} /></State
    >
    <State align="start" label="Small"
      ><Stepper label="Workers" size="sm" value={2} max={8} /></State
    >
    <State align="start" label="Capsule"
      ><Stepper label="Colors" size="sm" shape="capsule" value={3} max={5} /></State
    >
    <State align="start" label="With unit"
      ><Stepper label="Retention" value={14} max={90} suffix="days" /></State
    >
    <State align="start" label="At the lowest value"
      ><Stepper label="Standbys" min={0} value={0} max={3} /></State
    >
    <State align="start" label="Disabled, while saving"
      ><Stepper label="Replicas" value={3} max={10} disabled /></State
    >
    <State align="fill" label="Error"
      ><Field label="Replicas" error="Your plan allows 4 replicas."
        ><Stepper value={6} max={10} /></Field
      ></State
    >
    <State align="start" label="Reports each change"
      ><div class="flex flex-col gap-2">
        <Stepper label="Instances" bind:value={saved} max={10} onchange={() => changes++} />
        <span class="text-footnote text-muted"
          >{changes} {changes === 1 ? 'change' : 'changes'}</span
        >
        <Button size="sm" onclick={() => (saved = 3)}>Reset to 3</Button>
      </div></State
    >
    <State align="start" label="Long value"
      ><Stepper
        label="Requests"
        value={12500000}
        step={100000}
        max={99000000}
        suffix="requests a month"
      /></State
    >
  </StateGrid>

  {#snippet good()}<Stepper label="Replicas" value={3} max={10} />{/snippet}
  {#snippet bad()}<Stepper label="Port" value={8080} max={65535} />{/snippet}
</ComponentDoc>
