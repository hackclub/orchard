<script lang="ts">
  import { LogViewer } from '@orchardlabs/ui';
  import { makeLogs } from '../samples';

  const lines = makeLogs(18);
</script>

<LogViewer {lines} height="13rem" filename="storefront" />
