import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const username = (process.argv[2] || "").trim().toLowerCase();
const password = process.argv[3] || "";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  if (!username || !password) {
    console.error("Usage: npm run set-password -- <username> <password>");
    process.exitCode = 1;
    return;
  }

  if (password.length < 8) {
    console.error("FAIL use at least 8 characters");
    process.exitCode = 1;
    return;
  }

  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) {
    console.error("FAIL no user named " + username);
    process.exitCode = 1;
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, mustChangePassword: false },
  });

  console.log("OK password changed for " + username);
}

main()
  .catch((error) => {
    console.error("FAIL", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
