<script>
  import { messageParts } from "../../primitives/messageParts";
  import PartRow from "./PartRow.svelte";

  let { item } = $props();
  // svelte-ignore state_referenced_locally
  const parts = messageParts({ item });
</script>

{#each parts.items as _, index}
  <PartRow item={parts.item(index)} />
{/each}
