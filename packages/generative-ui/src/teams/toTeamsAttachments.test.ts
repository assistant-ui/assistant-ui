import { describe, expect, it } from "vitest";
import { toTeamsAttachments } from "./toTeamsAttachments";
import { PAYLOAD_SOFT_CAP } from "./constants";

describe("toTeamsAttachments payload budget", () => {
  it("warns on the aggregate carousel size even when no single card exceeds the soft cap", () => {
    const value = "x".repeat(45000);
    const { attachments, warnings } = toTeamsAttachments({
      $type: "Carousel",
      children: [
        { $type: "Card", title: "A", children: { $type: "Markdown", value } },
        { $type: "Card", title: "B", children: { $type: "Markdown", value } },
      ],
    });
    expect(attachments).toHaveLength(2);
    for (const attachment of attachments) {
      expect(JSON.stringify(attachment.content).length).toBeLessThanOrEqual(
        PAYLOAD_SOFT_CAP,
      );
    }
    expect(
      warnings.some(
        (warning) =>
          warning.code === "advisory" && warning.component === "Root",
      ),
    ).toBe(false);
    expect(warnings).toContainEqual(
      expect.objectContaining({
        code: "advisory",
        component: "Carousel",
        detail: expect.stringContaining(
          `over the ${PAYLOAD_SOFT_CAP}-byte soft budget`,
        ),
      }),
    );
  });
});

describe("toTeamsAttachments root carousel children", () => {
  it("reports a renderable non-card child instead of dropping it silently", () => {
    const { attachments, warnings } = toTeamsAttachments({
      $type: "Carousel",
      children: [
        { $type: "Text", value: "lost" },
        { $type: "Card", title: "kept" },
      ],
    });
    expect(attachments).toHaveLength(1);
    expect(warnings).toContainEqual({
      code: "dropped",
      component: "Carousel",
      detail: "1 non-card child was dropped.",
    });
  });

  it("keeps the card and forwards the dropped warnings of the unknown children around it", () => {
    const { attachments, warnings } = toTeamsAttachments({
      $type: "Carousel",
      children: [
        { $type: "MysteryBefore" },
        { $type: "Card", title: "kept" },
        { $type: "MysteryAfter" },
      ],
    });
    expect(attachments).toHaveLength(1);
    expect(attachments[0]?.content.body).toMatchObject([
      { type: "Container", items: [{ text: "kept" }] },
    ]);
    expect(warnings).toEqual([
      {
        code: "dropped",
        component: "MysteryBefore",
        detail: "Unknown component type was dropped.",
      },
      {
        code: "dropped",
        component: "MysteryAfter",
        detail: "Unknown component type was dropped.",
      },
      {
        code: "dropped",
        component: "Carousel",
        detail: "2 non-card children were dropped.",
      },
    ]);
  });

  it("stays silent for a child that renders nothing anyway", () => {
    const { warnings } = toTeamsAttachments({
      $type: "Carousel",
      children: [{ $type: "Spacer" }, { $type: "Card", title: "kept" }],
    });
    expect(warnings).toEqual([]);
  });
});
