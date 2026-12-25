import { Box, Text } from "ink";
import { cleanup, render } from "ink-testing-library";
import { afterEach, expect, it, vi } from "vitest";
import { Pressable } from "./Pressable";

afterEach(cleanup);

it("skips disabled actions and only activates the focused action", async () => {
  const actions = [vi.fn(), vi.fn(), vi.fn()];
  const { stdin, lastFrame } = render(
    <Box>
      {actions.map((onPress, index) => (
        <Pressable key={index} disabled={index === 1} onPress={onPress}>
          {({ isFocused, disabled }) => (
            <Text>{isFocused ? `[${index}]` : disabled ? "x" : index}</Text>
          )}
        </Pressable>
      ))}
    </Box>,
  );

  await vi.waitFor(() => expect(lastFrame()).toBe("0x2"));
  stdin.write("\r");
  stdin.write("\t");
  await vi.waitFor(() => expect(lastFrame()).toBe("[0]x2"));
  stdin.write("\r");
  stdin.write("\t");
  await vi.waitFor(() => expect(lastFrame()).toBe("0x[2]"));
  stdin.write(" ");

  expect(actions.map((action) => action.mock.calls.length)).toEqual([1, 0, 1]);
});
