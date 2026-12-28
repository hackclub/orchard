<script lang="ts">
  import { tick, untrack, type Component } from 'svelte';
  import { page } from '$app/state';
  import Block from './Block.svelte';
  import Frame from './Frame.svelte';
  import type { Moving } from './examples';
  import { replay } from './replay';

  let {
    title,
    component: Demo,
    code,
    moving: Motion
  }: { title: string; component: Component; code: string; moving?: Moving } = $props();

  const preview = $derived(title === 'Preview');
  const key = untrack(() => (preview ? `preview:${page.url.pathname}` : undefined));

  let sheet = $state<HTMLElement>();
  let demo = $state<{ replay?: () => void }>();
  let turn = $state(0);
  let run = $state(0);

  const HOLD = 1500;
  let held: ReturnType<typeof setTimeout> | undefined;

  function hold(box: HTMLElement) {
    clearTimeout(held);
    box.style.minHeight = `${box.offsetHeight}px`;
    held = setTimeout(() => (box.style.minHeight = ''), HOLD);
  }

  function again() {
    if (demo?.replay) return demo.replay();
    if (Motion) {
      turn += 1;
      return;
    }
    if (!sheet) return;
    const box = sheet;
    replay(box, page.url.pathname, async () => {
      hold(box);
      run += 1;
      await tick();
    });
  }
</script>

<Block title={preview ? undefined : title} label={title}>
  <Frame
    {code}
    label={title}
    stage={preview}
    centred
    carry={key}
    bind:sheet
    onreplay={preview ? again : undefined}
  >
    {#if Motion}<Motion bind:this={demo} {turn} />{:else}{#key run}<Demo />{/key}{/if}
  </Frame>
</Block>
