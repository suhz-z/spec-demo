import { z } from "zod";

import { equaliseUnknownPassword, hashPassword, verifyPassword } from "./password";

export const signUpInputSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z
    .email()
    .max(320)
    .transform((email) => email.toLowerCase()),
  password: z.string().min(10).max(128),
});

export const signInInputSchema = z.object({
  email: z
    .email()
    .max(320)
    .transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(128),
});

export type SignUpInput = z.infer<typeof signUpInputSchema>;
export type SignInInput = z.infer<typeof signInInputSchema>;

export type UserRecord = {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  active: boolean;
};

export type PublicUser = {
  id: string;
  email: string;
  fullName: string;
};

export type NewUser = Pick<UserRecord, "email" | "fullName" | "passwordHash">;

export interface UserRepository {
  findByEmail(email: string): Promise<UserRecord | null>;
  findById(id: string): Promise<UserRecord | null>;
  /** Returns "duplicate" when the unique email index rejects the insert. */
  create(input: NewUser): Promise<UserRecord | "duplicate">;
}

export type SignUpResult =
  { kind: "created"; user: PublicUser } | { kind: "duplicate" } | { kind: "unavailable" };

export type SignInResult =
  | { kind: "signed_in"; user: PublicUser }
  | { kind: "invalid_credentials" }
  | { kind: "unavailable" };

function toPublicUser(user: UserRecord): PublicUser {
  return { id: user.id, email: user.email, fullName: user.fullName };
}

export async function signUp(
  input: SignUpInput,
  repository: UserRepository,
): Promise<SignUpResult> {
  const passwordHash = hashPassword(input.password);
  let created: UserRecord | "duplicate";
  try {
    created = await repository.create({
      email: input.email,
      fullName: input.fullName,
      passwordHash,
    });
  } catch {
    return { kind: "unavailable" };
  }
  return created === "duplicate"
    ? { kind: "duplicate" }
    : { kind: "created", user: toPublicUser(created) };
}

export async function signIn(
  input: SignInInput,
  repository: UserRepository,
): Promise<SignInResult> {
  let user: UserRecord | null;
  try {
    user = await repository.findByEmail(input.email);
  } catch {
    return { kind: "unavailable" };
  }

  // Do not reveal whether an email is registered, and spend a comparable amount
  // of work on unknown accounts as on real ones.
  if (!user) {
    equaliseUnknownPassword(input.password);
    return { kind: "invalid_credentials" };
  }
  if (!verifyPassword(input.password, user.passwordHash) || !user.active) {
    return { kind: "invalid_credentials" };
  }
  return { kind: "signed_in", user: toPublicUser(user) };
}
