/** @vitest-environment jsdom */
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  waitFor,
} from "@testing-library/react";
import type { ModelContext } from "@assistant-ui/core";
import type { FormEvent, ReactNode } from "react";
import { Controller } from "react-hook-form";
import type { Mode, Resolver, ResolverResult } from "react-hook-form";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

const mocks = vi.hoisted(() => {
  const register = vi.fn();
  const setToolUI = vi.fn();

  return {
    register,
    setToolUI,
    aui: {
      modelContext: { register },
      tools: { setToolUI },
    },
  };
});

vi.mock("@assistant-ui/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/store")>()),
  useAui: () => mocks.aui,
}));

import { useAssistantForm } from "./useAssistantForm";
import { formTools } from "./formTools";

let provider: { getModelContext: () => ModelContext };

afterEach(cleanup);

beforeEach(() => {
  mocks.register.mockReset();
  mocks.setToolUI.mockReset();
  mocks.register.mockImplementation((value) => {
    provider = value;
    return () => {};
  });
});

const executeFormTool = (
  name: "submit_form" | "reset_form",
  context: unknown = { human: async () => true },
) => {
  const formTool = provider.getModelContext().tools?.[name];
  if (!formTool?.execute) throw new Error(`${name} is not registered`);
  return formTool.execute({}, context as never);
};

const executeSubmitForm = () => executeFormTool("submit_form");

const expectSubmitBlocked = async () => {
  await expect(executeSubmitForm()).resolves.toEqual({
    success: false,
    message: "The form contains invalid fields and was not submitted.",
  });
};

const expectRegisteredFieldsToSubmit = async (Fields: () => ReactNode) => {
  const onSubmit = vi.fn((event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
  });

  render(
    <form onSubmit={onSubmit}>
      <Fields />
    </form>,
  );

  await expect(executeSubmitForm()).resolves.toEqual({
    success: true,
  });
  expect(onSubmit).toHaveBeenCalledOnce();
};

