import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { sendResponse } from "../../utils/sendResponse";
import httpStatus from "http-status-codes";
import { SmsService } from "./sms.service";

const createSms = catchAsync(async (req: Request, res: Response) => {
  const { phone } = req.body;
  const result = await SmsService.createSms(phone);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Sms send successfully",
    data: result,
  });
});

export const SmsController = {
  createSms,
};
