<script>
  import { threadMessages } from "../../primitives/threadMessages";
  import PartList from "./PartList.svelte";

  let { setup } = $props();
  // svelte-ignore state_referenced_locally
  setup();
  const messages = threadMessages();
</script>

{#each messages.items as _, index}
  <PartList item={messages.item(index)} />
{/each}
