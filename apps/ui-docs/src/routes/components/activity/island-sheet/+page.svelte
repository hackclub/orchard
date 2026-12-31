<script lang="ts">
  import { IslandPill, IslandSheet, StatusDot, type IslandTone } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { LONG } from '../demo';
  import { META } from '../pill';
  import SheetFace from '../SheetFace.svelte';

  const TONES: IslandTone[] = ['ok', 'warn', 'bad'];
  const NAMES = { ok: 'web-1', warn: 'web-2', bad: 'web-3' };

  let open = $state(false);
  let pill = $state<HTMLButtonElement>();
  let sheet = $state<IslandSheet>();

  const props = [
    {
      name: 'origin',
      type: 'HTMLElement | null',
      default: 'null',
      description: 'The pill it grows from. Focus returns there.'
    },
    {
      name: 'tone',
      type: "'ok' | 'warn' | 'bad'",
      default: "'ok'",
      description: 'Same as the pill.'
    },
    { name: 'label', type: 'string', description: 'Name read out for the sheet.' },
    { name: 'onclose', type: '() => void', description: 'Runs once it has shrunk back.' },
    { name: 'close', type: '() => void', description: 'Call it on the instance to shrink back.' },
    { name: 'children', type: 'Snippet', description: 'The details and their buttons.' }
  ];
  const keys = [{ keys: ['Esc'], action: 'Shrinks the sheet back into its pill' }];
</script>

<ComponentDoc
  title="Island sheet"
  truncates
  {props}
  {keys}
  guide={['Fill the widget the pill sits in.', 'Open one over the whole page.']}
>
  <StateGrid columns={2}>
    {#each TONES as tone (tone)}
      <State label={tone} align="fill">
        <div class="relative h-42">
          <IslandSheet {tone} label={NAMES[tone]} onclose={() => {}}
            ><SheetFace name={NAMES[tone]} {tone} /></IslandSheet
          >
        </div>
      </State>
    {/each}
    <State label="Long text" align="fill">
      <div class="relative h-42">
        <IslandSheet label={LONG} onclose={() => {}}><SheetFace name={LONG} /></IslandSheet>
      </div>
    </State>
    <State label="Live, click the pill" align="fill">
      <div class="relative h-42">
        <IslandPill
          bind:element={pill}
          expanded={open}
          label="web-1, ready"
          onclick={() => (open = true)}
        >
          <StatusDot meta={META.ok} size={8} />
          <span class="text-callout text-fg">web-1</span>
          <span class="ml-auto text-caption text-muted">318 MB</span>
        </IslandPill>
        {#if open}
          <IslandSheet bind:this={sheet} origin={pill} label="web-1" onclose={() => (open = false)}
            ><SheetFace onclose={() => sheet?.close()} /></IslandSheet
          >
        {/if}
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="relative h-42 w-full max-w-72">
      <IslandSheet label="Good" onclose={() => {}}><SheetFace /></IslandSheet>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="relative h-42 w-full">
      <p class="text-callout text-muted">Settings</p>
      <IslandSheet label="Bad" onclose={() => {}}><SheetFace /></IslandSheet>
    </div>
  {/snippet}
</ComponentDoc>
