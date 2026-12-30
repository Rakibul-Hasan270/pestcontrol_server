import { PrismaClient } from "@prisma/client";

export const seedSuperAdmin = async (prisma: PrismaClient) => {
  const existingAdmin = await prisma.user.findFirst({
    where: { role: "SUPER_ADMIN" },
  });
  if (existingAdmin) {
    console.log("Super Admin already exists");
    return;
  }

  const phone = process.env.SUPER_ADMIN_PHONE;
  if (!phone) {
    console.warn("SUPER_ADMIN_PHONE is not configured; skipping super-admin bootstrap");
    return;
  }
  if (!/^\+[1-9]\d{6,14}$/.test(phone)) {
    throw new Error("SUPER_ADMIN_PHONE must use E.164 international format");
  }

  await prisma.$transaction(async (tx) => {
    const existingPhoneIdentity = await tx.authIdentity.findUnique({
      where: {
        provider_providerUid: { provider: "PHONE_OTP", providerUid: phone },
      },
      select: { id: true },
    });
    if (existingPhoneIdentity) {
      throw new Error(
        "SUPER_ADMIN_PHONE is already linked to an account; promote that account explicitly.",
      );
    }

    const existingPhoneUser = await tx.user.findFirst({
      where: { phone },
      select: { id: true },
    });
    if (existingPhoneUser) {
      throw new Error(
        "SUPER_ADMIN_PHONE already belongs to an account; link or promote that account explicitly.",
      );
    }

    const admin = await tx.user.create({
      data: { phone, role: "SUPER_ADMIN", isVerified: false },
      select: { id: true },
    });
    await tx.authIdentity.create({
      data: { provider: "PHONE_OTP", providerUid: phone, userId: admin.id },
    });
  });
  console.log("Super Admin created");
};
