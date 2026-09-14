import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import NavBar from "@/components/NavBar";

export default async function NotificationsLayout({ children }) {
  const user = await currentUser();

  if (!user) redirect("/login");

  return (
    <div className="min-h-screen bg-neutral-100">
      <NavBar user={user} />
      <main className="mx-auto max-w-2xl px-4 py-8">{children}</main>
    </div>
  );
}
