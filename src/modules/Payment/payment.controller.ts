// payment.controller.ts
import { Request, Response } from "express";
import { createZiinaPayment, getPaymentHistory, getZiinaPaymentStatus } from "./payment.service";
import { catchAsync } from "../../shared/utils/catchAsync";
import { sendResponse } from "../../shared/utils/sendResponse";
import httpStatus from "http-status-codes";

export const createPayment = catchAsync(async (req: Request, res: Response) => {
  const data = await createZiinaPayment(req.body.order_id, req.user!.id);
  res.json({
    success: true,
    payment_id: data.paymentId,
    payment_url: data.paymentUrl,
  });
});

export const paymentStatus = catchAsync(async (req: Request, res: Response) => {
  const paymentId = req.params.paymentId as string;
  const isAdmin = req.user?.role === "ADMIN" || req.user?.role === "SUPER_ADMIN";
  const data = await getZiinaPaymentStatus(paymentId, req.user!.id, isAdmin);
  res.json(data);
});

export const paymentHistory = catchAsync(
  async (req: Request, res: Response) => {
    const id = req.user?.id as string;
    const result = await getPaymentHistory(id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payment History retrieved successfully",
      data: result,
    });
  },
);