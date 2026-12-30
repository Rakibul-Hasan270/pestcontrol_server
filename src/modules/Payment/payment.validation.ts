// payment.validation.ts
import { z } from "zod";

export const createZiinaPaymentSchema = z.object({
  order_id: z.string().min(1),
});
