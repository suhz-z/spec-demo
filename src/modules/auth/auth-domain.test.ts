import { describe, expect, it } from "vitest";

import {
  signIn,
  signUp,
  signInInputSchema,
  signUpInputSchema,
  type NewUser,
  type UserRecord,
  type UserRepository,
} from "./auth-domain";
import { hashPassword } from "./password";

function createRepository(seed: UserRecord[] = []): UserRepository {
  const records = [...seed];
  return {
    async findByEmail(email) {
      return records.find((record) => record.email === email) ?? null;
    },
    async findById(id) {
      return records.find((record) => record.id === id) ?? null;
    },
    async create(input: NewUser) {
      if (records.some((record) => record.email === input.email)) return "duplicate";
      const record: UserRecord = { ...input, id: `user-${records.length + 1}`, active: true };
      records.push(record);
      return record;
    },
  };
}

const input = {
  fullName: "Asha Buyer",
  email: "ASHA@Example.COM",
  password: "a-secure-password",
};

describe("customer account domain", () => {
  it("normalises email and never exposes the password hash in results", async () => {
    const result = await signUp(signUpInputSchema.parse(input), createRepository());

    expect(result.kind).toBe("created");
    if (result.kind !== "created") return;
    expect(result.user).toEqual({
      id: "user-1",
      email: "asha@example.com",
      fullName: "Asha Buyer",
    });
    expect(JSON.stringify(result)).not.toContain("passwordHash");
  });

  it("reports duplicate email without creating a second account", async () => {
    const repository = createRepository();
    const parsed = signUpInputSchema.parse(input);
    expect((await signUp(parsed, repository)).kind).toBe("created");
    expect(await signUp(parsed, repository)).toEqual({ kind: "duplicate" });
  });

  it("signs in with the correct password and rejects wrong or unknown credentials", async () => {
    const repository = createRepository();
    await signUp(signUpInputSchema.parse(input), repository);

    const credentials = signInInputSchema.parse({
      email: input.email,
      password: input.password,
    });
    const signedIn = await signIn(credentials, repository);
    expect(signedIn.kind).toBe("signed_in");

    const wrong = await signIn({ ...credentials, password: "wrong-password" }, repository);
    expect(wrong).toEqual({ kind: "invalid_credentials" });

    const unknown = await signIn({ ...credentials, email: "nobody@example.com" }, repository);
    expect(unknown).toEqual({ kind: "invalid_credentials" });
  });

  it("refuses sign-in for a deactivated account", async () => {
    const repository = createRepository([
      {
        id: "inactive",
        email: "inactive@example.com",
        fullName: "Inactive Buyer",
        passwordHash: hashPassword(input.password),
        active: false,
      },
    ]);

    expect(
      await signIn({ email: "inactive@example.com", password: input.password }, repository),
    ).toEqual({ kind: "invalid_credentials" });
  });

  it("reports repository failures as unavailable", async () => {
    const broken: UserRepository = {
      async findByEmail() {
        throw new Error("database down");
      },
      async findById() {
        return null;
      },
      async create() {
        throw new Error("database down");
      },
    };

    expect((await signUp(signUpInputSchema.parse(input), broken)).kind).toBe("unavailable");
    expect(
      (
        await signIn(
          signInInputSchema.parse({
            email: input.email,
            password: input.password,
          }),
          broken,
        )
      ).kind,
    ).toBe("unavailable");
  });

  it("validates input at the boundary", () => {
    expect(signUpInputSchema.safeParse({ ...input, password: "short" }).success).toBe(false);
    expect(signInInputSchema.safeParse({ email: "not-an-email", password: "x" }).success).toBe(
      false,
    );
  });
});
