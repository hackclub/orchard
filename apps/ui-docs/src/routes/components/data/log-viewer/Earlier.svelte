<script lang="ts">
  import { LogViewer } from '@orchardlabs/ui';
  import { makeLogs } from '../samples';

  const PAGE = 60;
  const stored = makeLogs(240);

  let loaded = $state(PAGE);
  let loading = $state(false);

  async function loadEarlier() {
    loading = true;
    await new Promise((done) => setTimeout(done, 600));
    loaded = Math.min(stored.length, loaded + PAGE);
    loading = false;
  }
</script>

<LogViewer
  lines={stored.slice(-loaded)}
  onloadearlier={loadEarlier}
  loadingEarlier={loading}
  atStart={loaded === stored.length}
  caption="From the last hour"
  height="16rem"
/>
