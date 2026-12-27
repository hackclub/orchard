<script lang="ts">
  import { CodeInput, Field } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'value', type: 'string', default: "''", description: 'Digits typed so far, bindable.' },
    { name: 'length', type: 'number', default: '6', description: 'Number of digits.' },
    { name: 'error', type: 'boolean', default: 'false', description: 'Turns red and shakes once.' },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks typing.' },
    {
      name: 'label',
      type: 'string',
      default: "'Verification code'",
      description: 'Name for screen readers.'
    },
    {
      name: 'autofocus',
      type: 'boolean',
      default: 'false',
      description: 'Takes focus when it appears.'
    },
    {
      name: 'oncomplete',
      type: '(code: string) => void',
      description: 'Called with the last digit.'
    }
  ];
  const keys = [
    { keys: ['0-9'], action: 'Types a digit and moves on.' },
    { keys: ['Backspace'], action: 'Removes the last digit.' }
  ];

  let code = $state('');
  let pairing = $state('');
  let checks = $state(0);
</script>

<ComponentDoc
  title="Code input"
  {props}
  {keys}
  guide={['Check the code as soon as it is complete.', 'Use it for text or passwords.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Empty"><CodeInput bind:value={code} /></State>
    <State align="fill" label="Checks when complete"
      ><Field label="Code" hint={`${checks} ${checks === 1 ? 'check' : 'checks'} so far`}
        ><CodeInput bind:value={pairing} oncomplete={() => checks++} /></Field
      ></State
    >
    <State align="fill" label="Partly filled"><CodeInput value="482" /></State>
    <State align="fill" label="Error"
      ><Field label="Code" error="That code expired. Ask for a new one."
        ><CodeInput value="482913" error /></Field
      ></State
    >
    <State align="fill" label="Disabled, while checking"
      ><CodeInput value="482913" disabled /></State
    >
    <State align="fill" label="Four digits"
      ><CodeInput length={4} value="19" label="Pairing code" /></State
    >
    <State align="fill" label="Long, eight digits"
      ><CodeInput length={8} value="48291375" label="Backup code" /></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-72"><CodeInput value="482913" /></div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-72">
      <CodeInput value="2" length={12} label="Password" />
    </div>{/snippet}
</ComponentDoc>
