<script lang="ts">
  import { MultiSelect } from '@orchardlabs/ui';
  import { repos } from '../samples';

  let apps = $state(['storefront', 'receipts', 'rota-worker']);
</script>

<div class="w-full max-w-60">
  <MultiSelect
    block
    clearable
    bind:values={apps}
    options={repos}
    label="Apps"
    placeholder="Choose apps"
    searchPlaceholder="Search apps"
  />
</div>
