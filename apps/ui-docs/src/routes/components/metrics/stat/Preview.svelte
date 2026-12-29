<script lang="ts">
  import { Stat } from '@orchardlabs/ui';
  import { count, HOUR, NOW, requests } from '../samples';

  const [home] = requests();
  const points = home.points.filter(({ x }) => x >= NOW - 6 * HOUR);
  const previous = home.points.filter(({ x }) => x < NOW - 6 * HOUR);
</script>

<div class="w-64">
  <Stat
    label="Requests"
    {points}
    {previous}
    compareLabel="previous 6 hours"
    format={count}
    aggregate="sum"
    better="up"
  />
</div>
