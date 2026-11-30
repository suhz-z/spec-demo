import "server-only";

import { eq } from "drizzle-orm";

import { getDb } from "@/db/client";
import { users } from "@/db/schema";

import type { NewUser, UserRecord, UserRepository } from "./auth-domain";
import { isUniqueViolation } from "./db-errors";

function toRecord(row: {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  active: boolean;
}): UserRecord {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    passwordHash: row.passwordHash,
    active: row.active,
  };
}

export const userRepository: UserRepository = {
  async findByEmail(email) {
    const [row] = await getDb().select().from(users).where(eq(users.email, email)).limit(1);
    return row ? toRecord(row) : null;
  },

  async findById(id) {
    const [row] = await getDb().select().from(users).where(eq(users.id, id)).limit(1);
    return row ? toRecord(row) : null;
  },

  async create(input: NewUser) {
    try {
      const [row] = await getDb().insert(users).values(input).returning({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        passwordHash: users.passwordHash,
        active: users.active,
      });
      if (!row) throw new Error("User insert returned no row");
      return toRecord(row);
    } catch (error) {
      if (isUniqueViolation(error)) return "duplicate";
      throw error;
    }
  },
};
