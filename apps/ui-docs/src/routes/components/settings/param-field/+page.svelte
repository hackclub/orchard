<script lang="ts">
  import { ParamField, paramProblem, type ParamDef } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'param',
      type: 'ParamDef',
      description: 'Name, type and rules of the value. The type picks the control.'
    },
    { name: 'value', type: 'any', description: 'The value, bindable.' },
    {
      name: 'error',
      type: 'string | null',
      default: 'null',
      description: 'Problem to show. paramProblem(param, value) finds it.'
    },
    {
      name: 'suggestion',
      type: 'string | null',
      default: 'null',
      description: 'Offers a value under a text field.'
    },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks changes.' },
    {
      name: 'onblur',
      type: '() => void',
      description: 'Called when a text or number field loses focus.'
    }
  ];
  const keys = [
    { keys: ['Tab'], action: 'Moves to the control.' },
    { keys: ['←', '→'], action: 'Moves between up to four choices.' }
  ];

  const name: ParamDef = {
    name: 'name',
    displayName: 'App name',
    type: 'string',
    required: true,
    validation: { pattern: '^[a-z0-9-]+$', message: 'Use lowercase letters, numbers and hyphens.' }
  };
  const options = (labels: string[]) => labels.map((label) => ({ label, value: label }));
  const values = $state({ name: 'storefront' });
</script>

<ComponentDoc
  title="Param field"
  {props}
  {keys}
  guide={['Show a problem after people leave the field.', 'Start with every field in red.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Text"><ParamField param={name} bind:value={values.name} /></State>
    <State align="fill" label="Suggestion"
      ><ParamField
        param={{ name: 'domain', displayName: 'Domain', type: 'string' }}
        suggestion="shop.example.com"
      /></State
    >
    <State align="fill" label="Number with unit"
      ><ParamField
        param={{ name: 'storage', displayName: 'Storage', type: 'number', unit: 'GB' }}
        value={20}
      /></State
    >
    <State align="fill" label="On or off"
      ><ParamField
        param={{ name: 'backups', displayName: 'Daily backups', type: 'boolean' }}
        value={true}
      /></State
    >
    <State align="fill" label="Up to four choices"
      ><ParamField
        param={{
          name: 'tier',
          displayName: 'Server',
          type: 'select',
          options: options(['Paper', 'Vanilla', 'Fabric'])
        }}
        value="Paper"
      /></State
    >
    <State align="fill" label="More choices"
      ><ParamField
        param={{
          name: 'zone',
          displayName: 'Timezone',
          type: 'select',
          options: options(['New York', 'London', 'Berlin', 'Tokyo', 'UTC'])
        }}
        value="Berlin"
      /></State
    >
    <State align="fill" label="Secret"
      ><ParamField
        param={{
          name: 'password',
          displayName: 'Admin password',
          type: 'secret',
          placeholder: 'Generated on deploy'
        }}
      /></State
    >
    <State align="fill" label="Error"
      ><ParamField
        param={{ ...name, name: 'slug' }}
        value="My Shop"
        error={paramProblem(name, 'My Shop')}
      /></State
    >
    <State align="fill" label="Disabled, while saving"
      ><ParamField param={{ ...name, name: 'saved' }} value="storefront" disabled /></State
    >
    <State align="fill" label="Long value"
      ><div class="w-full" data-allow-clip>
        <ParamField
          param={{
            name: 'hosts',
            displayName: 'Hosts allowed to embed the storefront',
            type: 'string',
            description: 'Separate hosts with commas'
          }}
          value="shop.example.com,checkout.example.com,partners.example.com,press.example.com"
        />
      </div></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-64">
      <ParamField param={{ ...name, name: 'good' }} value="" />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-64">
      <ParamField param={{ ...name, name: 'bad' }} value="" error="App name is required" />
    </div>{/snippet}
</ComponentDoc>
