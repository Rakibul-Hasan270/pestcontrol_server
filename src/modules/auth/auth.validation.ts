import { z } from "zod";

export const UpdateProfileSchema = z
  .object({
    firstName: z.string().trim().max(80).optional(),
    lastName: z.string().trim().max(80).optional(),
    email: z.union([z.string().email().max(254), z.literal("")]).optional(),
  })
  .strict()
  .refine((profile) => Object.keys(profile).length > 0, {
    message: "At least one profile field is required",
  });

export const FirebaseIdTokenSchema = z
  .object({ idToken: z.string().min(1) })
  .strict();

export const PhoneLinkRequestSchema = z
  .object({ phone: z.string().regex(/^\+[1-9]\d{6,14}$/) })
  .strict();

export const PhoneLinkVerifySchema = PhoneLinkRequestSchema.extend({
  otp: z.string().regex(/^\d{4}$/),
}).strict();
