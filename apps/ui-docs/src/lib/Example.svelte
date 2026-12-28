<script lang="ts">
  import { untrack, type Component } from 'svelte';
  import { page } from '$app/state';
  import Block from './Block.svelte';
  import Frame from './Frame.svelte';

  let {
    title,
    component: Demo,
    code
  }: { title: string; component: Component; code: string } = $props();

  const preview = $derived(title === 'Preview');
  const key = untrack(() => (preview ? `preview:${page.url.pathname}` : undefined));
</script>

<Block title={preview ? undefined : title} label={title}>
  <Frame {code} label={title} stage={preview} centred carry={key}><Demo /></Frame>
</Block>
