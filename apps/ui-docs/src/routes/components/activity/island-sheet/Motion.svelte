<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { IslandPill, IslandSheet, StatusDot } from '@orchardlabs/ui';
  import { META } from '../pill';
  import SheetFace from '../SheetFace.svelte';

  let { turn }: { turn: number } = $props();

  let open = $state(true);
  let pill = $state<HTMLButtonElement>();
  let sheet = $state<IslandSheet>();
  let born = $state(false);

  $effect(() => {
    if (!turn) return;
    untrack(async () => {
      born = true;
      open = false;
      await tick();
      open = true;
    });
  });
</script>

<div class="relative h-44 w-full max-w-72">
  {#if born || !open}
    <IslandPill
      bind:element={pill}
      expanded={open}
      label="web-1, ready"
      onclick={() => ((born = true), (open = true))}
    >
      <StatusDot meta={META.ok} size={8} />
      <span class="text-callout text-fg">web-1</span>
      <span class="ml-auto text-caption text-muted">318 MB</span>
    </IslandPill>
  {/if}
  {#if open}
    <IslandSheet
      bind:this={sheet}
      origin={born ? pill : null}
      label="web-1"
      onclose={() => (open = false)}
    >
      <SheetFace
        onclose={() => {
          if (born) sheet?.close();
          else open = false;
        }}
      />
    </IslandSheet>
  {/if}
</div>
