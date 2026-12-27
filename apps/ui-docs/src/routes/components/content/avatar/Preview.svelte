<script lang="ts">
  import { Avatar } from '@orchardlabs/ui';

  const people = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Katherine Johnson'];
</script>

<div class="flex -space-x-1">
  {#each people as name (name)}
    <Avatar user={{ name }} size={40} alt={name} class="ring-2 ring-[var(--bg-surface)]" />
  {/each}
</div>
