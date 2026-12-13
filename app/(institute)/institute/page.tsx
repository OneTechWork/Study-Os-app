import { redirect } from "next/navigation";

export const instant = false;

export default function InstituteRootPage() {
  redirect("/institute/dashboard");
}
