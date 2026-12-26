<script lang="ts">
  import { Button, IconButton, Tooltip } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Copy, RotateCcw, Search, Trash2 } from 'lucide-svelte';

  const props = [
    { name: 'text', type: 'string', description: 'What it says. Keep it to a few words.' },
    {
      name: 'shortcut',
      type: 'string',
      description: 'Keys shown after the text. mod is ⌘ on a Mac, Ctrl elsewhere.'
    },
    {
      name: 'placement',
      type: 'Placement',
      default: 'top',
      description: 'Preferred side. It flips when there is no room.'
    },
    {
      name: 'delay',
      type: 'number',
      default: '450',
      description: 'Milliseconds of hover before it shows. Focus shows it at once.'
    },
    { name: 'children', type: 'Snippet', description: 'The control it describes.' }
  ];

  const keys = [
    { keys: ['Tab'], action: 'Shows the tooltip with focus' },
    { keys: ['Esc'], action: 'Hides the tooltip' }
  ];
</script>

<ComponentDoc
  title="Tooltip"
  description="Names an icon button on hover and focus. Escape hides it."
  {props}
  guide={['Name what the button does.', 'Hide something people must read.']}
  {keys}
>
  <StateGrid>
    <State label="Icon button">
      <Tooltip text="Copy link">
        <Button aria-label="Copy link" icon={Copy} />
      </Tooltip>
    </State>
    <State label="With a shortcut">
      <Tooltip text="Search" shortcut="mod+k">
        <Button aria-label="Search" icon={Search} />
      </Tooltip>
    </State>
    <State label="Below, no delay">
      <Tooltip text="Restart" placement="bottom" delay={0}>
        <Button aria-label="Restart" icon={RotateCcw} />
      </Tooltip>
    </State>
    <State label="Long text wraps">
      <Tooltip text="Turns on again when the build that is running now has finished">
        <Button>Why is this off?</Button>
      </Tooltip>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="grid justify-items-center gap-2">
      <p class="rounded-control bg-fg px-2.5 py-1.5 text-callout text-[var(--bg-app)]">Copy link</p>
      <IconButton variant="secondary" icon={Copy} label="Copy link" />
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="grid justify-items-center gap-2">
      <p class="max-w-56 rounded-control bg-fg px-2.5 py-1.5 text-callout text-[var(--bg-app)]">
        Deleting removes every backup and stops the site for good
      </p>
      <IconButton variant="secondary" icon={Trash2} label="Delete" />
    </div>
  {/snippet}
</ComponentDoc>
