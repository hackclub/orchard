<script lang="ts">
  import { Button, Field, FilePicker } from '@orchardlabs/ui';
  import { FolderUp, Upload } from 'lucide-svelte';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'trigger',
      type: 'Snippet<[open]>',
      description: 'The button. Call open when it is pressed.'
    },
    {
      name: 'onfiles',
      type: '(files: File[]) => void',
      description: 'Called with what was chosen. The same file can be chosen again.'
    },
    {
      name: 'accept',
      type: 'string',
      description: 'Allowed types, such as image/*. Check them again when they arrive.'
    },
    { name: 'multiple', type: 'boolean', default: 'false', description: 'Allows several files.' },
    { name: 'directory', type: 'boolean', default: 'false', description: 'Picks a whole folder.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks choosing.' },
    {
      name: 'element',
      type: 'HTMLInputElement | null',
      description: 'The input, bindable. Click it to open from somewhere else.'
    },
    {
      name: 'onchange',
      type: '(event: Event) => void',
      description: 'The change event, when you need the input itself.'
    }
  ];

  let picture = $state('');
  let count = $state(0);
</script>

<ComponentDoc
  title="File picker"
  {props}
  guide={['Say what is being chosen on the button.', 'Leave people to guess what to choose.']}
>
  <StateGrid columns={3}>
    <State label="One file">
      <FilePicker
        accept="image/*"
        aria-label="App picture"
        onfiles={([file]) => (picture = file.name)}
      >
        {#snippet trigger(open)}
          <Button icon={Upload} onclick={open}>{picture || 'Choose picture'}</Button>
        {/snippet}
      </FilePicker>
    </State>
    <State label="Several files">
      <FilePicker multiple aria-label="Files" onfiles={(files) => (count = files.length)}>
        {#snippet trigger(open)}
          <Button icon={Upload} onclick={open}>{count ? `${count} files` : 'Upload files'}</Button>
        {/snippet}
      </FilePicker>
    </State>
    <State label="Folder">
      <FilePicker directory aria-label="Folder">
        {#snippet trigger(open)}<Button icon={FolderUp} onclick={open}>Upload folder</Button
          >{/snippet}
      </FilePicker>
    </State>
    <State label="In a field">
      <Field label="Kubeconfig" hint="YAML, up to 1 MB">
        <FilePicker accept=".yaml,.yml" aria-label="Kubeconfig">
          {#snippet trigger(open)}<Button onclick={open}>Choose file</Button>{/snippet}
        </FilePicker>
      </Field>
    </State>
    <State label="Disabled">
      <FilePicker disabled aria-label="App picture">
        {#snippet trigger(open)}<Button disabled onclick={open}>Choose picture</Button>{/snippet}
      </FilePicker>
    </State>
  </StateGrid>

  {#snippet good()}
    <FilePicker aria-label="App picture">
      {#snippet trigger(open)}<Button onclick={open}>Choose picture</Button>{/snippet}
    </FilePicker>
  {/snippet}
  {#snippet bad()}
    <FilePicker aria-label="App picture">
      {#snippet trigger(open)}<Button onclick={open}>Browse</Button>{/snippet}
    </FilePicker>
  {/snippet}
</ComponentDoc>
