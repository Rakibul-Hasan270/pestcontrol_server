import { Prisma } from "@prisma/client";
import jwt from "jsonwebtoken";
import { envVars } from "../../config/env";
import AppError from "../../shared/errors/AppError";
import { prisma } from "../../database/prisma";

export const sessionUserSelect = {
  id: true,
  phone: true,
  firstName: true,
  lastName: true,
  email: true,
  role: true,
  isVerified: true,
} as const;

export type SessionUser = Prisma.UserGetPayload<{
  select: typeof sessionUserSelect;
}>;

export const issueAppToken = (user: SessionUser) =>
  jwt.sign(
    {
      id: user.id,
      phone: user.phone,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    },
    envVars.JWT_ACCESS_SECRET,
    { expiresIn: "7d" },
  );

export const getOrCreatePhoneUser = async (phone: string) =>
  prisma.$transaction(async (tx) => {
    const identity = await tx.authIdentity.findUnique({
      where: {
        provider_providerUid: { provider: "PHONE_OTP", providerUid: phone },
      },
    });

    let user = identity
      ? await tx.user.findUnique({
          where: { id: identity.userId },
          select: sessionUserSelect,
        })
      : await tx.user.findFirst({
          where: { phone },
          select: sessionUserSelect,
        });

    if (identity && !user) {
      throw new AppError(409, "Phone identity is not linked to an account");
    }

    if (!user) {
      user = await tx.user.create({
        data: { phone, isVerified: true, registeredViaOtp: true },
        select: sessionUserSelect,
      });
    } else if (!user.isVerified) {
      user = await tx.user.update({
        where: { id: user.id },
        data: { isVerified: true },
        select: sessionUserSelect,
      });
    }

    if (!identity) {
      await tx.authIdentity.create({
        data: { provider: "PHONE_OTP", providerUid: phone, userId: user.id },
      });
    }

    return user;
  });