import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().min(1),   // email used as username (matches admin mock)
  password: z.string().min(1),
});

export const registerSchema = z.object({
  fullname: z.string().min(2).max(100),
  email:    z.string().email(),
  password: z.string().min(8).max(100),
});

export const forgotPasswordSchema = z.object({
  username: z.string().min(1), // email
});

// Shape returned to the admin frontend (must match the mock exactly)
export const authUserResponseSchema = z.object({
  id:        z.number(),
  username:  z.string(),   // email
  firstName: z.string(),
  lastName:  z.string(),
  role:      z.string(),
  token:     z.string(),
});

export type LoginInput    = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
