<script lang="ts">
  import { Avatar, AvatarEdit } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { show } from '../../forms/pseudo';

  const props = [
    { name: 'label', type: 'string', description: 'Name of the button.' },
    { name: 'children', type: 'Snippet', description: 'The avatar to draw.' },
    { name: 'size', type: 'number', default: '64', description: 'Width and height in px.' },
    {
      name: 'busy',
      type: 'boolean',
      default: 'false',
      description: 'Shows a spinner while the picture is saved.'
    },
    {
      name: 'editable',
      type: 'boolean',
      default: 'true',
      description: 'Turns the avatar into a button.'
    },
    {
      name: 'removable',
      type: 'boolean',
      default: 'false',
      description: 'Adds Remove photo to the menu.'
    },
    {
      name: 'accept',
      type: 'string',
      default: "'image/jpeg,image/png,image/gif,image/webp'",
      description: 'File types to offer.'
    },
    {
      name: 'onchange',
      type: '(event: Event) => void',
      description: 'Called with the file input event.'
    },
    { name: 'onremove', type: '() => void', description: 'Called by Remove photo.' }
  ];
  const keys = [
    { keys: ['Space', 'Enter'], action: 'Opens the menu.' },
    { keys: ['↑', '↓'], action: 'Moves in the menu.' },
    { keys: ['Esc'], action: 'Closes the menu.' }
  ];

  const none = () => {};
</script>

<ComponentDoc
  title="Avatar edit"
  {props}
  {keys}
  guide={['Turn it off for people who can only look.', 'Offer a change that will fail.']}
>
  <StateGrid columns={3}>
    <State align="start" label="Default"
      ><AvatarEdit label="Change photo" onchange={none}><Avatar seed="kara" /></AvatarEdit></State
    >
    <State align="start" label="With a photo to remove"
      ><AvatarEdit label="Change photo, or remove it" removable onchange={none} onremove={none}
        ><Avatar seed="sam" /></AvatarEdit
      ></State
    >
    <State align="start" label="Hover"
      ><div {@attach show('hover', 'button')}>
        <AvatarEdit label="Change photo" onchange={none}><Avatar seed="kara" /></AvatarEdit>
      </div></State
    >
    <State align="start" label="Saving"
      ><AvatarEdit label="Change photo" busy onchange={none}><Avatar seed="kara" /></AvatarEdit
      ></State
    >
    <State align="start" label="Disabled, not editable"
      ><AvatarEdit label="Photo" editable={false} onchange={none}><Avatar seed="kara" /></AvatarEdit
      ></State
    >
    <State align="start" label="Smaller"
      ><AvatarEdit label="Change photo" size={40} onchange={none}><Avatar seed="kara" /></AvatarEdit
      ></State
    >
  </StateGrid>

  {#snippet good()}<AvatarEdit label="Photo" editable={false} onchange={none}
      ><Avatar seed="kara" /></AvatarEdit
    >{/snippet}
  {#snippet bad()}<div {@attach show('hover', 'button')}>
      <AvatarEdit label="Change photo" onchange={none}><Avatar seed="kara" /></AvatarEdit>
    </div>{/snippet}
</ComponentDoc>
