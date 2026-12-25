<script lang="ts">
  import { Popover } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import DemoButton from '../DemoButton.svelte';

  const notes = Array.from({ length: 32 }, (_, i) => `Release ${40 - i} went out without errors`);

  const usage = `<script lang="ts">
  import { Popover } from '@orchardlabs/ui';
</${'script'}>

<Popover label="Share">
  {#snippet trigger(props)}
    <button type="button" {...props}>Share</button>
  {/snippet}
  {#snippet children({ close })}
    <p>Anyone with the link can see this page.</p>
    <button type="button" onclick={close}>Done</button>
  {/snippet}
</Popover>`;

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
</script>

<ComponentDoc
  title="Popover"
  description="A small panel beside its button, for a form or a bit of detail."
  {usage}
  {props}
>
  <StateGrid>
    <State label="With a form">
      <Popover label="Share">
        {#snippet trigger(attrs)}
          <DemoButton {...attrs}>Share</DemoButton>
        {/snippet}
        {#snippet children({ close })}
          <div class="grid w-64 gap-3 p-3">
            <label class="grid gap-1.5 text-callout text-muted">
              Email
              <input
                type="email"
                class="h-9 w-full rounded-control border border-edge bg-surface px-3 text-body text-fg"
              />
            </label>
            <div class="flex justify-end gap-2">
              <DemoButton onclick={close}>Cancel</DemoButton>
              <DemoButton primary onclick={close}>Invite</DemoButton>
            </div>
          </div>
        {/snippet}
      </Popover>
    </State>
    <State label="Above its button">
      <Popover label="Usage" placement="top-start">
        {#snippet trigger(attrs)}
          <DemoButton {...attrs}>Usage</DemoButton>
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
          <DemoButton {...attrs}>Release notes</DemoButton>
        {/snippet}
        {#snippet children()}
          <ul class="m-0 grid w-64 list-none gap-3 p-3 text-body text-fg">
            {#each notes as note (note)}<li>{note}</li>{/each}
          </ul>
        {/snippet}
      </Popover>
    </State>
  </StateGrid>
</ComponentDoc>
