import bcrypt from "bcrypt";
import crypto from "crypto";
import { prisma } from "../lib/prisma";
import { signAccessToken } from "../lib/jwt";
import { config } from "../lib/config";
import type { LoginInput, RegisterInput } from "../schemas/auth.schema";

const BCRYPT_ROUNDS = 12;

// ── Helpers ───────────────────────────────────────────────────────────────────

function splitFullname(fullname: string): { firstName: string; lastName: string } {
  const parts = fullname.trim().split(/\s+/);
  const firstName = parts[0] ?? "";
  const lastName  = parts.slice(1).join(" ") || firstName;
  return { firstName, lastName };
}

function buildUserResponse(user: { id: number; email: string; fullname: string; role: string }, token: string) {
  const { firstName, lastName } = splitFullname(user.fullname);
  return {
    id:        user.id,
    username:  user.email,  // admin frontend uses "username" = email
    firstName,
    lastName,
    role:      user.role.charAt(0).toUpperCase() + user.role.slice(1),
    token,
  };
}

// ── Login ─────────────────────────────────────────────────────────────────────

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.username } });
  if (!user) throw new Error("Username or password is incorrect");

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) throw new Error("Username or password is incorrect");

  const token = signAccessToken({ sub: user.id, role: user.role });
  await storeRefreshToken(user.id);

  return buildUserResponse(user, token);
}

// ── Register ──────────────────────────────────────────────────────────────────

export async function registerUser(input: RegisterInput) {
  const exists = await prisma.user.findUnique({ where: { email: input.email } });
  if (exists) throw new Error("Email already registered");

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      email:        input.email,
      fullname:     input.fullname,
      passwordHash,
      role:         "admin",
    },
  });

  const token = signAccessToken({ sub: user.id, role: user.role });
  return buildUserResponse(user, token);
}

// ── Logout ────────────────────────────────────────────────────────────────────

export async function logoutUser(userId?: number) {
  if (userId) {
    await prisma.refreshToken.updateMany({
      where: { userId, revoked: false },
      data:  { revoked: true },
    });
  }
}

// ── Forgot password (stub — send email in production) ─────────────────────────

export async function forgotPassword(username: string): Promise<void> {
  // Find user silently to avoid user enumeration
  await prisma.user.findUnique({ where: { email: username } });
  // TODO: generate reset token, send email
}

// ── Refresh token ─────────────────────────────────────────────────────────────

export async function refreshAccessToken(tokenHash: string) {
  const record = await prisma.refreshToken.findFirst({
    where: { tokenHash, revoked: false },
    include: { user: true },
  });

  if (!record || record.expiresAt < new Date()) {
    throw new Error("Invalid or expired refresh token");
  }

  // Rotate: revoke old, issue new
  await prisma.refreshToken.update({ where: { id: record.id }, data: { revoked: true } });
  const newToken = signAccessToken({ sub: record.user.id, role: record.user.role });
  await storeRefreshToken(record.user.id);

  return { token: newToken };
}

async function storeRefreshToken(userId: number) {
  const raw = crypto.randomBytes(40).toString("hex");
  const hash = crypto.createHash("sha256").update(raw).digest("hex");
  const days7 = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await prisma.refreshToken.create({
    data: { userId, tokenHash: hash, expiresAt: days7 },
  });

  return raw; // sent as httpOnly cookie
}
