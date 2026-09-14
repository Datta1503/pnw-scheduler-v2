import Link from "next/link";
import ContactsDirectory from "@/app/admin/contacts/ContactsDirectory";

export const metadata = {
  title: "Contacts · PNW Athletics Scheduler",
};

export default function CoachContactsPage() {
  return (
    <div>
      <div className="mb-6">
        <Link
          href="/coach"
          className="text-sm text-neutral-500 transition hover:text-neutral-900"
        >
          &larr; Home
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-neutral-900">
          Contacts
        </h1>
        <p className="mt-1 text-neutral-500">
          Everyone you might need to reach on game day. Tap a number to call.
        </p>
      </div>

      <ContactsDirectory />
    </div>
  );
}
