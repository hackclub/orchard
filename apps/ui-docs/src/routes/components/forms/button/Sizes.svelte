<script lang="ts">
  import { Button } from '@orchardlabs/ui';
  import { Plus } from 'lucide-svelte';
</script>

<div class="flex flex-wrap items-center justify-center gap-3">
  <Button size="sm" icon={Plus}>Small</Button>
  <Button icon={Plus}>Medium</Button>
  <Button size="lg" icon={Plus}>Large</Button>
</div>
