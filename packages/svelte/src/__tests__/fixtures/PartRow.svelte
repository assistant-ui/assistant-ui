<script>
  import { useAuiState } from "../../useAuiState";

  let { item } = $props();
  // svelte-ignore state_referenced_locally
  const name = useAuiState((s) => s.part.toolName, { item });
</script>

<output>{name.current}</output>
