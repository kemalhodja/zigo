import { redirect } from "next/navigation";

export default function BlockGameRemovedPage() {
  redirect("/games");
}
