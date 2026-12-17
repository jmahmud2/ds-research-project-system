/**
 * First staff account on a new database. Password is that person's EID.
 * Do not use seed-demo.ts on a live host (that script upserts laptop test EIDs).
 *
 *   npx tsx scripts/bootstrap-staff.ts --eid=chuchung --firstName=Ken --lastName=CHUNG --email=chuchung@cityu.edu.hk
 */
import "dotenv/config";
import { prisma } from "../database/client.js";
import { defaultPasswordFor, hashPassword } from "../utils/password.js";

function arg(name: string) {
  const prefix = `--${name}=`;
  const raw = process.argv.find((item) => item.startsWith(prefix));
  return raw ? raw.slice(prefix.length).trim() : "";
}

async function main() {
  const eid = arg("eid");
  const firstName = arg("firstName");
  const lastName = arg("lastName").toUpperCase();
  const email = arg("email");
  if (!eid || !firstName || !lastName || !email) {
    throw new Error(
      "Required: --eid= --firstName= --lastName= --email=  (default password is the EID; it is not printed)",
    );
  }

  const passwordHash = await hashPassword(defaultPasswordFor("staff", eid));
  await prisma.user.upsert({
    where: { eid },
    update: { firstName, lastName, email, passwordHash, role: "staff" },
    create: { eid, firstName, lastName, email, passwordHash, role: "staff" },
  });
  console.log(`Staff ${eid} is ready. Sign in with that EID. The default password is the EID.`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
