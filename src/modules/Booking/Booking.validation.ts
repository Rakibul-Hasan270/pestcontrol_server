import { z } from "zod";

export const BookingStatusEnum = z.enum([
  "Pending",
  "Upcoming",
  "Delivered",
  "Cancelled",
  "Unpaid",
]);

export const MethodEnum = z.enum(["Online", "CashOnDelivery"]);

const OptionalCoordinateSchema = z.preprocess(
  (value) => {
    if (value === null) return undefined;
    if (typeof value === "string") {
      const trimmed = value.trim();
      return trimmed === "" ? undefined : Number(trimmed);
    }
    return value;
  },
  z.number().finite().optional(),
);

export const BookingCreateSchema = z.object({
  propertyItemIds: z.array(z.string().min(1)).min(1),
  date: z.string().min(1),
  time: z.string().min(1),
  address: z.string().min(1),
  paymentMethod: MethodEnum,
  promoCode: z.string().optional(),
  longitude: OptionalCoordinateSchema,
  latitude: OptionalCoordinateSchema,
});

export const BookingAdminUpdateSchema = z.object({
  date: z.string().optional(),
  time: z.string().optional(),
  address: z.string().optional(),
  status: BookingStatusEnum.optional(),
  paymentStatus: z.string().optional(),
  paymentMethod: MethodEnum.optional(),
  totalPay: z.number().nonnegative().optional(),
}).strict();

export const BookingUserUpdateSchema = z.object({
  date: z.string().min(1).optional(),
  time: z.string().min(1).optional(),
  address: z.string().min(1).optional(),
  paymentMethod: MethodEnum.optional(),
  status: z.literal("Cancelled").optional(),
}).strict();
