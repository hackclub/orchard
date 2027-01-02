<script lang="ts">
  import { Button, IconButton, Tooltip } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { Copy, History, RotateCcw, ScrollText, Search, Trash2, Upload } from 'lucide-svelte';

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
      default: '500',
      description:
        'Milliseconds of hover before it shows. Focus shows it at once, and so does moving on from another tooltip.'
    },
    {
      name: 'pinned',
      type: 'boolean',
      default: 'false',
      description:
        'Keeps it shown without hover or focus, for a tour or an example like the one above.'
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
    <State label="In a row, the next one shows at once">
      <div class="flex gap-[var(--gap-related)]">
        <Tooltip text="Redeploy">
          <Button aria-label="Redeploy" icon={Upload} />
        </Tooltip>
        <Tooltip text="Roll back">
          <Button aria-label="Roll back" icon={History} />
        </Tooltip>
        <Tooltip text="View logs" shortcut="mod+l">
          <Button aria-label="View logs" icon={ScrollText} />
        </Tooltip>
      </div>
    </State>
    <State label="Each side">
      <div class="flex flex-wrap justify-center gap-[var(--gap-related)]">
        <Tooltip text="Shown above" placement="top">
          <Button>Top</Button>
        </Tooltip>
        <Tooltip text="Shown on the right" placement="right">
          <Button>Right</Button>
        </Tooltip>
        <Tooltip text="Shown below" placement="bottom">
          <Button>Bottom</Button>
        </Tooltip>
        <Tooltip text="Shown on the left" placement="left">
          <Button>Left</Button>
        </Tooltip>
      </div>
    </State>
    <State label="Long text with a shortcut">
      <Tooltip text="Promotes the last build that passed its checks" shortcut="mod+shift+p">
        <Button>Promote</Button>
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
      <p
        class="m-0 rounded-control-sm bg-[var(--ink)] px-2 py-[calc(var(--space-1)*1.25)] text-caption font-medium text-[var(--bg-app)] shadow-[var(--shadow-floating)]"
      >
        Copy link
      </p>
      <IconButton variant="secondary" icon={Copy} label="Copy link" />
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="grid justify-items-center gap-2">
      <p
        class="m-0 max-w-56 rounded-control-sm bg-[var(--ink)] px-2 py-[calc(var(--space-1)*1.25)] text-caption font-medium text-[var(--bg-app)] shadow-[var(--shadow-floating)]"
      >
        Deleting removes every backup and stops the site for good
      </p>
      <IconButton variant="secondary" icon={Trash2} label="Delete" />
    </div>
  {/snippet}
</ComponentDoc>
