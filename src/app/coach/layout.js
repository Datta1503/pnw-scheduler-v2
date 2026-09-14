import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import NavBar from "@/components/NavBar";

export default async function CoachLayout({ children }) {
  const user = await currentUser();

  if (!user) redirect("/login?role=coach");
  if (user.role !== "coach") redirect("/" + user.role);

  return (
    <div className="min-h-screen bg-neutral-100">
      <NavBar user={user} />
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}
