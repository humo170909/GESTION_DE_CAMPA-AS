import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("Correo no válido"),
  password: z.string().min(8, "Mínimo 8 caracteres"),
});

export const registerSchema = loginSchema.extend({
  fullName: z.string().trim().min(2, "Escribe tu nombre").max(80),
});

export type AuthState = { error?: string; ok?: string };
