import { type NextRequest, NextResponse } from "next/server";
import {
  type CreateTheme,
  DEFAULT_THEME,
  decodeTheme,
  presetById,
  themeRegistryItem,
} from "@/components/pages/library/create/create-theme";

export function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const presetId = searchParams.get("preset");
  const encoded = searchParams.get("c");

  let theme: CreateTheme;

  if (presetId) {
    const preset = presetById(presetId);
    if (!preset) {
      return NextResponse.json(
        { error: `Preset "${presetId}" not found` },
        { status: 404 },
      );
    }
    theme = preset.theme;
  } else if (encoded) {
    try {
      theme = decodeTheme(encoded);
    } catch {
      return NextResponse.json(
        { error: "Invalid theme encoding" },
        { status: 400 },
      );
    }
  } else {
    theme = DEFAULT_THEME;
  }

  return NextResponse.json(themeRegistryItem(theme), {
    headers: {
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
