<script lang="ts">
  import { Button, EmptyState } from '@orchardlabs/ui';
  import { CalendarClock } from 'lucide-svelte';
</script>

<EmptyState title="No jobs" description="Jobs you schedule show up here.">
  {#snippet icon()}<CalendarClock size={24} />{/snippet}
  <Button variant="primary">Schedule job</Button>
</EmptyState>
