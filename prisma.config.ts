// Prisma CLI configuration (migrations, seed, database URL).
// Prisma does not read .env by itself, so load it here.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Optional so `prisma generate` works during builds without a database.
    url: process.env.DATABASE_URL,
  },
});
