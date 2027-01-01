const SHIM_DOMAIN = "scf.web-sandbox.dev";
/** On the Public Suffix List for longer, so more browsers know its entry. */
const EARLIER_SHIM_DOMAIN = "scf.auiusercontent.com";

const CHECK_ORIGIN = `https://check.${SHIM_DOMAIN}`;
const CHECK_TIMEOUT_MS = 1500;
/** The answer is posted before the load event but may arrive after it. */
const AFTER_LOAD_MS = 200;

const STORAGE_KEY = "safe-content-frame:listed";
const REMEMBERED_MS = 24 * 60 * 60 * 1000;

let shimDomain: Promise<string> | undefined;

/**
 * The domain frames render on when the app names none. Browsers learn Public
 * Suffix List entries with their own updates, and one that does not know the
 * entry of `scf.web-sandbox.dev` treats all its frames as one site. Anything
 * but a clear yes from the browser therefore means the earlier domain.
 */
export function defaultShimDomain(): Promise<string> {
  shimDomain ??= isListed().then((listed) =>
    listed ? SHIM_DOMAIN : EARLIER_SHIM_DOMAIN,
  );
  return shimDomain;
}

async function isListed(): Promise<boolean> {
  const remembered = recall();
  if (remembered !== undefined) return remembered;
  const listed = await askBrowser();
  remember(listed);
  return listed;
}

function recall(): boolean | undefined {
  try {
    const match = /^(yes|no) (\d+)$/.exec(
      localStorage.getItem(STORAGE_KEY) ?? "",
    );
    if (!match) return undefined;
    const age = Date.now() - Number(match[2]);
    return age >= 0 && age < REMEMBERED_MS ? match[1] === "yes" : undefined;
  } catch {
    return undefined;
  }
}

function remember(listed: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, `${listed ? "yes" : "no"} ${Date.now()}`);
  } catch {}
}

function askBrowser(): Promise<boolean> {
  return new Promise((resolve) => {
    const iframe = document.createElement("iframe");
    iframe.hidden = true;
    iframe.style.display = "none";

    const finish = (listed: boolean) => {
      clearTimeout(timeout);
      window.removeEventListener("message", onMessage);
      iframe.onload = null;
      iframe.remove();
      resolve(listed);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== CHECK_ORIGIN) return;
      if (event.source !== iframe.contentWindow) return;
      if (event.data?.type === "listed") finish(event.data.listed === true);
    };

    let timeout = setTimeout(() => finish(false), CHECK_TIMEOUT_MS);
    iframe.onload = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => finish(false), AFTER_LOAD_MS);
    };
    window.addEventListener("message", onMessage);
    iframe.src = `${CHECK_ORIGIN}/listed.html?origin=${encodeURIComponent(window.location.origin)}`;
    document.body.appendChild(iframe);
  });
}
