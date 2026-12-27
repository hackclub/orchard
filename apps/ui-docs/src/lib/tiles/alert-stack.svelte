<script lang="ts">
  import { AlertStack, type StackAlert } from '@orchardlabs/ui';

  const alerts: StackAlert[] = [
    { id: 'memory', tone: 'error', title: 'Crashing' },
    { id: 'storage', tone: 'warning', title: 'Storage almost full' },
    { id: 'version', tone: 'info', title: 'Update available' }
  ];
</script>

<div class="w-full"><AlertStack open {alerts} /></div>
