<script lang="ts" module>
	export type { TableColumn, TableSort } from '@orchardlabs/ui/contracts';
</script>

<script lang="ts" generics="T">
	import Table from '@orchardlabs/ui/components/navigation/Table.svelte';
	import type { TableProps } from '@orchardlabs/ui/contracts';

	let { sort = $bindable(null), ...rest }: TableProps<T> = $props();
</script>

<Table columnMin="0" {...rest} bind:sort />
