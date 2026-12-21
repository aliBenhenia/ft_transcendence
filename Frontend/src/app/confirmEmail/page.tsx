import { redirect } from "next/navigation";

// Accounts work without confirming the email; old links lead to the sign-in page.
export default function ConfirmEmail() {
  redirect("/signin");
}
