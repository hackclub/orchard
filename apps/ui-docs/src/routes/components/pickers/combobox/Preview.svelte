<script lang="ts">
  import { Combobox } from '@orchardlabs/ui';
  import { people } from '../samples';

  let person = $state('jo');
</script>

<div class="w-full max-w-60">
  <Combobox bind:value={person} options={people} label="Assignee" placeholder="Name or email" />
</div>
