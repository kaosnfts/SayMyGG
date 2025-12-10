import "dotenv/config";
import path from "node:path";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  // onde está o schema do Prisma
  schema: path.join("prisma", "schema.prisma"),

  // onde vão ficar as migrations e qual comando roda o seed
  migrations: {
    path: path.join("prisma", "migrations"),
    // vamos usar o seed.cjs que criamos
    seed: "node prisma/seed.cjs",
  },

  // aqui entra a URL do banco (antes ficava no schema.prisma)
  datasource: {
    url: env("DATABASE_URL"),
  },
});
