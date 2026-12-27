<script lang="ts">
  import { Field, SecretInput } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'value',
      type: 'string',
      default: "''",
      description: 'The secret, bindable. Masked until someone shows it.'
    },
    {
      name: 'placeholder',
      type: 'string',
      default: "''",
      description: 'Example shown while empty.'
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      default: "'md'",
      description: 'Height, as on Input.'
    },
    { name: 'error', type: 'boolean', default: 'false', description: 'Red edge without a Field.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks typing.' }
  ];
  const keys = [
    { keys: ['Tab'], action: 'Moves to the show button.' },
    { keys: ['Space', 'Enter'], action: 'Shows or hides the value.' }
  ];

  const long = 'demo-'.repeat(40);
</script>

<ComponentDoc
  title="Secret input"
  {props}
  {keys}
  guide={['Say what happens when it stays empty.', 'Put the stored secret back in the field.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Empty"
      ><Field label="API key"><SecretInput placeholder="sk_live_..." /></Field></State
    >
    <State align="fill" label="Filled, masked"
      ><Field label="API key"><SecretInput value="demo-value-1234" /></Field></State
    >
    <State align="fill" label="Error"
      ><Field label="API key" error="Keys start with sk_live_."
        ><SecretInput value="demo-value" /></Field
      ></State
    >
    <State align="fill" label="Disabled, while saving"
      ><Field label="API key"><SecretInput value="demo-value-1234" disabled /></Field></State
    >
    <State align="fill" label="Small"
      ><SecretInput aria-label="Token" size="sm" value="demo-value-1234" /></State
    >
    <State align="fill" label="Large"
      ><SecretInput aria-label="Token" size="lg" value="demo-value-1234" /></State
    >
    <State align="fill" label="Long value"
      ><div class="w-full" data-allow-clip>
        <Field label="Private key"><SecretInput value={long} /></Field>
      </div></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-64">
      <Field label="Password" hint="Leave empty to keep the current one."><SecretInput /></Field>
    </div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-64">
      <Field label="Password"><SecretInput value="demo-current-password" /></Field>
    </div>{/snippet}
</ComponentDoc>
