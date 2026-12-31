import { prisma } from "../../database/prisma";
import AppError from "../../shared/errors/AppError";

export const createZiinaPayment = async (bookingId: string, userId: string) => {
  const apiKey = process.env.ZIINA_API_KEY;

  if (!apiKey) {
    throw new AppError(503, "Payment provider is not configured");
  }

  const booking = await prisma.booking.findFirst({
    where: { id: bookingId, userId },
  });
  if (!booking) throw new AppError(404, "Booking not found");
  if (booking.paymentMethod !== "Online") {
    throw new AppError(400, "Booking is not configured for online payment");
  }
  if (booking.status === "Cancelled") {
    throw new AppError(409, "Payment cannot be initiated for a cancelled booking");
  }
  if (booking.paymentStatus === "Paid") {
    throw new AppError(409, "Booking has already been paid");
  }

  const clientUrl = (process.env.CLIENT_URL || "https://booking.mpcpest.ae").replace(/\/$/, "");
  const bookingReturnUrl = `?bookingId=${encodeURIComponent(booking.id)}`;
  const ziinaPayload = {
    amount: Math.round(booking.totalPay * 100),
    currency_code: "AED",
    success_url: `${clientUrl}/dashboard/payment-success${bookingReturnUrl}`,
    cancel_url: `${clientUrl}/dashboard/payment-cancel${bookingReturnUrl}`,
  };

  const response = await fetch("https://api-v2.ziina.com/api/payment_intent", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(ziinaPayload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new AppError(502, data?.message || "Ziina payment failed");
  }
  if (!data?.id || !data?.redirect_url) {
    throw new AppError(502, "Payment provider returned an incomplete response");
  }

  await prisma.payment.create({
    data: {
      userId,
      orderId: booking.id,
      paymentId: data.id,
      amount: booking.totalPay,
      currency: "AED",
      status: "Pending",
      paymentMethod: "ziina",
    },
  });

  return {
    paymentUrl: data.redirect_url,
    paymentId: data.id,
  };
};

export const getZiinaPaymentStatus = async (
  paymentId: string,
  userId: string,
  isAdmin: boolean,
) => {
  const apiKey = process.env.ZIINA_API_KEY;
  if (!apiKey) throw new AppError(503, "Payment provider is not configured");

  const payment = await prisma.payment.findFirst({
    where: { paymentId, ...(isAdmin ? {} : { userId }) },
  });
  if (!payment) throw new AppError(404, "Payment not found");

  const response = await fetch(
    `https://api-v2.ziina.com/api/payment_intent/${paymentId}`,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    },
  );

  const data = await response.json();
  if (!response.ok || data?.id !== paymentId) {
    throw new AppError(502, "Failed to verify payment status");
  }

  const mapStatus = (ziinaStatus: string) => {
    switch (ziinaStatus) {
      case "completed":
        return "Success";
      case "failed":
        return "Failed";
      default:
        return "Pending";
    }
  };

  const businessStatus = mapStatus(data.status);

  // 4Ã¯Â¸ÂÃ¢Æ’Â£ Transaction (Atomic Update)
  return prisma.$transaction(async (tx) => {
    const updatedPayment = await tx.payment.update({
      where: { paymentId },
      data: { status: businessStatus },
    });

    if (businessStatus !== "Pending") {
      const booking = await tx.booking.findFirst({
        where: { id: payment.orderId, userId: payment.userId },
      });
      if (!booking) throw new AppError(404, "Payment booking not found");
      await tx.booking.update({
        where: { id: booking.id },
        data: businessStatus === "Success"
          ? { status: "Pending", paymentStatus: "Paid" }
          : { status: "Requested", paymentStatus: "Unpaid" },
      });
    }

    return updatedPayment;
  });
};

export const getPaymentHistory = async (id: string) => {
  const result = await prisma.payment.findMany({
    where: {
      userId: id,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return result;
};