describe("useAssistantForm", () => {
  it.each(["submit_form", "reset_form"] as const)(
    "asks before %s and leaves the form unchanged when denied",
    async (name) => {
      let decide!: (value: unknown) => void;
      const human = vi.fn(
        () =>
          new Promise<unknown>((resolve) => {
            decide = resolve;
          }),
      );
      const submitted = vi.fn((event: FormEvent<HTMLFormElement>) =>
        event.preventDefault(),
      );
      const Form = () => {
        const form = useAssistantForm({ defaultValues: { name: "Ada" } });
        return <input {...form.register("name")} />;
      };
      const { container } = render(
        <form onSubmit={submitted}>
          <Form />
        </form>,
      );
      const input = container.querySelector("input")!;
      fireEvent.change(input, { target: { value: "Grace" } });

      const execution = executeFormTool(name, { human });
      expect(human).toHaveBeenCalledWith({
        type: name === "submit_form" ? "form-submit" : "form-reset",
      });
      expect(submitted).not.toHaveBeenCalled();
      expect(input.value).toBe("Grace");

      decide({ approved: false });
      await expect(execution).resolves.toEqual({
        success: false,
        message: "The user declined.",
      });
      expect(submitted).not.toHaveBeenCalled();
      expect(input.value).toBe("Grace");
    },
  );

  it.each(["submit_form", "reset_form"] as const)(
    "runs %s when approval is disabled",
    async (name) => {
      const submitted = vi.fn((event: FormEvent<HTMLFormElement>) =>
        event.preventDefault(),
      );
      let form!: ReturnType<typeof useAssistantForm<{ name: string }>>;
      const Form = () => {
        form = useAssistantForm({
          defaultValues: { name: "Ada" },
          assistant: { tools: { [name]: { requireApproval: false } } },
        });
        return <input {...form.register("name")} />;
      };
      const { container } = render(
        <form onSubmit={submitted}>
          <Form />
        </form>,
      );
      const input = container.querySelector("input")!;
      fireEvent.change(input, { target: { value: "Grace" } });

      await expect(executeFormTool(name, {})).resolves.toEqual({
        success: true,
      });
      expect(submitted).toHaveBeenCalledTimes(name === "submit_form" ? 1 : 0);
      expect(form.getValues("name")).toBe(
        name === "reset_form" ? "Ada" : "Grace",
      );
    },
  );

  it("resets after object approval", async () => {
    let form!: ReturnType<typeof useAssistantForm<{ name: string }>>;
    renderHook(() => {
      form = useAssistantForm({ defaultValues: { name: "Ada" } });
    });
    act(() => form.setValue("name", "Grace"));
    const human = vi.fn(async () => ({ approved: true }));

    await expect(executeFormTool("reset_form", { human })).resolves.toEqual({
      success: true,
    });
    expect(human).toHaveBeenCalledWith({ type: "form-reset" });
    expect(form.getValues("name")).toBe("Ada");
  });

  it("submits after boolean approval", async () => {
    const human = vi.fn(async () => true);
    const submitted = vi.fn((event: FormEvent<HTMLFormElement>) =>
      event.preventDefault(),
    );
    render(
      <form onSubmit={submitted}>
        <NativeRequiredField />
      </form>,
    );
    const input = document.querySelector("input")!;
    fireEvent.change(input, { target: { value: "Ada" } });

    await expect(executeFormTool("submit_form", { human })).resolves.toEqual({
      success: true,
    });
    expect(human).toHaveBeenCalledWith({ type: "form-submit" });
    expect(submitted).toHaveBeenCalledOnce();
  });

  it("propagates a rejected approval request", async () => {
    renderHook(() => useAssistantForm());
    const error = new Error("approval unavailable");
    await expect(
      executeFormTool("reset_form", {
        human: async () => {
          throw error;
        },
      }),
    ).rejects.toBe(error);
  });

  it("propagates a submit_form human rejection without submitting", async () => {
    const submitted = vi.fn((event: FormEvent<HTMLFormElement>) =>
      event.preventDefault(),
    );
    render(
      <form onSubmit={submitted}>
        <NativeRequiredField />
      </form>,
    );
    const error = new Error(
      "Tool interrupt is not supported in data stream runtime",
    );

    await expect(
      executeFormTool("submit_form", {
        human: async () => {
          throw error;
        },
      }),
    ).rejects.toBe(error);
    expect(submitted).not.toHaveBeenCalled();
  });

  it("does not submit again after a manual submit while approval is pending", async () => {
    let decide!: (value: unknown) => void;
    const human = vi.fn(
      () =>
        new Promise<unknown>((resolve) => {
          decide = resolve;
        }),
    );
    const onValid = vi.fn();
    const Form = () => {
      const form = useAssistantForm({ defaultValues: { name: "Ada" } });
      return (
        <form onSubmit={form.handleSubmit(onValid)}>
          <input {...form.register("name")} />
        </form>
      );
    };
    const { container } = render(<Form />);

    const execution = executeFormTool("submit_form", { human });
    expect(human).toHaveBeenCalledWith({ type: "form-submit" });
    fireEvent.submit(container.querySelector("form")!);
    await waitFor(() => expect(onValid).toHaveBeenCalledOnce());

    decide(true);
    await expect(execution).resolves.toEqual({
      success: false,
      message: "The form is already submitting.",
    });
    expect(onValid).toHaveBeenCalledOnce();
  });

  describe("set_form_field", () => {
    const setField = (name: string, value: string | number | boolean) => {
      const formTool = provider.getModelContext().tools?.["set_form_field"];
      if (!formTool?.execute) throw new Error("set_form_field is missing");
      return formTool.execute(
        formTools.set_form_field.parameters.parse({ name, value }),
        {} as never,
      );
    };

    it("sets a rendered field, including array paths in bracket form", async () => {
      let form!: ReturnType<
        typeof useAssistantForm<{ name: string; items: { label: string }[] }>
      >;
      const Form = () => {
        form = useAssistantForm({
          defaultValues: { name: "", items: [{ label: "" }] },
        });
        return (
          <>
            <input {...form.register("name")} />
            <input {...form.register("items.0.label")} />
          </>
        );
      };
      render(<Form />);

      await expect(setField("name", "Grace")).resolves.toEqual({
        success: true,
      });
      await expect(setField("items[0].label", "First")).resolves.toEqual({
        success: true,
      });
      expect(form.getValues()).toEqual({
        name: "Grace",
        items: [{ label: "First" }],
      });
    });

    it("refuses fields the form does not render", async () => {
      let form!: ReturnType<
        typeof useAssistantForm<{ name: string; role: string }>
      >;
      const Form = () => {
        form = useAssistantForm({ defaultValues: { name: "", role: "user" } });
        return <input {...form.register("name")} />;
      };
      render(<Form />);

      for (const name of ["role", "isAdmin", "__proto__.polluted"]) {
        await expect(setField(name, "x")).resolves.toEqual({
          success: false,
          message: `The form has no field named "${name}" that can be set.`,
        });
      }
      expect(form.getValues()).toEqual({ name: "", role: "user" });
      expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    });

    it("sets a field registered with bracket paths", async () => {
      let form!: ReturnType<
        typeof useAssistantForm<{ items: { label: string }[] }>
      >;
      const Form = () => {
        form = useAssistantForm({ defaultValues: { items: [{ label: "" }] } });
        return (
          <input {...form.register("items[0].label" as "items.0.label")} />
        );
      };
      render(<Form />);

      await expect(setField("items.0.label", "First")).resolves.toEqual({
        success: true,
      });
      expect(form.getValues("items.0.label")).toBe("First");
    });

    it("refuses a field that was unmounted", async () => {
      let form!: ReturnType<
        typeof useAssistantForm<{ name: string; nickname: string }>
      >;
      const Form = ({ showNickname }: { showNickname: boolean }) => {
        form = useAssistantForm({
          defaultValues: { name: "", nickname: "Ada" },
        });
        return (
          <>
            <input {...form.register("name")} />
            {showNickname && <input {...form.register("nickname")} />}
          </>
        );
      };
      const { rerender } = render(<Form showNickname />);
      rerender(<Form showNickname={false} />);

      await expect(setField("nickname", "x")).resolves.toMatchObject({
        success: false,
      });
      expect(form.getValues("nickname")).toBe("Ada");
    });

    it("refuses fields under a sensitive parent", async () => {
      let form!: ReturnType<
        typeof useAssistantForm<{ billing: { iban: string } }>
      >;
      const Form = () => {
        form = useAssistantForm({
          defaultValues: { billing: { iban: "" } },
          assistant: { sensitiveFields: ["billing"] },
        });
        return <input {...form.register("billing.iban")} />;
      };
      render(<Form />);

      await expect(setField("billing.iban", "x")).resolves.toMatchObject({
        success: false,
      });
      expect(form.getValues("billing.iban")).toBe("");
    });

    it("refuses a controlled password field", async () => {
      let form!: ReturnType<typeof useAssistantForm<{ password: string }>>;
      const Form = () => {
        form = useAssistantForm({ defaultValues: { password: "secret" } });
        return (
          <Controller
            control={form.control}
            name="password"
            render={({ field }) => <input type="password" {...field} />}
          />
        );
      };
      render(<Form />);

      await expect(setField("password", "x")).resolves.toMatchObject({
        success: false,
      });
      expect(form.getValues("password")).toBe("secret");
      expect(provider.getModelContext().system).toBe("Form State:\n{}");
    });

    it("refuses a nameless controlled password field listed in sensitiveFields", async () => {
      let form!: ReturnType<typeof useAssistantForm<{ password: string }>>;
      const Form = () => {
        form = useAssistantForm({
          defaultValues: { password: "secret" },
          assistant: { sensitiveFields: ["password"] },
        });
        return (
          <Controller
            control={form.control}
            name="password"
            render={({ field: { name: _name, ...field } }) => (
              <input type="password" {...field} />
            )}
          />
        );
      };
      render(<Form />);

      await expect(setField("password", "x")).resolves.toMatchObject({
        success: false,
      });
      expect(form.getValues("password")).toBe("secret");
      expect(provider.getModelContext().system).toBe("Form State:\n{}");
    });

    it("refuses sensitive fields", async () => {
      let form!: ReturnType<
        typeof useAssistantForm<{ password: string; email: string }>
      >;
      const Form = () => {
        form = useAssistantForm({
          defaultValues: { password: "", email: "" },
          assistant: { sensitiveFields: ["email"] },
        });
        return (
          <>
            <input type="password" {...form.register("password")} />
            <input {...form.register("email")} />
          </>
        );
      };
      render(<Form />);

      await expect(setField("password", "x")).resolves.toMatchObject({
        success: false,
      });
      await expect(setField("email", "x")).resolves.toMatchObject({
        success: false,
      });
      expect(form.getValues()).toEqual({ password: "", email: "" });
    });

    it("writes values with the type the field already holds", async () => {
      type FormValues = { name: string; age: number; newsletter: boolean };
      const typedResolver: Resolver<FormValues> = (values) => {
        const errors: Record<string, { type: string; message: string }> = {};
        if (typeof values.name !== "string")
          errors.name = { type: "type", message: "" };
        if (typeof values.age !== "number")
          errors.age = { type: "type", message: "" };
        if (typeof values.newsletter !== "boolean")
          errors.newsletter = { type: "type", message: "" };
        if (Object.keys(errors).length > 0)
          return {
            values: {} as FormValues,
            errors,
          } as ResolverResult<FormValues>;
        return { values, errors: {} } as ResolverResult<FormValues>;
      };
      let form!: ReturnType<typeof useAssistantForm<FormValues>>;
      const Form = () => {
        form = useAssistantForm<FormValues>({
          defaultValues: { name: "", age: 0, newsletter: false },
          resolver: typedResolver,
        });
        return (
          <>
            <input {...form.register("name")} />
            <input
              type="number"
              {...form.register("age", { valueAsNumber: true })}
            />
            <input type="checkbox" {...form.register("newsletter")} />
          </>
        );
      };
      render(<Form />);

      await setField("name", "Ada");
      await setField("age", 42);
      await setField("newsletter", true);

      expect(form.getValues()).toEqual({
        name: "Ada",
        age: 42,
        newsletter: true,
      });
      await waitFor(async () => expect(await form.trigger()).toBe(true));

      await setField("age", "42");
      expect(form.getValues("age")).toBe(42);
    });

    it("writes a number input without valueAsNumber as a string", async () => {
      let form!: ReturnType<typeof useAssistantForm<{ age: string }>>;
      const Form = () => {
        form = useAssistantForm<{ age: string }>();
        return <input type="number" {...form.register("age")} />;
      };
      const { getByRole } = render(<Form />);
      const input = getByRole("spinbutton") as HTMLInputElement;

      fireEvent.change(input, { target: { value: "5" } });
      expect(form.getValues("age")).toBe("5");
      fireEvent.change(input, { target: { value: "" } });

      await setField("age", 5);

      expect(form.getValues("age")).toBe("5");
      expect(input.value).toBe("5");
    });

    it("writes a Controller text input without a default as a string", async () => {
      let form!: ReturnType<typeof useAssistantForm<{ nickname: string }>>;
      const Form = () => {
        form = useAssistantForm<{ nickname: string }>();
        return (
          <Controller
            control={form.control}
            name="nickname"
            render={({ field }) => (
              <input {...field} value={field.value ?? ""} />
            )}
          />
        );
      };
      const { getByRole } = render(<Form />);
      expect(form.getValues("nickname")).toBeUndefined();

      await act(async () => {
        await setField("nickname", 7);
      });

      expect(form.getValues("nickname")).toBe("7");
      expect((getByRole("textbox") as HTMLInputElement).value).toBe("7");
    });

    it("checks and unchecks a checkbox with boolean tool arguments", async () => {
      let form!: ReturnType<typeof useAssistantForm<{ newsletter: boolean }>>;
      const Form = () => {
        form = useAssistantForm<{ newsletter: boolean }>({
          defaultValues: { newsletter: false },
        });
        return <input type="checkbox" {...form.register("newsletter")} />;
      };
      const { getByRole } = render(<Form />);
      const checkbox = getByRole("checkbox") as HTMLInputElement;

      await setField("newsletter", true);
      expect(form.getValues("newsletter")).toBe(true);
      expect(checkbox.checked).toBe(true);

      await setField("newsletter", false);
      expect(form.getValues("newsletter")).toBe(false);
      expect(checkbox.checked).toBe(false);
    });

    it.each([
      { value: "sports", selected: ["sports"] },
      { value: 3, selected: ["3"] },
      { value: 3, selected: ["3"], initial: "" },
      { value: true, selected: ["music", "sports", "3"] },
      { value: false, selected: [] },
      { value: "", selected: [] },
    ])(
      "selects only the boxes $value names in a checkbox group",
      async ({ value, selected, initial = ["music"] }) => {
        let form!: ReturnType<
          typeof useAssistantForm<{ interests: string | string[] }>
        >;
        const Form = () => {
          form = useAssistantForm<{ interests: string | string[] }>({
            defaultValues: { interests: initial },
          });
          return ["music", "sports", "3"].map((interest) => (
            <input
              key={interest}
              type="checkbox"
              value={interest}
              {...form.register("interests")}
            />
          ));
        };
        const { getAllByRole } = render(<Form />);

        await setField("interests", value);
        expect(form.getValues("interests")).toEqual(selected);
        expect(
          (getAllByRole("checkbox") as HTMLInputElement[])
            .filter((box) => box.checked)
            .map((box) => box.value),
        ).toEqual(selected);
      },
    );

    it("leaves disabled boxes as they are when it selects a whole group", async () => {
      const Form = () => {
        const form = useAssistantForm<{ interests: string[] }>({
          defaultValues: { interests: ["locked"] },
        });
        return ["music", "locked", "unavailable"].map((interest) => (
          <input
            key={interest}
            type="checkbox"
            value={interest}
            {...form.register("interests")}
            disabled={interest !== "music"}
          />
        ));
      };
      const { getAllByRole } = render(<Form />);

      await setField("interests", true);
      expect(
        (getAllByRole("checkbox") as HTMLInputElement[]).map(
          (box) => box.checked,
        ),
      ).toEqual([true, true, false]);
    });

    it("stores a list for a multiple select", async () => {
      let form!: ReturnType<typeof useAssistantForm<{ days: string[] }>>;
      const Form = () => {
        form = useAssistantForm<{ days: string[] }>({
          defaultValues: { days: [] },
        });
        return (
          <select multiple {...form.register("days")}>
            <option value="mon">Monday</option>
            <option value="tue">Tuesday</option>
          </select>
        );
      };
      const { getByRole } = render(<Form />);

      await setField("days", "tue");
      expect(form.getValues("days")).toEqual(["tue"]);
      expect(
        [...(getByRole("listbox") as HTMLSelectElement).selectedOptions].map(
          (option) => option.value,
        ),
      ).toEqual(["tue"]);
    });

    it("keeps a Controller field that holds a list a list", async () => {
      type Lists = { tags: string[]; range: number[]; flags: boolean[] };
      let form!: ReturnType<typeof useAssistantForm<Lists>>;
      const Form = () => {
        form = useAssistantForm<Lists>({
          defaultValues: { tags: ["old"], range: [10], flags: [true] },
        });
        return (
          <>
            <Controller
              control={form.control}
              name="tags"
              render={({ field }) => <p>{field.value.join(", ")}</p>}
            />
            <Controller
              control={form.control}
              name="range"
              render={({ field }) => <p>{field.value.join(", ")}</p>}
            />
            <Controller
              control={form.control}
              name="flags"
              render={({ field }) => <p>{field.value.join(", ")}</p>}
            />
          </>
        );
      };
      const { getByText } = render(<Form />);

      await act(async () => {
        await setField("tags", "new");
        await setField("range", 70);
        await setField("flags", false);
      });
      expect(form.getValues()).toEqual({
        tags: ["new"],
        range: [70],
        flags: [false],
      });
      expect(getByText("new")).toBeDefined();
    });

    it("preserves number and boolean values in Controller fields", async () => {
      let form!: ReturnType<
        typeof useAssistantForm<{ age: number; newsletter: boolean }>
      >;
      const Form = () => {
        form = useAssistantForm<{ age: number; newsletter: boolean }>({
          defaultValues: { age: 0, newsletter: false },
        });
        return (
          <>
            <Controller
              control={form.control}
              name="age"
              render={({ field }) => <input type="number" {...field} />}
            />
            <Controller
              control={form.control}
              name="newsletter"
              render={({ field: { value, ...field } }) => (
                <input type="checkbox" {...field} checked={value} />
              )}
            />
          </>
        );
      };
      const { getByRole } = render(<Form />);

      await act(async () => {
        await setField("age", 42);
        await setField("newsletter", true);
      });
      expect(form.getValues()).toEqual({ age: 42, newsletter: true });
      expect((getByRole("spinbutton") as HTMLInputElement).value).toBe("42");
      expect((getByRole("checkbox") as HTMLInputElement).checked).toBe(true);

      await act(async () => {
        await setField("newsletter", false);
      });
      expect(form.getValues("newsletter")).toBe(false);
      expect((getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
    });

    it("writes a number into a string field as a string", async () => {
      let form!: ReturnType<typeof useAssistantForm<{ zip: string }>>;
      const Form = () => {
        form = useAssistantForm<{ zip: string }>({
          defaultValues: { zip: "" },
        });
        return <input {...form.register("zip")} />;
      };
      render(<Form />);

      await setField("zip", 12345);

      expect(form.getValues("zip")).toBe("12345");
    });

    it("writes text into a field that has no value yet", async () => {
      let form!: ReturnType<
        typeof useAssistantForm<{ nickname: string; size: string }>
      >;
      const Form = () => {
        form = useAssistantForm({});
        return (
          <>
            <input {...form.register("nickname")} />
            <input type="radio" value="3" {...form.register("size")} />
          </>
        );
      };
      render(<Form />);

      await setField("nickname", 7);
      await setField("size", 3);

      expect(form.getValues()).toEqual({ nickname: "7", size: "3" });
    });

    it("keeps a number out of a textarea", async () => {
      let form!: ReturnType<typeof useAssistantForm<{ note: string }>>;
      const Form = () => {
        form = useAssistantForm({});
        return <textarea {...form.register("note")} />;
      };
      render(<Form />);

      await setField("note", 12);

      expect(form.getValues("note")).toBe("12");
    });

    const renderEmailForm = (
      options: {
        mode?: Mode;
        reValidateMode?: "onBlur";
        delayError?: number;
      } = {},
    ) => {
      let form!: ReturnType<typeof useAssistantForm<{ email: string }>>;
      const Form = () => {
        form = useAssistantForm<{ email: string }>({
          defaultValues: { email: "" },
          ...options,
        });
        const { errors, isDirty } = form.formState;
        return (
          <form noValidate onSubmit={form.handleSubmit(() => {})}>
            <input
              data-testid="email-input"
              {...form.register("email", {
                required: "Email is required",
                validate: (value) =>
                  value.includes("@") || "Enter a valid email",
              })}
            />
            <output data-testid="email-error">
              {errors.email?.message ?? ""}
            </output>
            <output data-testid="dirty">{String(isDirty)}</output>
          </form>
        );
      };
      const view = render(<Form />);
      return { ...view, getForm: () => form };
    };

    it("clears a failed submit's error and marks the field dirty", async () => {
      const { container, getByTestId, getForm } = renderEmailForm();
      fireEvent.submit(container.querySelector("form")!);
      await waitFor(() =>
        expect(getByTestId("email-error").textContent).toBe(
          "Email is required",
        ),
      );

      await act(() => setField("email", "ada@example.com"));

      await waitFor(() =>
        expect(getByTestId("email-error").textContent).toBe(""),
      );
      expect(getByTestId("dirty").textContent).toBe("true");
      expect(getForm().getFieldState("email").isTouched).toBe(false);
    });

    it("keeps a failed submit's error with reValidateMode onBlur", async () => {
      const { container, getByTestId } = renderEmailForm({
        reValidateMode: "onBlur",
      });
      fireEvent.submit(container.querySelector("form")!);
      await waitFor(() =>
        expect(getByTestId("email-error").textContent).toBe(
          "Email is required",
        ),
      );

      await act(() => setField("email", "ada@example.com"));

      expect(getByTestId("email-error").textContent).toBe("Email is required");
      expect(getByTestId("dirty").textContent).toBe("true");
    });

    it.each([
      { mode: "onSubmit", error: "" },
      { mode: "onBlur", error: "" },
      { mode: "onTouched", error: "" },
      { mode: "onChange", error: "Enter a valid email" },
      { mode: "all", error: "Enter a valid email" },
    ] as const)(
      "before any submit, validates a filled field with mode $mode only when typing would",
      async ({ mode, error }) => {
        const { getByTestId } = renderEmailForm({ mode });

        await act(() => setField("email", "ada"));

        expect(getByTestId("email-error").textContent).toBe(error);
        expect(getByTestId("dirty").textContent).toBe("true");
      },
    );

    it("holds a filled field's error for the form's delayError", async () => {
      vi.useFakeTimers();
      onTestFinished(() => {
        vi.useRealTimers();
      });
      const { getByTestId } = renderEmailForm({
        mode: "onChange",
        delayError: 1000,
      });

      await act(() => setField("email", "ada"));

      expect(getByTestId("email-error").textContent).toBe("");
      await act(() => vi.advanceTimersByTimeAsync(1000));
      expect(getByTestId("email-error").textContent).toBe(
        "Enter a valid email",
      );
    });

    it("validates a filled field with mode onTouched once the field was blurred", async () => {
      const { getByTestId } = renderEmailForm({ mode: "onTouched" });
      fireEvent.blur(getByTestId("email-input"));
      await waitFor(() =>
        expect(getByTestId("email-error").textContent).toBe(
          "Email is required",
        ),
      );

      await act(() => setField("email", "ada"));

      expect(getByTestId("email-error").textContent).toBe(
        "Enter a valid email",
      );
      expect(getByTestId("dirty").textContent).toBe("true");
    });
  });

  it("omits sensitive fields from the model context", () => {
    const Form = () => {
      const form = useAssistantForm({
        defaultValues: {
          profile: { name: "Ada", password: "secret" },
          current: "old-secret",
          newPassword: "new-secret",
          code: "123456",
          card: "4242424242424242",
        },
      });
      return (
        <>
          <input {...form.register("profile.name")} />
          <input type="password" {...form.register("profile.password")} />
          <input
            autoComplete="current-password"
            {...form.register("current")}
          />
          <input
            autoComplete="new-password"
            {...form.register("newPassword")}
          />
          <input autoComplete="one-time-code" {...form.register("code")} />
          <input autoComplete="cc-number" {...form.register("card")} />
        </>
      );
    };
    render(<Form />);

    expect(provider.getModelContext().system).toBe(
      'Form State:\n{"profile":{"name":"Ada"}}',
    );
  });

  it("keeps an unmounted password field out of the model context", () => {
    let form!: ReturnType<
      typeof useAssistantForm<{ name: string; password: string }>
    >;
    const Form = ({ showPassword }: { showPassword: boolean }) => {
      form = useAssistantForm({
        defaultValues: { name: "Ada", password: "secret" },
      });
      return (
        <>
          <input {...form.register("name")} />
          {showPassword && (
            <input type="password" {...form.register("password")} />
          )}
        </>
      );
    };
    const { rerender } = render(<Form showPassword />);
    expect(provider.getModelContext().system).toBe(
      'Form State:\n{"name":"Ada"}',
    );

    rerender(<Form showPassword={false} />);
    expect(form.getValues("password")).toBe("secret");
    expect(provider.getModelContext().system).toBe(
      'Form State:\n{"name":"Ada"}',
    );
  });

  it("omits configured sensitive fields without mounted inputs", () => {
    renderHook(() =>
      useAssistantForm({
        defaultValues: { name: "Ada", token: "secret" },
        assistant: { sensitiveFields: ["token"] },
      }),
    );

    expect(provider.getModelContext().system).toBe(
      'Form State:\n{"name":"Ada"}',
    );
  });

  it("omits sensitive fields named by compound autocomplete values", () => {
    const Form = () => {
      const form = useAssistantForm({
        defaultValues: {
          name: "Ada",
          login: "old-secret",
          card: "4242424242424242",
          passkey: "passkey-secret",
        },
      });
      return (
        <>
          <input
            autoComplete="section-checkout name"
            {...form.register("name")}
          />
          <input
            autoComplete="section-login current-password"
            {...form.register("login")}
          />
          <input autoComplete="billing cc-number" {...form.register("card")} />
          <input
            autoComplete="current-password webauthn"
            {...form.register("passkey")}
          />
        </>
      );
    };
    render(<Form />);

    expect(provider.getModelContext().system).toBe(
      'Form State:\n{"name":"Ada"}',
    );
  });

  it("exposes current form values to the model context", () => {
    const { result } = renderHook(() =>
      useAssistantForm<{ name: string }>({
        defaultValues: { name: "" },
      }),
    );

    expect(provider.getModelContext().system).toBe('Form State:\n{"name":""}');

    act(() => {
      result.current.setValue("name", "Ada");
    });

    expect(provider.getModelContext().system).toBe(
      'Form State:\n{"name":"Ada"}',
    );
  });

  it("submits forms registered with standard inputs", async () => {
    await expectRegisteredFieldsToSubmit(() => {
      const form = useAssistantForm<{ name: string }>();
      return <input {...form.register("name")} />;
    });
  });

  describe.each(["input", "textarea", "select", "radio"])(
    "%s form ownership",
    (control) => {
      it.each([false, true])(
        "submits the explicit owner with an ancestor form: %s",
        async (nested) => {
          const submitted = vi.fn((event: FormEvent<HTMLFormElement>) =>
            event.preventDefault(),
          );
          const wrongSubmitted = vi.fn((event: FormEvent<HTMLFormElement>) =>
            event.preventDefault(),
          );
          const Fields = () => {
            const form = useAssistantForm<{ name: string }>();
            if (control === "textarea")
              return <textarea form="owner" {...form.register("name")} />;
            if (control === "select")
              return (
                <select form="owner" {...form.register("name")}>
                  <option value="a">A</option>
                </select>
              );
            if (control === "radio")
              return (
                <>
                  <input
                    type="radio"
                    value="a"
                    form="owner"
                    {...form.register("name")}
                  />
                  <input
                    type="radio"
                    value="b"
                    form="owner"
                    {...form.register("name")}
                  />
                </>
              );
            return <input form="owner" {...form.register("name")} />;
          };
          render(
            <>
              {nested ? (
                <form onSubmit={wrongSubmitted}>
                  <Fields />
                </form>
              ) : (
                <Fields />
              )}
              <form id="owner" onSubmit={submitted} />
            </>,
          );

          await expect(executeSubmitForm()).resolves.toEqual({ success: true });
          expect(submitted).toHaveBeenCalledOnce();
          expect(wrongSubmitted).not.toHaveBeenCalled();
        },
      );
    },
  );

  it("does not fall back to an ancestor when the explicit owner does not exist", async () => {
    const submitted = vi.fn((event: FormEvent<HTMLFormElement>) =>
      event.preventDefault(),
    );
    const Fields = () => {
      const form = useAssistantForm<{ name: string }>();
      return <input form="missing-owner" {...form.register("name")} />;
    };
    render(
      <form onSubmit={submitted}>
        <Fields />
      </form>,
    );

    await expect(executeSubmitForm()).resolves.toEqual({
      success: false,
      message: "Unable retrieve the form element. This is a coding error.",
    });
    expect(submitted).not.toHaveBeenCalled();
  });

  it("keeps the ancestor fallback for custom refs without a form owner property", async () => {
    await expectRegisteredFieldsToSubmit(() => {
      const form = useAssistantForm<{ name: string }>();
      return <div ref={form.register("name").ref} />;
    });
  });

  describe("controlled fields", () => {
    const ControlledFields = ({
      owner,
      named = true,
    }: {
      owner?: string;
      named?: boolean;
    }) => {
      const form = useAssistantForm({
        defaultValues: { email: "ada@example.com", name: "Ada" },
      });
      return (
        <>
          {(["email", "name"] as const).map((name) => (
            <Controller
              key={name}
              control={form.control}
              name={name}
              render={({ field: { name: fieldName, ...field } }) => (
                <input
                  {...field}
                  {...(named ? { name: fieldName } : {})}
                  {...(owner ? { form: owner } : {})}
                />
              )}
            />
          ))}
        </>
      );
    };

    const renderOtherForm = () => {
      const submitted = vi.fn((event: FormEvent<HTMLFormElement>) =>
        event.preventDefault(),
      );
      render(
        <form onSubmit={submitted}>
          <input name="email" />
          <input name="name" />
          <button name="name">Save</button>
        </form>,
      );
      return submitted;
    };

    it("submits a form whose fields are all controlled", async () => {
      await expectRegisteredFieldsToSubmit(() => <ControlledFields />);
    });

    it("submits the explicit owner of controlled fields", async () => {
      const submitted = vi.fn((event: FormEvent<HTMLFormElement>) =>
        event.preventDefault(),
      );
      render(
        <>
          <ControlledFields owner="owner" />
          <form id="owner" onSubmit={submitted} />
        </>,
      );

      await expect(executeSubmitForm()).resolves.toEqual({ success: true });
      expect(submitted).toHaveBeenCalledOnce();
    });

    it.each([
      ["with", true],
      ["without", false],
    ])(
      "submits its own form when another form uses the same names, %s names on its inputs",
      async (_label, named) => {
        const otherSubmitted = renderOtherForm();

        await expectRegisteredFieldsToSubmit(() => (
          <ControlledFields named={named} />
        ));
        expect(otherSubmitted).not.toHaveBeenCalled();
      },
    );

    it("submits nothing for controlled fields outside a form", async () => {
      const otherSubmitted = renderOtherForm();
      render(<ControlledFields />);

      await expect(executeSubmitForm()).resolves.toEqual({
        success: false,
        message: "Unable retrieve the form element. This is a coding error.",
      });
      expect(otherSubmitted).not.toHaveBeenCalled();
    });

    it("submits nothing for an unmounted field", async () => {
      const otherSubmitted = renderOtherForm();
      const Step = ({ visible }: { visible: boolean }) => {
        const form = useAssistantForm({ defaultValues: { email: "" } });
        return visible ? (
          <Controller
            control={form.control}
            name="email"
            render={({ field }) => <input {...field} />}
          />
        ) : null;
      };
      const { rerender } = render(<Step visible />);
      rerender(<Step visible={false} />);

      await expect(executeSubmitForm()).resolves.toMatchObject({
        success: false,
      });
      expect(otherSubmitted).not.toHaveBeenCalled();
    });

    it("goes on to the next field when a proxy cannot reach a form control", async () => {
      const Fields = () => {
        const form = useAssistantForm({
          defaultValues: { country: "NZ", email: "ada@example.com" },
        });
        return (
          <>
            <Controller
              control={form.control}
              name="country"
              render={({ field: { ref } }) => (
                <div
                  ref={() =>
                    ref({
                      focus: () => {},
                      setCustomValidity: () => {
                        throw new TypeError("not a function");
                      },
                    })
                  }
                />
              )}
            />
            <Controller
              control={form.control}
              name="email"
              render={({ field }) => <input {...field} />}
            />
          </>
        );
      };

      await expectRegisteredFieldsToSubmit(Fields);
    });

    it("leaves the custom validity of every element as it was", async () => {
      const { container } = render(
        <form onSubmit={(event) => event.preventDefault()} noValidate>
          <ControlledFields />
          <input aria-label="other" />
        </form>,
      );
      const inputs = [...container.querySelectorAll("input")];
      inputs[0]!.setCustomValidity("Taken");
      inputs[2]!.setCustomValidity("Required");

      await expect(executeSubmitForm()).resolves.toEqual({ success: true });

      expect(inputs.map((input) => input.validationMessage)).toEqual([
        "Taken",
        "",
        "Required",
      ]);
    });
  });

  it("validates external controls before submitting their owner", async () => {
    const submitted = vi.fn((event: FormEvent<HTMLFormElement>) =>
      event.preventDefault(),
    );
    const Fields = () => {
      const form = useAssistantForm<{ name: string }>();
      return <input required form="owner" {...form.register("name")} />;
    };
    render(
      <>
        <Fields />
        <form id="owner" onSubmit={submitted} />
      </>,
    );

    await expectSubmitBlocked();
    expect(submitted).not.toHaveBeenCalled();
  });

  it("submits forms registered with nested inputs", async () => {
    await expectRegisteredFieldsToSubmit(() => {
      const form = useAssistantForm<{ profile: { name: string } }>();
      return <input {...form.register("profile.name")} />;
    });
  });

  it("continues to submit forms registered with grouped inputs", async () => {
    await expectRegisteredFieldsToSubmit(() => {
      const form = useAssistantForm<{ plan: string }>();
      return (
        <>
          <input type="radio" value="free" {...form.register("plan")} />
          <input type="radio" value="pro" {...form.register("plan")} />
        </>
      );
    });
  });

  it("reports when native form validation blocks submission", async () => {
    const onSubmit = vi.fn((event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
    });

    render(
      <form onSubmit={onSubmit}>
        <NativeRequiredField />
      </form>,
    );

    await expectSubmitBlocked();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits when native form validation is disabled", async () => {
    const onSubmit = vi.fn((event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
    });

    render(
      <form noValidate onSubmit={onSubmit}>
        <NativeRequiredField />
      </form>,
    );

    await expect(executeSubmitForm()).resolves.toEqual({
      success: true,
    });
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("submits a form with react-hook-form rules and a plain onSubmit", async () => {
    const onSubmit = vi.fn((event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
    });

    const Fields = () => {
      const form = useAssistantForm<{ name: string }>();
      return <input {...form.register("name", { required: true })} />;
    };

    render(
      <form onSubmit={onSubmit}>
        <Fields />
      </form>,
    );

    await expect(executeSubmitForm()).resolves.toEqual({ success: true });
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("reports when react-hook-form validation blocks submission", async () => {
    const onValid = vi.fn();
    const onInvalid = vi.fn();

    const { getByTestId } = render(
      <ReactHookFormRequiredForm onInvalid={onInvalid} onValid={onValid} />,
    );

    await expectSubmitBlocked();
    expect(onValid).not.toHaveBeenCalled();
    expect(onInvalid).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(getByTestId("submit-count").textContent).toBe("1");
      expect(getByTestId("name-error").textContent).toBe("invalid");
    });

    fireEvent.change(getByTestId("name-input"), {
      target: { value: "Ada" },
    });
    await waitFor(() => {
      expect(getByTestId("name-error").textContent).toBe("valid");
    });
  });

  it("reports validation blocked by a capture-phase handler", async () => {
    const onValid = vi.fn();

    render(<ReactHookFormRequiredForm capture onValid={onValid} />);

    await expectSubmitBlocked();
    expect(onValid).not.toHaveBeenCalled();
  });

  it("reports react-hook-form errors when native validation is disabled", async () => {
    const onValid = vi.fn();

    render(<ReactHookFormRequiredForm noValidate onValid={onValid} />);

    await expectSubmitBlocked();
    expect(onValid).not.toHaveBeenCalled();
  });

  it("submits forms that pass react-hook-form validation", async () => {
    const onValid = vi.fn();

    render(<ReactHookFormRequiredForm defaultName="Ada" onValid={onValid} />);

    await expect(executeSubmitForm()).resolves.toEqual({ success: true });
    await waitFor(() => expect(onValid).toHaveBeenCalledOnce());
  });

  it("does not let user submissions settle a pending assistant submission", async () => {
    type FormValues = { name: string };
    let validationCount = 0;
    let resolveAssistantValidation: (
      result: ResolverResult<FormValues>,
    ) => void = () => {};
    const resolver: Resolver<FormValues> = (values) => {
      validationCount += 1;
      if (validationCount === 1) {
        return new Promise((resolve) => {
          resolveAssistantValidation = resolve;
        });
      }
      return Promise.resolve({ values, errors: {} });
    };
    const onValid = vi.fn();

    const Form = () => {
      const form = useAssistantForm<FormValues>({
        defaultValues: { name: "" },
        resolver,
      });
      return (
        <form
          data-testid="concurrent-form"
          onSubmit={form.handleSubmit(onValid)}
        >
          <input data-testid="concurrent-name" {...form.register("name")} />
        </form>
      );
    };
    const { getByTestId } = render(<Form />);

    let assistantSubmitSettled = false;
    const assistantSubmit = executeSubmitForm().finally(() => {
      assistantSubmitSettled = true;
    });
    await waitFor(() => expect(validationCount).toBe(1));

    fireEvent.change(getByTestId("concurrent-name"), {
      target: { value: "Ada" },
    });
    fireEvent.submit(getByTestId("concurrent-form"));
    await waitFor(() => {
      expect(validationCount).toBe(2);
      expect(onValid).toHaveBeenCalledOnce();
    });
    expect(assistantSubmitSettled).toBe(false);

    resolveAssistantValidation({
      values: {},
      errors: { name: { type: "required", message: "Name is required" } },
    });
    await expect(assistantSubmit).resolves.toEqual({
      success: false,
      message: "The form contains invalid fields and was not submitted.",
    });
  });

  it("settles a pending assistant submission when the form unmounts", async () => {
    type FormValues = { name: string };
    let resolveValidation!: (result: ResolverResult<FormValues>) => void;
    const resolver: Resolver<FormValues> = vi.fn(
      () =>
        new Promise<ResolverResult<FormValues>>((resolve) => {
          resolveValidation = resolve;
        }),
    );
    const onValid = vi.fn();
    const Form = () => {
      const form = useAssistantForm<FormValues>({ resolver });
      return (
        <form onSubmit={form.handleSubmit(onValid)}>
          <input {...form.register("name")} />
        </form>
      );
    };
    const { unmount } = render(<Form />);

    const assistantSubmit = executeSubmitForm();
    await waitFor(() => expect(resolver).toHaveBeenCalledOnce());

    unmount();

    await expect(assistantSubmit).resolves.toEqual({
      success: false,
      message: "The form is no longer available.",
    });

    await act(async () => {
      resolveValidation({ values: { name: "Ada" }, errors: {} });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(onValid).not.toHaveBeenCalled();
  });

  it("reports when requestSubmit does not dispatch a submit event", async () => {
    const requestSubmit = vi
      .spyOn(HTMLFormElement.prototype, "requestSubmit")
      .mockImplementation(() => {});
    try {
      render(
        <form noValidate>
          <NativeRequiredField />
        </form>,
      );

      await expect(executeSubmitForm()).resolves.toEqual({
        success: false,
        message: "The form did not accept the submission.",
      });
    } finally {
      requestSubmit.mockRestore();
    }
  });

  it("propagates errors when requestSubmit throws", async () => {
    const error = new Error("requestSubmit unavailable");
    const requestSubmit = vi
      .spyOn(HTMLFormElement.prototype, "requestSubmit")
      .mockImplementation(() => {
        throw error;
      });
    try {
      render(
        <form noValidate>
          <NativeRequiredField />
        </form>,
      );

      await expect(executeSubmitForm()).rejects.toBe(error);
    } finally {
      requestSubmit.mockRestore();
    }
  });
});

const NativeRequiredField = () => {
  const form = useAssistantForm<{ name: string }>();
  return <input required {...form.register("name")} />;
};

const ReactHookFormRequiredForm = ({
  capture = false,
  defaultName = "",
  onInvalid,
  onValid,
  noValidate,
}: {
  capture?: boolean | undefined;
  defaultName?: string | undefined;
  onInvalid?: (() => void) | undefined;
  onValid: () => void;
  noValidate?: boolean | undefined;
}) => {
  const form = useAssistantForm<{ name: string }>({
    defaultValues: { name: defaultName },
  });
  const handleSubmit = form.handleSubmit(onValid, onInvalid);
  return (
    <form
      noValidate={noValidate}
      onSubmit={capture ? undefined : handleSubmit}
      onSubmitCapture={capture ? handleSubmit : undefined}
    >
      <input
        data-testid="name-input"
        {...form.register("name", { required: true })}
      />
      <output data-testid="submit-count">{form.formState.submitCount}</output>
      <output data-testid="name-error">
        {form.formState.errors.name ? "invalid" : "valid"}
      </output>
    </form>
  );
};
