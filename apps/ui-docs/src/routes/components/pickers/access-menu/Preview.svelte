<script lang="ts">
  import { AccessMenu } from '@orchardlabs/ui';
  import { projects } from '../samples';

  let items = $state(projects);
</script>

<div class="flex justify-center">
  <AccessMenu
    {items}
    label="Projects Jo Li can open"
    summary={items.length === 1 ? '1 project' : `${items.length} projects`}
    empty="No projects"
    onrevoke={({ id }) => (items = items.filter((item) => item.id !== id))}
  />
</div>
