<script lang="ts">
  import Bone from './Bone.svelte';

  let {
    rows = 4,
    icon = false,
    quiet = false
  }: { rows?: number; icon?: boolean; quiet?: boolean } = $props();

  const WIDTHS = ['56%', '38%', '64%', '46%', '30%', '52%'];
</script>

<div class="rows" role="presentation">
  {#if !quiet}<span class="spoken" role="status">Loading</span>{/if}
  {#each { length: rows } as _, i (i)}
    <div class="row">
      {#if icon}
        <Bone
          width="var(--space-4)"
          height="var(--space-4)"
          radius="var(--radius-mark)"
          shape="round"
          class="shrink-0"
        />
      {/if}
      <Bone
        width={WIDTHS[i % WIDTHS.length]}
        height="0.625rem"
        radius="var(--radius-pill)"
        shape="round"
      />
    </div>
  {/each}
</div>

<style>
  .rows {
    display: flex;
    flex-direction: column;
    width: 100%;
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--float-item-gap, var(--gap-row));
    height: var(--float-item-h, var(--row-menu));
    padding-inline: var(--float-item-px, var(--space-3));
  }
  .spoken {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
