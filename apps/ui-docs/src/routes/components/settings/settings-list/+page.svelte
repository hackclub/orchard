<script lang="ts">
  import {
    Card,
    Input,
    SettingRow,
    SettingsList,
    Stepper,
    Switch,
    ToggleRow
  } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'children',
      type: 'Snippet',
      description: 'Setting rows and toggle rows, split by lines.'
    },
    { name: 'label', type: 'string', description: 'Name of the group for screen readers.' }
  ];
</script>

<ComponentDoc
  title="Settings list"
  {props}
  guide={['Group settings people change together.', 'Give every setting its own list.']}
>
  <StateGrid columns={1}>
    <State align="fill" label="Default"
      ><Card title="Scaling"
        ><SettingsList label="Scaling"
          ><SettingRow label="Replicas"><Stepper label="Replicas" value={2} /></SettingRow
          ><ToggleRow label="Sleep when idle" checked /></SettingsList
        ></Card
      ></State
    >
    <State align="fill" label="With hints"
      ><Card title="Scaling"
        ><SettingsList label="Scaling, with hints"
          ><SettingRow label="Replicas" hint="Copies that share the traffic"
            ><Stepper label="Replicas" value={2} /></SettingRow
          ><SettingRow label="Region" for="list-region" hint="Where new replicas start" wide
            ><Input id="list-region" value="eu-west-1" /></SettingRow
          ><ToggleRow
            label="Sleep when idle"
            hint="The first visit after a nap takes 5 seconds"
            checked
          /></SettingsList
        ></Card
      ></State
    >
    <State align="fill" label="Disabled, while saving"
      ><Card title="Scaling"
        ><SettingsList label="Scaling, saving"
          ><SettingRow label="Replicas"><Stepper label="Replicas" value={2} disabled /></SettingRow
          ><ToggleRow label="Sleep when idle" checked disabled /></SettingsList
        ></Card
      ></State
    >
    <State align="fill" label="Error"
      ><Card title="Health"
        ><SettingsList label="Health"
          ><SettingRow label="Path" for="list-path" wide
            >{#snippet hint()}<span class="text-error">Start the path with a slash.</span
              >{/snippet}<Input id="list-path" value="healthz" error /></SettingRow
          ></SettingsList
        ></Card
      ></State
    >
    <State align="fill" label="Long labels"
      ><Card title="Deploys"
        ><SettingsList label="Deploys"
          ><ToggleRow
            label="Deploy every pull request opened from a fork of this repository"
            hint="Runs code from people outside the organization"
          /><ToggleRow
            label="Comment with the address when a preview is ready"
            checked
          /></SettingsList
        ></Card
      ></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full">
      <Card title="Limits"
        ><SettingsList label="Limits"
          ><SettingRow label="Replicas"><Stepper label="Replicas" value={2} /></SettingRow
          ><SettingRow label="Workers"><Stepper label="Workers" value={4} /></SettingRow
          ></SettingsList
        ></Card
      >
    </div>{/snippet}
  {#snippet bad()}<div class="grid w-full gap-6">
      <Card title="Replicas"
        ><SettingsList label="Replicas"
          ><SettingRow label="Replicas"><Stepper label="Replicas" value={2} /></SettingRow
          ></SettingsList
        ></Card
      ><Card title="Workers"
        ><SettingsList label="Workers"
          ><SettingRow label="Workers"><Stepper label="Workers" value={4} /></SettingRow
          ></SettingsList
        ></Card
      >
    </div>{/snippet}
</ComponentDoc>
