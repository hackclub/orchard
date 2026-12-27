<script lang="ts">
  import { SecretString } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'masked', type: 'string', description: 'What shows before the secret is asked for.' },
    {
      name: 'resolve',
      type: '() => Promise<string | null>',
      description:
        'Fetches the secret when someone shows or copies it. Return null when you already said why it failed.'
    },
    {
      name: 'label',
      type: 'string',
      default: "'Secret'",
      description: 'Name for the text and its buttons.'
    },
    {
      name: 'disabled',
      type: 'boolean',
      default: 'false',
      description: 'Blocks showing and copying.'
    }
  ];
  const keys = [
    { keys: ['Tab'], action: 'Moves between show and copy.' },
    { keys: ['Space', 'Enter'], action: 'Presses the button.' }
  ];

  const masked = 'postgres://app:••••••••@db.internal/shop';
  const full = 'postgres://app:demo-password@db.internal/shop';
  const long =
    'mongodb://app:••••••••@mongo-0.internal:27017,mongo-1.internal:27017,mongo-2.internal:27017/shop?replicaSet=rs0&authSource=admin&retryWrites=true';
</script>

<ComponentDoc
  title="Secret string"
  {props}
  {keys}
  guide={['Keep the harmless parts readable.', 'Hide the parts people need to recognize it.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Masked"
      ><SecretString {masked} resolve={async () => full} label="Connection string" /></State
    >
    <State align="fill" label="Loading"
      ><SecretString
        masked="••••••••••••••••"
        resolve={() => new Promise(() => {})}
        label="Slow secret"
      /></State
    >
    <State align="fill" label="Error on show"
      ><SecretString
        masked="••••••••••••••••"
        resolve={async () => {
          throw new Error();
        }}
        label="Signing secret"
      /></State
    >
    <State align="fill" label="Disabled"
      ><SecretString
        masked="••••••••••••••••"
        resolve={async () => null}
        label="Password"
        disabled
      /></State
    >
    <State align="fill" label="Long value"
      ><SecretString
        masked={long}
        resolve={async () => long.replace('••••••••', 'demo-password')}
        label="Replica set"
      /></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-72">
      <SecretString {masked} resolve={async () => full} label="Connection string" />
    </div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-72">
      <SecretString masked={'•'.repeat(24)} resolve={async () => full} label="Connection string" />
    </div>{/snippet}
</ComponentDoc>
