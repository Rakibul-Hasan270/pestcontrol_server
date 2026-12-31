import { createHash, randomInt, timingSafeEqual } from "crypto";
import { sendWhatsappViaMYRC } from "../../shared/utils/otpFunction";
import { prisma } from "../../database/prisma";
import AppError from "../../shared/errors/AppError";
import {
  getOrCreatePhoneUser,
  issueAppToken,
} from "./session.service";

const generateOTP = (): string => {
  return randomInt(1000, 10000).toString();
};

const hashOTP = (otp: string) =>
  createHash("sha256").update(otp).digest("hex");

const enforceCooldown = async (phone: string) => {
  const lastOtp = await prisma.oTPLog.findFirst({
    where: { phone },
    orderBy: { createdAt: "desc" },
  });
  if (lastOtp && Date.now() - lastOtp.createdAt.getTime() < 15_000) {
    throw new AppError(429, "Please wait 15 seconds before requesting another OTP");
  }
};

const createAndSendOTP = async (phone: string) => {
  await enforceCooldown(phone);
  const otp = generateOTP();

  // OTP valid for 30 seconds
  const expiresAt = new Date(Date.now() + 30 * 1000);

  // Ã¢ÂÅ’ Invalidate previous active OTPs
  await prisma.oTPLog.updateMany({
    where: {
      phone,
      status: "SENT",
      expiresAt: {
        gt: new Date(),
      },
    },
    data: {
      status: "EXPIRED",
    },
  });

  const otpLog = await prisma.oTPLog.create({
    data: {
      phone,
      otp: hashOTP(otp),
      status: "SENT",
      expiresAt,
      attempts: 0,
    },
  });

  const message = `MPC Pest Control OTP: ${otp}
This code will expire in 30 seconds.`;

  try {
    await sendWhatsappViaMYRC(phone, message);
  } catch (error) {
    await prisma.oTPLog.update({
      where: { id: otpLog.id },
      data: { status: "FAILED" },
    });
    throw error;
  }

  return true;
};

// Send OTP
export const sendOTP = async ({ phone }: { phone: string }) => {
  await createAndSendOTP(phone);

  return {
    success: true,
    message: "OTP sent via WhatsApp",
  };
};

export const reSendOTP = async ({ phone }: { phone: string }) => {
  await createAndSendOTP(phone);

  return {
    success: true,
    message: "OTP resent successfully",
  };
};

export const consumeOTP = async ({
  phone,
  otp,
}: {
  phone: string;
  otp: string;
}) => {
  const record = await prisma.oTPLog.findFirst({
    where: { phone, status: "SENT" },
    orderBy: { createdAt: "desc" },
  });

  if (!record) return false;
  if (record.expiresAt < new Date()) {
    await prisma.oTPLog.update({
      where: { id: record.id },
      data: { status: "EXPIRED" },
    });
    return false;
  }

  const attempt = await prisma.oTPLog.updateMany({
    where: { id: record.id, status: "SENT", attempts: { lt: 5 } },
    data: { attempts: { increment: 1 } },
  });
  if (attempt.count !== 1) {
    throw new AppError(429, "Too many OTP attempts. Request a new code.");
  }

  const suppliedHash = Buffer.from(hashOTP(otp), "hex");
  const storedHash = Buffer.from(record.otp, "hex");
  if (
    suppliedHash.length !== storedHash.length ||
    !timingSafeEqual(suppliedHash, storedHash)
  ) {
    return false;
  }

  const consumed = await prisma.oTPLog.updateMany({
    where: { id: record.id, status: "SENT", attempts: record.attempts + 1 },
    data: { status: "VERIFIED" },
  });
  if (consumed.count !== 1) {
    return false;
  }

  return true;
};

// Verify OTP
const verifyOTP = async ({ phone, otp }: { phone: string; otp: string }) => {
  const verified = await consumeOTP({ phone, otp });
  if (!verified) return { success: false, message: "Invalid or expired OTP" };

  const user = await getOrCreatePhoneUser(phone);
  const token = issueAppToken(user);

  return { success: true, user, token };
};

export const otpService = { sendOTP, verifyOTP,reSendOTP };