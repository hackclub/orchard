<script lang="ts">
  import { ToneTile } from '@orchardlabs/ui';
  import { Box, Check, CircleX } from 'lucide-svelte';
</script>

<div class="flex gap-3">
  <ToneTile tone="accent"><Box size={16} /></ToneTile><ToneTile tone="success"
    ><Check size={16} /></ToneTile
  ><ToneTile tone="error"><CircleX size={16} /></ToneTile>
</div>
