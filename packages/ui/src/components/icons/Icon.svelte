<script lang="ts">
  import { boxText, ICON_PX, iconBox, iconStroke, iconWeight, type IconProps } from './icon';

  let {
    icon,
    text = undefined,
    weight = undefined,
    box = undefined,
    size = undefined,
    strokeWidth = undefined,
    inline = false,
    class: className = '',
    ...rest
  }: IconProps = $props();

  const Mark = $derived(icon);
  const held = iconBox();
  const room = $derived(box ?? (text || size !== undefined ? undefined : held?.()));
  const style = $derived(room === undefined ? text : boxText(room));
  const heft = $derived(iconWeight(weight));
  const stroke = $derived(strokeWidth ?? iconStroke(heft));
  const named = $derived(!!(rest['aria-label'] || rest['aria-labelledby']));
  const classes = $derived(
    [
      'ui-icon',
      strokeWidth === undefined
        ? `ui-icon--${heft === 'display' ? 'heavy' : heft}`
        : 'ui-icon--drawn',
      size === undefined && 'ui-icon--fit',
      size === undefined && style && `ui-icon--${style}`,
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
  size={size ?? ICON_PX[style ?? 'body']}
  strokeWidth={stroke}
  style={`--icon-stroke: ${stroke}px;${rest.style ? ` ${rest.style}` : ''}`}
  class={classes}
/>

<style>
  @layer base {
    :global(.ui-icon) {
      --icon-text: 1em;
      flex-shrink: 0;
      stroke-width: var(--icon-stroke, 2px);
    }

    @supports (width: round(nearest, 3px, 2px)) {
      :global(.ui-icon--fit) {
        --icon-size: round(nearest, calc(var(--icon-text) * 1.15), 2px);
        width: var(--icon-size);
        height: var(--icon-size);
      }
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
  }
</style>
