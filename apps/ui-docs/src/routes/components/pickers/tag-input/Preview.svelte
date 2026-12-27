<script lang="ts">
  import { TagInput } from '@orchardlabs/ui';

  let tags = $state(['web', 'api']);
</script>

<div class="w-full max-w-60">
  <TagInput bind:values={tags} label="Tags" placeholder="Add a tag" />
</div>
