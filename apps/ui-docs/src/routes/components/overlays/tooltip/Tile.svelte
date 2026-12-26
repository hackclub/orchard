<script lang="ts">
  import { IconButton, Kbd } from '@orchardlabs/ui';
  import { GitBranch } from 'lucide-svelte';
</script>

<div class="grid justify-items-center gap-2">
  <p
    class="flex items-center gap-2 rounded-control bg-[var(--neutral-10)] py-1.5 pr-1.5 pl-2.5 text-callout text-[var(--bg-app)] shadow-[var(--shadow-floating)]"
  >
    Switch branch <Kbd keys="B" />
  </p>
  <IconButton variant="secondary" icon={GitBranch} label="Switch branch" />
</div>
