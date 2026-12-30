// @vitest-environment node

import { testTaskElapsedServerRender } from "../../../../__tests__/task-elapsed";
import { useTaskElapsed } from "./task";

testTaskElapsedServerRender(useTaskElapsed);
