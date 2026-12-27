<script lang="ts">
  import { Shelf } from '@orchardlabs/ui';
  import { templates } from '../samples';
  import Stage from '../Stage.svelte';
</script>

<Stage width={560} height={312}
  ><div class="p-6"><Shelf title="Templates" items={templates} columns={2} /></div></Stage
>
