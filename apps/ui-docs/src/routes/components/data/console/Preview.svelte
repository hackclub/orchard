<script lang="ts">
  import { Console, LogViewer } from '@orchardlabs/ui';
  import { NOW } from '../samples';

  const lines = [
    'GET /api/projects 200 14ms',
    'GET /healthz 200 31ms',
    'POST /api/votes 200 23ms'
  ].map((text, id) => ({ id, text, time: NOW - (3 - id) * 2600 }));
</script>

<div class="w-full">
  <Console tabs={[{ id: 'logs', label: 'Logs' }]} height="14rem">
    <LogViewer {lines} framed={false} height="100%" />
  </Console>
</div>
