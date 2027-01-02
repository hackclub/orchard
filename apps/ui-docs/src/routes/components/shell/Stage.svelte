<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    width = 1200,
    height = 720,
    tall = height,
    ring = true,
    framed = false,
    children
  }: {
    width?: number;
    height?: number;
    tall?: number;
    ring?: boolean;
    framed?: boolean;
    children: Snippet;
  } = $props();
</script>

<div class="room" style:--w="{width}px" style:--wide-h="{height}px" style:--tall-h="{tall}px">
  <div
    class={['stage bg-app', framed ? 'rounded-sheet' : 'rounded-card', ring && 'shadow-(--elev-1)']}
    data-framed={framed ? '' : undefined}
    data-stage
    data-allow-clip
  >
    <div class="screen bg-app">
      {@render children()}
    </div>
  </div>
</div>

<style>
  .room {
    --stage-h: var(--wide-h);
    --stage-w: min(var(--w), 100vw);
    width: 100%;
    min-width: 0;
    container-type: inline-size;
  }
  .stage {
    --zoom: min(1, tan(atan2(100cqw, var(--stage-w))));
    position: relative;
    height: calc(var(--stage-h) * var(--zoom));
    overflow: hidden;
  }
  .screen {
    --screen-h: var(--stage-h);
    --screen-radius: calc(var(--radius-card) / var(--zoom));
    position: absolute;
    top: 0;
    left: 0;
    width: max(var(--stage-w), 100cqw);
    height: var(--stage-h);
    overflow: hidden;
    transform: scale(var(--zoom));
    --focus-ring-width: round(up, calc(2px / var(--zoom)), 1px);
    --focus-ring-offset: calc(2px / var(--zoom));
    transform-origin: 0 0;
  }
  .stage[data-framed] .screen {
    --screen-radius: calc(var(--radius-sheet) / var(--zoom));
  }
  @media (width < 40rem) {
    .room {
      --stage-h: var(--tall-h);
      --page-gutter: var(--space-8);
    }
  }
</style>
