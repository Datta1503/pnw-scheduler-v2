import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const nat = await prisma.user.findUnique({ where: { username: "nat" } });

  if (!nat) {
    console.error("FAIL no user named nat. Run create-admin first.");
    process.exitCode = 1;
    return;
  }

  console.log("Keeping user id " + nat.id + " (" + nat.name + ")");

  const steps = [
    ["reminderLog", () => prisma.reminderLog.deleteMany({})],
    ["availabilityPosition", () => prisma.availabilityPosition.deleteMany({})],
    ["availability", () => prisma.availability.deleteMany({})],
    ["gamePosition", () => prisma.gamePosition.deleteMany({})],
    ["gameStaff", () => prisma.gameStaff.deleteMany({})],
    ["game", () => prisma.game.deleteMany({})],
    ["notification", () => prisma.notification.deleteMany({})],
    ["pushSubscription", () => prisma.pushSubscription.deleteMany({})],
    ["staffMember", () => prisma.staffMember.deleteMany({})],
    ["staffRole", () => prisma.staffRole.deleteMany({})],
    ["contact", () => prisma.contact.deleteMany({})],
    ["position", () => prisma.position.deleteMany({})],
    ["location", () => prisma.location.deleteMany({})],
    ["user", () => prisma.user.deleteMany({ where: { id: { not: nat.id } } })],
    ["sport", () => prisma.sport.deleteMany({})],
  ];

  for (const step of steps) {
    const result = await step[1]();
    console.log("  " + step[0] + ": " + result.count + " deleted");
  }

  await prisma.user.update({
    where: { id: nat.id },
    data: { sportId: null },
  });

  const remaining = await prisma.user.count();
  console.log("OK users remaining: " + remaining);
}

main()
  .catch((error) => {
    console.error("FAIL", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
