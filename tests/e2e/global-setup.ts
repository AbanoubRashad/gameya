import { execSync } from "node:child_process";

/** Fresh demo data before every e2e run (slot 5 of the forming 20k/10m circle must be free). */
export default function globalSetup() {
  if (process.env.E2E_SKIP_SEED) return;
  execSync("npx prisma db seed", { stdio: "inherit" });
}
