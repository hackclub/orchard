<script lang="ts">
  import type { SettingsColumnsProps } from './types';

  let { rail, wide = false, children }: SettingsColumnsProps = $props();
</script>

<div class="frame">
  <div class="columns" class:columns--wide={wide}>
    <div class="aside">{@render rail()}</div>
    <div class="main">{@render children()}</div>
  </div>
</div>

<style>
  .frame {
    container: settings / inline-size;
    min-width: 0;
  }
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-card);
    align-items: start;
  }
  .aside,
  .main {
    min-width: 0;
  }
  .main {
    display: flex;
    flex-direction: column;
    gap: var(--gap-card);
  }
  @container settings (width >= 44rem) {
    .columns {
      grid-template-columns: 13rem minmax(0, 48rem);
      gap: var(--gap-group);
    }
    .columns--wide {
      grid-template-columns: 13rem minmax(0, 1fr);
    }
    .aside {
      align-self: stretch;
    }
  }
</style>
