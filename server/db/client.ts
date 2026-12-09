// Fábrica del cliente Prisma, compartida por el servidor y los tests.
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "../generated/prisma/client";

export type Db = PrismaClient;

export function createPrisma(url: string): Db {
  return new PrismaClient({ adapter: new PrismaMariaDb(url) });
}
