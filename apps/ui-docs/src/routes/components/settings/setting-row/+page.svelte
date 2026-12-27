<script lang="ts">
  import { Button, Input, SettingRow, Stepper, Switch } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'label', type: 'string', description: 'Name of the setting.' },
    { name: 'children', type: 'Snippet', description: 'The control.' },
    { name: 'hint', type: 'string | Snippet', description: 'What changing it does.' },
    { name: 'for', type: 'string', description: 'Id of the control the label belongs to.' },
    {
      name: 'wide',
      type: 'boolean',
      default: 'false',
      description: 'Gives the control 62% of the row, and stacks it when narrow.'
    },
    {
      name: 'stack',
      type: 'boolean',
      default: 'false',
      description: 'Puts the control under the label.'
    }
  ];
</script>

<ComponentDoc
  title="Setting row"
  {props}
  guide={['Say what changing it does.', 'Repeat the label in the hint.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Default"
      ><SettingRow label="Replicas"><Stepper label="Replicas" value={2} /></SettingRow></State
    >
    <State align="fill" label="With hint"
      ><SettingRow label="Sleep when idle" hint="The first visit after a nap takes 5 seconds"
        ><Switch label="Sleep when idle" checked /></SettingRow
      ></State
    >
    <State align="fill" label="Wide"
      ><SettingRow label="Start command" for="start-command" wide
        ><Input id="start-command" mono value="node server.js" /></SettingRow
      ></State
    >
    <State align="fill" label="Stacked"
      ><SettingRow label="Build command" for="build-command" stack
        ><Input id="build-command" mono value="pnpm build" /></SettingRow
      ></State
    >
    <State align="fill" label="Disabled, while saving"
      ><SettingRow label="Sleep when idle"
        ><Switch label="Sleep when idle" checked disabled /></SettingRow
      ></State
    >
    <State align="fill" label="Error"
      ><SettingRow label="Health path" for="health-path" wide
        >{#snippet hint()}<span class="text-error">Start the path with a slash.</span
          >{/snippet}<Input id="health-path" value="healthz" error /></SettingRow
      ></State
    >
    <State align="fill" label="Long label"
      ><SettingRow
        label="Restart the app when any shared variable it uses changes"
        hint="Includes variables from the project and every environment above this one"
        ><Button size="sm">Change</Button></SettingRow
      ></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full max-w-72">
      <SettingRow label="Sleep when idle" hint="The first visit takes 5 seconds"
        ><Switch label="Sleep when idle" checked /></SettingRow
      >
    </div>{/snippet}
  {#snippet bad()}<div class="w-full max-w-72">
      <SettingRow label="Sleep when idle" hint="Turns sleeping when idle on or off"
        ><Switch label="Sleep when idle" checked /></SettingRow
      >
    </div>{/snippet}
</ComponentDoc>
