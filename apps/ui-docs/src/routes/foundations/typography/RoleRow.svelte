<script lang="ts">
  import type { TypeRole } from '@orchardlabs/ui/tokens/type';
  import Row from './Row.svelte';

  let { role, density }: { role: TypeRole; density: 'regular' | 'compact' } = $props();

  let detail = $state('\u00a0');

  const measure = (el: HTMLElement) => {
    void density;
    const { fontSize, lineHeight, fontWeight, letterSpacing } = getComputedStyle(el);
    const size = parseFloat(fontSize);
    const track = Math.round(((parseFloat(letterSpacing) || 0) / size) * 1000) / 1000;
    detail = [
      `${size}/${parseFloat(lineHeight)}`,
      fontWeight,
      ...(track ? [`${track}em`] : [])
    ].join(', ');
  };
</script>

<Row name={role.name} {detail}>
  <span data-density={density}>
    <span
      data-role={role.step}
      style:font-size="var(--text-{role.step})"
      style:line-height="var(--lh-{role.step})"
      style:letter-spacing="var(--track-{role.step})"
      style:font-weight="var(--wt-{role.step})"
      style:font-feature-settings={role.features && `var(--font-features-${role.features})`}
      style:--rond="var(--rond-{role.rond})"
      {@attach measure}>{role.sample}</span
    >
  </span>
</Row>
