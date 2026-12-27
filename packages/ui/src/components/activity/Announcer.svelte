<script lang="ts">
  import { untrack } from 'svelte';
  import type { Announcement } from './types';

  let { events }: { events: Announcement[] } = $props();

  let said = $state.raw<(Announcement & { key: number })[]>([]);
  let count = 0;

  $effect(() => {
    const now = events;
    untrack(() => {
      const same = (a: Announcement, b: Announcement) => a.id === b.id && a.state === b.state;
      const kept = said.filter((old) => now.some((event) => same(event, old)));
      const fresh = now.filter((event) => !kept.some((old) => same(event, old)));
      if (!fresh.length && kept.length === said.length) return;
      said = [...kept, ...fresh.map((event) => ({ ...event, key: ++count }))];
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
