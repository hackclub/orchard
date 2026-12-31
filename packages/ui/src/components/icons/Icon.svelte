<script lang="ts">
  import { ICON_PX, iconStroke, iconWeight, type IconProps } from './icon';

  let {
    icon,
    text = undefined,
    weight = undefined,
    size = undefined,
    inline = false,
    class: className = '',
    ...rest
  }: IconProps = $props();

  const Mark = $derived(icon);
  const heft = $derived(iconWeight(text, weight));
  const named = $derived(!!(rest['aria-label'] || rest['aria-labelledby']));
  const classes = $derived(
    [
      'ui-icon',
      `ui-icon--${heft === 'display' ? 'heavy' : heft}`,
      size === undefined && 'ui-icon--fit',
      size === undefined && text && `ui-icon--${text}`,
      inline && 'ui-icon--inline',
      className
    ]
      .filter(Boolean)
      .join(' ')
  );
</script>

<Mark
  role={named ? 'img' : undefined}
  aria-hidden={named ? undefined : 'true'}
  {...rest}
  size={size ?? ICON_PX[text ?? 'body']}
  strokeWidth={iconStroke(heft)}
  class={classes}
/>

<style>
  @layer base {
    :global(.ui-icon) {
      --icon-text: 1em;
      --icon-weight: var(--weight-regular);
      flex-shrink: 0;
      stroke-width: calc(2px + (var(--icon-weight) - 450) * 0.0025px);
    }

    :global(.ui-icon--fit) {
      --icon-size: round(nearest, calc(var(--icon-text) * 1.15), 2px);
      width: var(--icon-size);
      height: var(--icon-size);
    }

    :global(.ui-icon--inline) {
      display: inline-block;
      vertical-align: calc((1cap - var(--icon-size, 1em)) / 2);
    }

    :global(.ui-icon--micro) {
      --icon-text: var(--text-micro);
    }

    :global(.ui-icon--caption) {
      --icon-text: var(--text-caption);
    }

    :global(.ui-icon--footnote) {
      --icon-text: var(--text-footnote);
    }

    :global(.ui-icon--callout) {
      --icon-text: var(--text-callout);
    }

    :global(.ui-icon--body) {
      --icon-text: var(--text-body);
    }

    :global(.ui-icon--headline) {
      --icon-text: var(--text-headline);
    }

    :global(.ui-icon--title-3) {
      --icon-text: var(--text-title-3);
    }

    :global(.ui-icon--title-2) {
      --icon-text: var(--text-title-2);
    }

    :global(.ui-icon--title-1) {
      --icon-text: var(--text-title-1);
    }

    :global(.ui-icon--display) {
      --icon-text: var(--text-display);
    }

    :global(.ui-icon--hero) {
      --icon-text: var(--text-hero);
    }

    :global(.ui-icon--medium) {
      --icon-weight: var(--weight-medium);
    }

    :global(.ui-icon--semibold) {
      --icon-weight: var(--weight-semibold);
    }

    :global(.ui-icon--heavy) {
      --icon-weight: var(--weight-display);
    }
  }
</style>
