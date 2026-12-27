<script lang="ts">
  import { ProjectSpotlight } from '@orchardlabs/ui';
  import { projects } from '../samples';
  import Stage from '../Stage.svelte';
</script>

<Stage width={620} height={252}><ProjectSpotlight items={projects.slice(0, 2)} size="md" /></Stage>
