<script lang="ts">
  import { Button, Divider } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'label', type: 'string', description: 'A word in the middle of the line, like or.' }
  ];
</script>

<ComponentDoc
  title="Divider"
  {props}
  guide={['Separate two ways to do the same thing.', 'Put a line between things a gap can part.']}
>
  <StateGrid columns={2}>
    <State label="Plain" align="fill">
      <div class="grid gap-4">
        <p class="text-body">Source</p>
        <Divider />
        <p class="text-body">Build settings</p>
      </div>
    </State>
    <State label="With a word" align="fill">
      <div class="grid gap-4">
        <Button variant="primary">Continue with GitHub</Button>
        <Divider label="or" />
        <Button>Continue with email</Button>
      </div>
    </State>
  </StateGrid>

  {#snippet good()}<div class="grid w-full gap-3">
      <Button variant="primary">Use a passkey</Button><Divider label="or" /><Button
        >Email a code</Button
      >
    </div>{/snippet}
  {#snippet bad()}<div class="grid w-full gap-3">
      <Divider label="Here are some other ways to sign in" />
    </div>{/snippet}
</ComponentDoc>
