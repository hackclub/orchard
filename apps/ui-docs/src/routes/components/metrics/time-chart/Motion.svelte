<script lang="ts">
  import { TimeChart } from '@orchardlabs/ui';
  import { bytes, HOUR_AGO, NOW, wave } from '../samples';

  let { turn }: { turn: number } = $props();

  const web = { id: 'web', label: 'web', points: wave(61, 420, 60, 1) };
  const worker = { id: 'worker', label: 'worker', points: wave(61, 210, 40, 4) };
  const series = $derived(turn % 2 ? [web] : [web, worker]);
</script>

<TimeChart {series} from={HOUR_AGO} to={NOW} label="Memory" format={bytes} height={168} />
