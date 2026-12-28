<script lang="ts">
  import { Button, FilePicker } from '@orchardlabs/ui';
  import { Upload } from 'lucide-svelte';

  let name = $state('Choose file');
</script>

<FilePicker accept="image/*" aria-label="App picture" onfiles={([file]) => (name = file.name)}>
  {#snippet trigger(open)}<Button icon={Upload} onclick={open}>{name}</Button>{/snippet}
</FilePicker>
