import Link from "next/link";
import { currentUser } from "@/lib/auth";
import NotificationList from "./NotificationList";
import PushToggle from "@/components/PushToggle";

export const metadata = {
  title: "Notifications · PNW Athletics Scheduler",
};

export default async function NotificationsPage() {
  const user = await currentUser();

  return (
    <div>
      <div className="mb-6">
        <Link
          href={"/" + user.role}
          className="text-sm text-neutral-500 transition hover:text-neutral-900"
        >
          &larr; Home
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-neutral-900">
          Notifications
        </h1>
      </div>

      <div className="mb-6">
        <PushToggle />
      </div>

      <NotificationList />
    </div>
  );
}
