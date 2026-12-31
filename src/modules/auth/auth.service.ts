import { prisma } from "../../database/prisma";
import AppError from "../../shared/errors/AppError";

const updateProfile = async (
  userId: string,
  payload: { firstName?: string; lastName?: string; email?: string },
) => {
  const result = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(payload.firstName && { firstName: payload.firstName }),
      ...(payload.lastName && { lastName: payload.lastName }),
      ...(payload.email && { email: payload.email }),
    },
    select: {
      id: true,
      phone: true,
      firstName: true,
      lastName: true,
      email: true,
      role: true,
      isVerified: true,
    },
  });

  return result;
};

const deleteAccount = async (
  targetUserId: string,
  requesterId: string,
  requesterRole: string,
) => {
  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) throw new AppError(404, "User not found");
  if (requesterRole === "USER" && targetUserId !== requesterId) {
    throw new AppError(403, "You can only delete your own account");
  }
  if (target.role === "SUPER_ADMIN" && requesterRole !== "SUPER_ADMIN") {
    throw new AppError(403, "Only a super admin can delete a super admin");
  }

  await prisma.user.delete({ where: { id: targetUserId } });
  return { id: targetUserId };
};

const changeRole = async (userId: string, requestedRole: unknown) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new AppError(404, "User not found");
  }

  if (user.role === "SUPER_ADMIN") {
    throw new AppError(403, "Super admin roles cannot be changed here");
  }
  if (requestedRole !== "USER" && requestedRole !== "ADMIN") {
    throw new AppError(400, "Role must be USER or ADMIN");
  }

  const result = await prisma.user.update({
    where: { id: userId },
    data: { role: requestedRole },
  });

  return result;
};

const AllUsers = async () => {
  const users = await prisma.user.findMany({
    where: {
      role: {
        not: "SUPER_ADMIN",
      },
    },
    orderBy: {
      createdAt: "desc",
    },
    select: {
      id: true,
      phone: true,
      firstName: true,
      lastName: true,
      email: true,
      isVerified: true,
      role: true,
      registeredViaOtp: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return users;
};


export const AuthService = {
  updateProfile,
  deleteAccount,
  AllUsers,
  changeRole,
};