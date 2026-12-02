import { redirect } from "next/navigation";

export const instant = false;

export default function LibraryPage(): never {
  redirect("/library/components");
}
