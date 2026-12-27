<script lang="ts">
  import { SearchPicker } from '@orchardlabs/ui';
  import { repos } from '../samples';

  let repo = $state('storefront');
</script>

<div class="w-full max-w-60">
  <SearchPicker
    block
    bind:value={repo}
    options={repos}
    label="Repository"
    searchPlaceholder="Search repositories"
  />
</div>
