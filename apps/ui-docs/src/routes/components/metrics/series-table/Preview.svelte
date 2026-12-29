<script lang="ts">
  import { SERIES_COLORS, SeriesTable } from '@orchardlabs/ui';
  import { bytes } from '../samples';

  const rows = [
    {
      id: 'web',
      label: 'web',
      color: SERIES_COLORS[0],
      avg: 419,
      min: 340,
      max: 513,
      value: 423,
      share: 0.62
    },
    {
      id: 'worker',
      label: 'worker',
      color: SERIES_COLORS[1],
      avg: 211,
      min: 160,
      max: 265,
      value: 212,
      share: 0.29
    },
    {
      id: 'cron',
      label: 'cron',
      color: SERIES_COLORS[2],
      avg: 62,
      min: 48,
      max: 90,
      value: 58,
      share: 0.09
    }
  ];
</script>

<SeriesTable {rows} format={bytes} label="Memory by process" class="w-full" />
