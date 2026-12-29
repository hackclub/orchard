<script lang="ts">
  import { Sparkline } from '@orchardlabs/ui';
  import { NOW, DAY } from '../samples';

  const values = [320, 440, 380, 560, 620, 480, 700, 820, 760, 940];
  const day = (index: number) =>
    new Date(NOW - (values.length - 1 - index) * DAY).toLocaleDateString('en', {
      weekday: 'short',
      day: 'numeric'
    });
</script>

<div class="w-64">
  <Sparkline
    {values}
    height={40}
    tone="accent"
    interactive
    delta
    better="up"
    markers={['min', 'max']}
    label="Visitors by day"
    format={(value) => value.toLocaleString('en')}
    formatIndex={day}
  />
</div>
