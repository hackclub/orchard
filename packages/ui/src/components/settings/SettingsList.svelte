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
  @property --row-line {
    syntax: '<color>';
    inherits: false;
    initial-value: transparent;
  }
  .settings {
    --row-inset: calc(var(--settings-pad, var(--card-pad)) - var(--space-1));
    --row-r: calc(
      max(var(--radius-floor), var(--section-r, var(--radius-card)) - var(--space-1)) *
        var(--corner-scale)
    );
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    min-width: 0;
    margin: calc(var(--row-inset) * -1);
  }
  .settings:not(:first-child),
  :global(header + *) > .settings:first-child,
  :global(header + * > :first-child) > .settings:first-child {
    margin-top: calc(var(--space-1) * -1);
  }
  .settings:not(:last-child) {
    margin-bottom: calc(var(--space-1) * -1);
  }
  .settings > :global(:not([data-settings-group], [data-group-plate])),
  .settings > :global([data-settings-group] > *) {
    --row-line: transparent;
    min-height: var(--row-list-lg);
    padding: var(--space-3) var(--row-inset);
    border-radius: var(--row-r);
    corner-shape: var(--corner);
    background-image: linear-gradient(var(--row-line), var(--row-line));
    background-position: var(--row-inset) 0;
    background-size: 100% 1px;
    background-repeat: no-repeat;
    background-clip: border-box;
    transition: --row-line var(--fade-out) var(--curve-in);
  }
  .settings > :global([data-settings-group]) {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .settings > :global(:not([data-group-plate]) + :not([data-settings-group])),
  .settings > :global([data-settings-group] > * + *),
  .settings > :global(:not([data-group-plate]) + [data-settings-group] > :first-child) {
    --row-line: var(--border-default);
  }
  @media (hover: hover) and (pointer: fine) {
    .settings > :global(:hover:not([data-settings-group])),
    .settings > :global(:hover:not([data-settings-group]) + *),
    .settings > :global([data-settings-group] > :hover),
    .settings > :global([data-settings-group] > :hover + *) {
      --row-line: transparent;
    }
  }
</style>
