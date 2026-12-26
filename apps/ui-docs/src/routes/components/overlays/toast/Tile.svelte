<script lang="ts">
  import { CircleCheck, Info } from 'lucide-svelte';
</script>

<div class="grid w-full max-w-64 gap-2">
  <div
    class="flex items-center gap-2.5 rounded-full border border-edge bg-raised px-4 py-2.5 text-body text-fg shadow-[var(--shadow-floating)]"
  >
    <CircleCheck size={16} class="shrink-0 text-success" /> Storefront is live
  </div>
  <div
    class="flex items-center gap-2.5 rounded-full border border-edge bg-raised px-4 py-2.5 text-body text-fg shadow-[var(--shadow-floating)]"
  >
    <Info size={16} class="shrink-0 text-info" /> Backup starts in 5 minutes
  </div>
</div>
