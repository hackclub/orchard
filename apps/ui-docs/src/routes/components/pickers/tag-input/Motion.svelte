<script lang="ts">
  import { TagInput } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const tags = $derived(turn % 2 ? ['web', 'api', 'eu-west'] : ['web', 'api']);
</script>

<div class="w-full max-w-60">
  <TagInput values={tags} label="Tags" placeholder="Add a tag" />
</div>
