<script lang="ts">
  import type { LogLine } from '@orchardlabs/ui/components/data/types.ts';
  import { Button, LogViewer } from '@orchardlabs/ui';
  import { makeLogs } from '../samples';

  let lines = $state.raw<LogLine[]>(makeLogs(40));
  let live = $state(false);

  $effect(() => {
    if (!live) return;
    const timer = setInterval(() => {
      const id = lines.length;
      const text = `GET /api/orders 200 in ${8 + ((id * 13) % 90)} ms`;
      lines = [...lines, { id, text, time: Date.now(), level: 'info', source: 'web' }];
    }, 400);
    return () => clearInterval(timer);
  });
</script>

<div class="grid grid-cols-1 gap-4">
  <LogViewer {lines} height="16rem" />
  <div><Button onclick={() => (live = !live)}>{live ? 'Stop' : 'Start logging'}</Button></div>
</div>
