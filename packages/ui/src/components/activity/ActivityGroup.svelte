<script lang="ts">
  import type { ActivityGroupProps } from './types';

  let { label = undefined, class: className = '', children }: ActivityGroupProps = $props();
</script>

<section class="ui-agroup {className}" aria-label={label}>
  {#if label}<h3 class="ui-agroup-label">{label}</h3>{/if}
  <div class="ui-agroup-list" role="list">{@render children()}</div>
</section>

<style>
  .ui-agroup {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .ui-agroup-label {
    font-size: var(--text-callout);
    font-weight: var(--weight-medium);
    color: var(--text-muted);
    text-box: trim-both cap alphabetic;
  }
  .ui-agroup-list {
    display: flex;
    flex-direction: column;
  }
</style>
