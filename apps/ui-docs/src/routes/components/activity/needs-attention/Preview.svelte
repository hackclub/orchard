<script lang="ts">
  import { NeedsAttention } from '@orchardlabs/ui';
  import { attention } from '../demo';
</script>

<div class="w-full max-w-sm"><NeedsAttention items={attention.slice(0, 2)} /></div>
