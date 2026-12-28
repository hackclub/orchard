<script lang="ts">
  import { tick, untrack, type Component } from 'svelte';
  import { page } from '$app/state';
  import Block from './Block.svelte';
  import Frame from './Frame.svelte';
  import type { Moving } from './examples';
  import { act, enter } from './replay';

  let {
    title,
    component: Demo,
    code,
    moving: Motion
  }: { title: string; component: Component; code: string; moving?: Moving } = $props();

  const preview = $derived(title === 'Preview');
  let turn = $state(0);
  let copy = $state(0);

  async function replay(stage: HTMLElement) {
    if (Motion) {
      turn += 1;
      return;
    }
    if (act(stage, page.url.pathname)) return;
    copy += 1;
    await tick();
    enter(stage, page.url.pathname);
  }

  const key = untrack(() => (preview ? `preview:${page.url.pathname}` : undefined));
</script>

<Block title={preview ? undefined : title} label={title}>
  <Frame
    {code}
    label={title}
    stage={preview}
    centred
    carry={key}
    onreplay={preview ? replay : undefined}
  >
    {#if Motion}<Motion {turn} />{:else}{#key copy}<Demo />{/key}{/if}
  </Frame>
</Block>
