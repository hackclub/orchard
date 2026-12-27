<script lang="ts">
  import { Field, ImageField } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'value',
      type: 'string | null',
      default: 'null',
      description: 'Address of the image, bindable.'
    },
    {
      name: 'busy',
      type: 'boolean',
      default: 'false',
      description: 'True while an upload runs, bindable.'
    },
    {
      name: 'upload',
      type: '(file: File) => Promise<string | null>',
      description: 'Stores the file and returns its address.'
    },
    { name: 'accept', type: 'string', default: "'image/*'", description: 'File types to offer.' },
    {
      name: 'shape',
      type: "'square' | 'wide'",
      default: "'square'",
      description: 'Shape of the preview.'
    },
    {
      name: 'removable',
      type: 'boolean',
      default: 'true',
      description: 'Offers to remove the image.'
    },
    {
      name: 'unavailable',
      type: 'string | null',
      default: 'null',
      description: 'Replaces the buttons when uploads are off.'
    },
    {
      name: 'fallback',
      type: 'Snippet',
      description: 'Shown in the preview while there is no image.'
    },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks the buttons.' }
  ];
  const keys = [
    { keys: ['Tab'], action: 'Moves between Upload and Remove.' },
    { keys: ['Space', 'Enter'], action: 'Opens the file picker, or removes the image.' }
  ];

  const picture =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 88"><rect width="88" height="88" fill="#2f7d4f"/><circle cx="60" cy="30" r="12" fill="#f4d35e"/><path d="M0 88l30-40 22 26 12-14 24 28z" fill="#14532d"/></svg>'
    );
  const upload = (file: File) =>
    new Promise<string>((done) => {
      const reader = new FileReader();
      reader.onload = () => done(String(reader.result));
      reader.readAsDataURL(file);
    });
  let icon = $state<string | null>(null);
</script>

<ComponentDoc
  title="Image field"
  {props}
  {keys}
  guide={['Name the accepted types and size.', 'Let people find the limit by failing.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Empty"
      ><Field label="Icon" hint="PNG or SVG, up to 2 MB"
        ><ImageField {upload} bind:value={icon} /></Field
      ></State
    >
    <State align="fill" label="With image"
      ><Field label="Icon"><ImageField {upload} value={picture} /></Field></State
    >
    <State align="fill" label="Wide"
      ><Field label="Background"><ImageField {upload} shape="wide" value={picture} /></Field></State
    >
    <State align="fill" label="Fallback"
      ><Field label="Icon"
        ><ImageField {upload}
          >{#snippet fallback()}<span class="text-headline text-fg">S</span>{/snippet}</ImageField
        ></Field
      ></State
    >
    <State align="fill" label="Uploading"
      ><Field label="Icon"><ImageField {upload} value={picture} busy /></Field></State
    >
    <State align="fill" label="Error"
      ><Field label="Icon" error="Use an image under 2 MB."><ImageField {upload} /></Field></State
    >
    <State align="fill" label="Disabled, while saving"
      ><Field label="Icon"><ImageField {upload} value={picture} disabled /></Field></State
    >
    <State align="fill" label="Long reason, uploads off"
      ><Field label="Icon"
        ><ImageField
          {upload}
          unavailable="Uploads need storage. An instance admin can add it."
        /></Field
      ></State
    >
  </StateGrid>

  {#snippet good()}<Field label="Icon" hint="PNG or SVG, up to 2 MB"><ImageField {upload} /></Field
    >{/snippet}
  {#snippet bad()}<Field label="Icon" error="That file is too large."><ImageField {upload} /></Field
    >{/snippet}
</ComponentDoc>
