import { createRandomId } from "./random-id";

const DEMO_USER_KEY = "durable-demo-user";

// A random id kept in this browser stands in for a signed-in user, which
// suits a local prototype only. In production, take the user from your own
// session, here and on the durable server.
export const demoUserHeaders = (): Record<string, string> => {
  let id = window.localStorage.getItem(DEMO_USER_KEY);
  if (!id) {
    id = createRandomId();
    window.localStorage.setItem(DEMO_USER_KEY, id);
  }
  return { "X-User-Id": id };
};
