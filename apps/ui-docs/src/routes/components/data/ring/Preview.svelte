<script lang="ts">
  import { Ring } from '@orchardlabs/ui';
</script>

<div class="flex flex-wrap justify-center gap-8">
  <Ring value={3.1} max={8} label="Memory" detail="3.1 of 8 GB" />
  <Ring value={46} max={50} tone="auto" label="Storage" detail="46 of 50 GB" />
</div>
