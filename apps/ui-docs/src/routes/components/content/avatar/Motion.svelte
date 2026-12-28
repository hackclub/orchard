<script lang="ts">
  import { Avatar } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const people = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Katherine Johnson'];
  const picture =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#2f7d4f"/><circle cx="20" cy="16" r="7" fill="#f4d35e"/></svg>'
    );
</script>

<div class="flex -space-x-1">
  {#each people as name, i (name)}
    <Avatar
      user={{ name, imageUrl: turn % 2 && i === 0 ? `${picture}#${turn}` : undefined }}
      size={40}
      alt={name}
      class="ring-2 ring-[var(--bg-surface)]"
    />
  {/each}
</div>
