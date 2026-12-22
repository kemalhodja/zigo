import { redirect } from "next/navigation";

export const metadata = {
  title: "Zigo",
};

export default function PublicQuestionPage() {
  redirect("/");
}
