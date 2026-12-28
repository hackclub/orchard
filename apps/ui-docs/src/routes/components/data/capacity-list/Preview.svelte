<script lang="ts">
  import { CapacityList } from '@orchardlabs/ui';
  import { bytes } from '../samples';

  const items = [
    { id: 'web', label: 'web', value: 412, max: 1024 },
    { id: 'worker', label: 'worker', value: 430, max: 512 },
    { id: 'cache', label: 'cache', value: 247, max: 256 }
  ];
</script>

<CapacityList {items} format={bytes} label="Memory by service" threshold={0.8} />
