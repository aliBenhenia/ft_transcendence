import { redirect } from "next/navigation";

// No landing page: people go straight to sign in (signed-in players are sent on to the dashboard).
export default function Home() {
  redirect("/signin");
}
