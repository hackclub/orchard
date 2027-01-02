<script lang="ts">
  import type { SettingsListProps } from './types';

  let { label = undefined, children }: SettingsListProps = $props();
</script>

<div class="settings" data-settings-list role="group" aria-label={label}>
  {@render children()}
</div>

<style>
  .settings {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    min-width: 0;
    margin-block: calc(var(--space-3) * -1);
  }
  .settings > :global(*) {
    min-height: var(--row-list-lg);
    padding-block: var(--space-3);
  }
  .settings > :global(* + *) {
    box-shadow: inset 0 1px 0 var(--border-default);
  }
  .settings > :global([data-settings-group]) {
    min-height: 0;
    margin-block: 0;
    padding-block: 0;
  }
  .settings > :global([data-settings-group]) {
    display: flex;
    flex-direction: column;
  }
  .settings > :global([data-settings-group]) > :global(*) {
    min-height: var(--row-list-lg);
    padding-block: var(--space-3);
  }
  .settings > :global([data-settings-group]) > :global(* + *) {
    box-shadow: inset 0 1px 0 var(--border-default);
  }
</style>
