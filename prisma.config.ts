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
    // Migrations need a direct connection. Neon's Vercel integration provides
    // one as DATABASE_URL_UNPOOLED; DATABASE_URL may go through a pooler.
    // Optional so `prisma generate` works without a database.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL,
  },
});
