<script lang="ts">
  import { group } from '../../motion/index';
  import type { SettingsListProps } from './types';

  const ROWS =
    '[data-settings-list] > :not([data-settings-group], [data-group-plate]), [data-settings-list] > [data-settings-group] > *';

  let { label = undefined, children }: SettingsListProps = $props();
</script>

<div
  class="settings"
  data-settings-list
  role="group"
  aria-label={label}
  {@attach group('plate', { rows: ROWS })}
>
  {@render children()}
</div>

<style>
  .settings {
    --row-inset: calc(var(--settings-pad, var(--card-pad)) - var(--space-1));
    --row-r: max(var(--radius-floor), var(--section-r, var(--radius-card)) - var(--space-1));
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    min-width: 0;
    margin: calc(var(--row-inset) * -1);
  }
  .settings:not(:first-child),
  :global(header + *) > .settings:first-child,
  :global(header + * > :first-child) > .settings:first-child,
  :global(header + * > [data-shape] > .real) > .settings:first-child,
  :global(header + * > :first-child > [data-shape] > .real) > .settings:first-child,
  :global(header + * > [data-shape] > .real > :first-child) > .settings:first-child {
    margin-top: calc(var(--space-1) * -1);
  }
  .settings:not(:last-child) {
    margin-bottom: calc(var(--space-1) * -1);
  }
  .settings > :global(:not([data-settings-group], [data-group-plate])),
  .settings > :global([data-settings-group] > *) {
    position: relative;
    min-height: var(--row-list-lg);
    padding: var(--space-3) var(--row-inset);
    border-radius: var(--row-r);
    corner-shape: var(--corner-capsule);
  }
  .settings > :global(:not([data-settings-group], [data-group-plate]))::after,
  .settings > :global([data-settings-group] > *)::after {
    content: '';
    position: absolute;
    inset: 0 calc(var(--space-1) * -1) auto;
    z-index: auto;
    height: 1px;
    border-radius: 0;
    background: var(--border-default);
    box-shadow: none;
    opacity: 0;
    transition: opacity var(--fade-out) var(--curve-in);
    pointer-events: none;
  }
  .settings > :global([data-settings-group]) {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .settings > :global(:not([data-group-plate]) + :not([data-settings-group]))::after,
  .settings > :global([data-settings-group] > * + *)::after,
  .settings > :global(:not([data-group-plate]) + [data-settings-group] > :first-child)::after {
    opacity: 1;
  }
  @media (hover: hover) and (pointer: fine) {
    .settings > :global(:hover:not([data-settings-group]))::after,
    .settings > :global(:hover:not([data-settings-group]) + *)::after,
    .settings > :global([data-settings-group] > :hover)::after,
    .settings > :global([data-settings-group] > :hover + *)::after {
      opacity: 0;
    }
  }
</style>
