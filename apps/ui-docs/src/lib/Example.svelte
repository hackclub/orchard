<script lang="ts">
  import type { Component } from 'svelte';
  import Block from './Block.svelte';
  import Frame from './Frame.svelte';

  let {
    title,
    component: Demo,
    code
  }: { title: string; component: Component; code: string } = $props();
</script>

<Block title={title === 'Preview' ? undefined : title} label={title}>
  <Frame {code} label={title}><Demo /></Frame>
</Block>
