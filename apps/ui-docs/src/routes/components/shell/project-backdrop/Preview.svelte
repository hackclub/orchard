<script lang="ts">
  import { ProjectBackdrop } from '@orchardlabs/ui';
  import { cover } from '../../lists/art';
  import Stage from '../Stage.svelte';
</script>

<Stage width={560} height={360}
  ><ProjectBackdrop name="North Pier" image={cover} />
  <p class="absolute inset-x-0 bottom-0 p-8 text-title-1">North Pier</p></Stage
>
