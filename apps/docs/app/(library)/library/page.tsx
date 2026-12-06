import { redirect } from "@farm.js/core/navigation";

export const instant = false;

export default function LibraryPage(): never {
  redirect("/library/components");
}
