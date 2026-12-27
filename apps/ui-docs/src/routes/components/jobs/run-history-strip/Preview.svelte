<script lang="ts">
  import { RunHistoryStrip } from '@orchardlabs/ui';
  import { marks } from '../demo';
</script>

<RunHistoryStrip runs={marks(['succeeded', 'succeeded', 'failed', 'succeeded', 'succeeded'])} />
