import { JwtPayload, verify } from "jsonwebtoken";
import { Request, Response, NextFunction } from "express";
import { envVars } from "../../config/env";
import AppError from "../errors/AppError";
import { Role } from "@prisma/client";
import { prisma } from "../../database/prisma";

interface CustomJwtPayload extends JwtPayload {
  id: string;
  email?: string | null;
  phone?: string | null;
  role: Role;
}

export const auth = (...roles: Role[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const token = req.headers.authorization;
    if (!token)
      return next(
        new AppError(401, "Unauthorized access", "No token provided"),
      );

    let decoded: CustomJwtPayload;
    try {
      decoded = verify(
        token,
        envVars.JWT_ACCESS_SECRET,
      ) as CustomJwtPayload;
    } catch (err) {
      return next(new AppError(401, "Unauthorized access", "Invalid token"));
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, email: true, phone: true, role: true },
    });

    if (!user)
      return next(
        new AppError(401, "Unauthorized access", "User no longer exists"),
      );

    if (!roles.includes(user.role)) {
      return next(new AppError(403, "Forbidden", "You are not allowed"));
    }

    req.user = { ...decoded, ...user };
    return next();
  };
};