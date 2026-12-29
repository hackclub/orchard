<script lang="ts">
  import { RangePicker } from '@orchardlabs/ui';
  import { HOUR, NOW } from '../samples';

  let range = $state<string | null>('6h');
</script>

<RangePicker bind:value={range} from={NOW - 6 * HOUR} to={NOW} />
