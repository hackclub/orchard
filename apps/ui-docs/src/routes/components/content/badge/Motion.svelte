<script lang="ts">
  import { Badge } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const TONES = ['neutral', 'accent', 'success', 'warning'] as const;
  const tone = (at: number) => TONES[(at + turn) % TONES.length];
</script>

<div class="flex flex-wrap justify-center gap-2">
  {#each ['Free', 'Pro', 'Paid', 'Trial ends soon'] as text, i (text)}
    <Badge tone={tone(i)}>{text}</Badge>
  {/each}
</div>
