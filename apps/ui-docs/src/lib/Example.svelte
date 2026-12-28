<script lang="ts">
  import { tick, untrack, type Component } from 'svelte';
  import { page } from '$app/state';
  import Block from './Block.svelte';
  import Frame from './Frame.svelte';
  import { enter, replay } from './replay';

  let {
    title,
    component: Demo,
    code,
    replay: Scene
  }: {
    title: string;
    component: Component;
    code: string;
    replay?: Component<{ run: number }>;
  } = $props();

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

  const key = untrack(() => (preview ? `preview:${page.url.pathname}` : undefined));

  let run = $state(0);
  let playing = false;

  async function again(stage: HTMLElement) {
    if (Scene) {
      run += 1;
      await tick();
      enter(stage);
      return;
    }
    if (playing) return;
    playing = true;
    await tick();
    await replay(stage).finally(() => (playing = false));
  }
</script>

<Block title={preview ? undefined : title} label={title}>
  <Frame
    {code}
    label={title}
    stage={preview}
    centred
    carry={key}
    onreplay={preview ? again : undefined}
  >
    {#if Scene && run}<Scene {run} />{:else}<Demo />{/if}
  </Frame>
</Block>
