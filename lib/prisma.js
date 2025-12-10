// lib/prisma.js

import { PrismaClient } from "../prisma/generated/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL não está definida. Crie um arquivo .env na raiz com: DATABASE_URL="file:./prisma/dev.db"'
  );
}

// Cria o adapter do SQLite apontando para o mesmo DATABASE_URL
const adapter = new PrismaBetterSqlite3({
  url: databaseUrl,
});

let prisma;

if (process.env.NODE_ENV === "production") {
  // em produção, um client único
  prisma = new PrismaClient({ adapter });
} else {
  // em dev, reaproveita o client entre reloads
  if (!global.prisma) {
    global.prisma = new PrismaClient({ adapter });
  }
  prisma = global.prisma;
}

export default prisma;
