<script lang="ts">
  import { Button, FormActions } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'children', type: 'Snippet', description: 'Buttons, main one last.' },
    { name: 'hint', type: 'string | Snippet', description: 'Short note on the left.' }
  ];
</script>

<ComponentDoc
  title="Form actions"
  {props}
  guide={['Put the main button last.', 'Give two buttons the same weight.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Default"
      ><FormActions
        ><Button variant="ghost">Cancel</Button><Button variant="primary">Save changes</Button
        ></FormActions
      ></State
    >
    <State align="fill" label="With hint"
      ><FormActions hint="Unsaved changes"
        ><Button variant="ghost">Discard</Button><Button variant="primary">Save changes</Button
        ></FormActions
      ></State
    >
    <State align="fill" label="Saving"
      ><FormActions
        ><Button variant="ghost" disabled>Cancel</Button><Button variant="primary" loading
          >Save changes</Button
        ></FormActions
      ></State
    >
    <State align="fill" label="Disabled, nothing to save"
      ><FormActions
        ><Button variant="ghost" disabled>Discard</Button><Button variant="primary" disabled
          >Save changes</Button
        ></FormActions
      ></State
    >
    <State align="fill" label="Error"
      ><FormActions
        >{#snippet hint()}<span class="text-error">Not saved. Try again.</span>{/snippet}<Button
          variant="primary">Save changes</Button
        ></FormActions
      ></State
    >
    <State align="fill" label="Long error"
      ><FormActions
        >{#snippet hint()}<span class="text-error"
            >Not saved.
            https://api.example.com/v1/organizations/storefront/variables?environment=production
            answered 502.</span
          >{/snippet}<Button variant="ghost">Discard</Button><Button variant="primary"
          >Save changes</Button
        ></FormActions
      ></State
    >
    <State align="fill" label="Long hint"
      ><FormActions hint="Saving restarts the app, which takes about a minute"
        ><Button variant="ghost">Discard</Button><Button variant="primary">Save changes</Button
        ></FormActions
      ></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-72">
      <FormActions
        ><Button variant="ghost">Cancel</Button><Button variant="primary">Save changes</Button
        ></FormActions
      >
    </div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-72">
      <FormActions
        ><Button variant="primary">Cancel</Button><Button variant="primary">Save changes</Button
        ></FormActions
      >
    </div>{/snippet}
</ComponentDoc>
