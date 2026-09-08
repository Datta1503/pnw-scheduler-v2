import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const USERNAME = process.env.ADMIN_USERNAME || "nat";
const PASSWORD = process.env.ADMIN_PASSWORD || "natpass";
const NAME = process.env.ADMIN_NAME || "Nat";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const username = USERNAME.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { username } });

  if (existing) {
    console.log(`SKIP admin "${username}" already exists (id ${existing.id})`);
    return;
  }

  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  const created = await prisma.user.create({
    data: {
      name: NAME,
      username,
      passwordHash,
      role: "admin",
      active: true,
      mustChangePassword: false,
    },
  });

  console.log(`OK created admin "${created.username}" (id ${created.id})`);
}

main()
  .catch((error) => {
    console.error("FAIL", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
