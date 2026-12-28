<script lang="ts">
  import { ProjectSpotlight } from '@orchardlabs/ui';
  import { projects } from '../samples';
</script>

<div class="w-full max-w-[38.75rem] min-w-0">
  <ProjectSpotlight items={projects.slice(0, 2)} size="md" />
</div>
