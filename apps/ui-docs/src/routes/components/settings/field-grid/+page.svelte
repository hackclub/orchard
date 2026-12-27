<script lang="ts">
  import { Field, FieldGrid, Input } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'ratio',
      type: "'even' | 'golden'",
      default: "'even'",
      description: 'Equal columns, or a narrow and a wide one.'
    },
    { name: 'children', type: 'Snippet', description: 'Fields. They stack below 480px.' }
  ];
</script>

<ComponentDoc
  title="Field grid"
  {props}
  guide={['Pair fields people fill in together.', 'Pair fields that have nothing in common.']}
>
  <StateGrid columns={1}>
    <State align="fill" label="Even"
      ><FieldGrid
        ><Field label="First name"><Input value="Kara" /></Field><Field label="Last name"
          ><Input value="Lin" /></Field
        ></FieldGrid
      ></State
    >
    <State align="fill" label="Golden"
      ><FieldGrid ratio="golden"
        ><Field label="Port"><Input value="5432" /></Field><Field label="Host"
          ><Input value="db.example.com" /></Field
        ></FieldGrid
      ></State
    >
    <State align="fill" label="Error"
      ><FieldGrid
        ><Field label="CPU"><Input value="500m" /></Field><Field
          label="Memory"
          error="Use a number and a unit, like 512 MB."><Input value="lots" /></Field
        ></FieldGrid
      ></State
    >
    <State align="fill" label="Disabled, while saving"
      ><FieldGrid
        ><Field label="First name"><Input value="Kara" disabled /></Field><Field label="Last name"
          ><Input value="Lin" disabled /></Field
        ></FieldGrid
      ></State
    >
    <State align="fill" label="Long value"
      ><div class="w-full" data-allow-clip>
        <FieldGrid ratio="golden"
          ><Field label="Port"><Input value="5432" /></Field><Field label="Host"
            ><Input value="primary.shop-production.databases.eu-west-1.example.com" /></Field
          ></FieldGrid
        >
      </div></State
    >
  </StateGrid>

  {#snippet good()}<div class="w-full">
      <FieldGrid
        ><Field label="First name"><Input value="Kara" /></Field><Field label="Last name"
          ><Input value="Lin" /></Field
        ></FieldGrid
      >
    </div>{/snippet}
  {#snippet bad()}<div class="w-full">
      <FieldGrid
        ><Field label="First name"><Input value="Kara" /></Field><Field label="Region"
          ><Input value="eu-west-1" /></Field
        ></FieldGrid
      >
    </div>{/snippet}
</ComponentDoc>
