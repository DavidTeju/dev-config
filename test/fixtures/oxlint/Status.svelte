<script lang="ts">
	let { ready, busy }: { ready: boolean; busy: boolean } = $props();
	const label = $derived(ready ? 'Ready' : busy ? 'Busy' : 'Waiting');
	function status() {
		return label;
	}
</script>
<p>{status()}</p>
