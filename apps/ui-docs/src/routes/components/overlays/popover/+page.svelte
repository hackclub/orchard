<script lang="ts">
  import { Button, Field, Input, Popover } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import Panel from '$lib/Panel.svelte';

  const notes = Array.from({ length: 32 }, (_, i) => `Release ${40 - i} went out without errors`);

  const props = [
    {
      name: 'trigger',
      type: 'Snippet<[props, open]>',
      description: 'The button that opens it. Spread props on it and give it a label.'
    },
    { name: 'children', type: 'Snippet<[{ close }]>', description: 'What the panel holds.' },
    { name: 'label', type: 'string', description: 'Name read out for the panel.' },
    {
      name: 'open',
      type: 'boolean',
      default: 'false',
      description: 'Whether it is open. Bindable.'
    },
    {
      name: 'placement',
      type: 'Placement',
      default: 'bottom-start',
      description: 'Preferred side and alignment. It flips when there is no room.'
    },
    { name: 'sameWidth', type: 'boolean', default: 'false', description: 'Match the trigger.' }
  ];

  const keys = [
    { keys: ['Enter', 'Space'], action: 'Opens the popover from its button' },
    { keys: ['Esc'], action: 'Closes it and returns to the button' }
  ];
</script>

<ComponentDoc
  title="Popover"
  description="A small panel beside its button, for a form or a bit of detail."
  {props}
  guide={['Keep it to one short task.', 'Fit a whole settings page inside.']}
  {keys}
>
  <StateGrid>
    <State label="With a form">
      <Popover label="Share">
        {#snippet trigger(attrs)}
          <Button {...attrs}>Share</Button>
        {/snippet}
        {#snippet children({ close })}
          <div class="grid w-64 gap-3 p-3">
            <Field label="Email"><Input type="email" /></Field>
            <div class="flex justify-end gap-2">
              <Button onclick={close}>Cancel</Button>
              <Button variant="primary" onclick={close}>Invite</Button>
            </div>
          </div>
        {/snippet}
      </Popover>
    </State>
    <State label="Above its button">
      <Popover label="Usage" placement="top-start">
        {#snippet trigger(attrs)}
          <Button {...attrs}>Usage</Button>
        {/snippet}
        {#snippet children()}
          <p class="m-0 w-56 p-3 text-body text-fg">
            This month used 41 of 100 GB. It starts again on the first.
          </p>
        {/snippet}
      </Popover>
    </State>
    <State label="Long content scrolls">
      <Popover label="Release notes">
        {#snippet trigger(attrs)}
          <Button {...attrs}>Release notes</Button>
        {/snippet}
        {#snippet children()}
          <ul class="m-0 grid w-64 list-none gap-3 p-3 text-body text-fg">
            {#each notes as note (note)}<li>{note}</li>{/each}
          </ul>
        {/snippet}
      </Popover>
    </State>
  </StateGrid>

  {#snippet good()}
    <Panel width="15rem">
      <Field label="Email"><Input placeholder="ada@example.com" /></Field>
    </Panel>
  {/snippet}
  {#snippet bad()}
    <Panel width="15rem">
      <div class="grid gap-2.5">
        {#each ['Name', 'Email', 'Role', 'Team'] as label (label)}
          <Field {label}><Input size="sm" /></Field>
        {/each}
      </div>
    </Panel>
  {/snippet}
</ComponentDoc>
