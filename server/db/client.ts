// Fábrica del cliente Prisma. Sin dependencias de Electron para poder
// reutilizarla en tests y en scripts de Node.
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client";

export type Db = PrismaClient;

export function createPrisma(url: string): Db {
  return new PrismaClient({ adapter: new PrismaMariaDb(url) });
}
