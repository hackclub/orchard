<script lang="ts">
  import type { Attachment } from 'svelte/attachments';
  import Track from '../content/Track.svelte';
  import { clock, phaseColor, phaseShares, phaseTime } from './phase';
  import type { ActivityPhase } from './types';

  let {
    phases,
    now,
    running = true,
    failed = false,
    progress = undefined,
    chosen = null,
    enter = () => {}
  }: {
    phases: ActivityPhase[];
    now: number;
    running?: boolean;
    failed?: boolean;
    progress?: number | null;
    chosen?: string | null;
    enter?: Attachment<HTMLElement>;
  } = $props();

  const timed = $derived(phases.map((phase) => ({ phase, ms: phaseTime(phase, now) })));
  const shares = $derived(
    phaseShares(
      timed.map(({ ms }) => ms),
      progress ?? 1
    )
  );
  const parts = $derived(
    timed.map(({ phase }, i) => ({
      id: phase.id,
      share: shares[i],
      color: partColor(phase, i === phases.length - 1),
      working: running && (phase.live ?? i === phases.length - 1)
    }))
  );

  function partColor(phase: ActivityPhase, last: boolean) {
    const color =
      failed && last ? 'var(--phase-error, var(--progress-error))' : phaseColor(phase.tone);
    return chosen !== null && chosen !== phase.id
      ? `color-mix(in oklab, ${color} 45%, transparent)`
      : color;
  }
</script>

{#if phases.length}
  <span
    class="bar"
    role="img"
    aria-label={timed.map(({ phase, ms }) => `${phase.label} ${clock(ms)}`).join(', ')}
    {@attach enter}
  >
    <Track {parts} unknown={running && progress === null} />
  </span>
{/if}

<style>
  .bar {
    display: block;
  }
</style>
