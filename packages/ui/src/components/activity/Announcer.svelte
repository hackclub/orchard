<script lang="ts">
  import { untrack } from 'svelte';
  import { announce } from './phase';
  import type { Announcement, Announced } from './types';

  let { events }: { events: Announcement[] } = $props();

  let said = $state.raw<Announced[]>([]);
  let count = 0;

  $effect(() => {
    const now = events;
    untrack(() => {
      said = announce(said, now, () => ++count);
    });
  });
</script>

{#snippet region(role: 'status' | 'alert')}
  <div class="said" {role} aria-atomic="false">
    {#each said.filter(({ urgent }) => urgent === (role === 'alert')) as { key, text } (key)}
      <p>{text}</p>
    {/each}
  </div>
{/snippet}

{@render region('status')}
{@render region('alert')}

<style>
  .said {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    visibility: visible;
    white-space: nowrap;
  }
  .said p {
    margin: 0;
  }
</style>
