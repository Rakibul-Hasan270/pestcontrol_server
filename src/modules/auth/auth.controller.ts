import { Request, Response } from "express";
import { sendResponse } from "../../shared/utils/sendResponse";
import httpStatus from "http-status-codes";
import { catchAsync } from "../../shared/utils/catchAsync";
import { otpService } from "./otp.service";
import { AuthService } from "./auth.service";
import { FirebaseAuthService } from "./firebaseAuth.service";

const isValidPhone = (phone: unknown): phone is string =>
  typeof phone === "string" && /^\+[1-9]\d{6,14}$/.test(phone);

export const sendOtpHandler = catchAsync(
  async (req: Request, res: Response) => {
    const { phone } = req.body ?? {};

    if (!isValidPhone(phone)) {
      return sendResponse(res, {
        statusCode: httpStatus.BAD_REQUEST,
        success: false,
        message: "A valid international phone number is required",
        data: null,
      });
    }

    const result = await otpService.sendOTP({ phone });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "OTP sent successfully",
      data: result,
    });
  }
);

export const reSendOtpHandler = catchAsync(
  async (req: Request, res: Response) => {
    const { phone } = req.body ?? {};

    if (!isValidPhone(phone)) {
      return sendResponse(res, {
        statusCode: httpStatus.BAD_REQUEST,
        success: false,
        message: "A valid international phone number is required",
        data: null,
      });
    }

    const result = await otpService.reSendOTP({ phone });

    sendResponse(res, {
      statusCode: result.success ? httpStatus.OK : httpStatus.TOO_MANY_REQUESTS,
      success: result.success,
      message: result.message,
      data: result,
    });
  }
);

export const verifyOtpHandler = catchAsync(
  async (req: Request, res: Response) => {
    const { phone, otp } = req.body ?? {};

    if (!isValidPhone(phone) || typeof otp !== "string" || !/^\d{4}$/.test(otp)) {
      return sendResponse(res, {
        statusCode: httpStatus.BAD_REQUEST,
        success: false,
        message: "Phone and OTP are required",
        data: null,
      });
    }
    const result = await otpService.verifyOTP({ phone, otp });
    sendResponse(res, {
      statusCode: result.success ? httpStatus.OK : httpStatus.BAD_REQUEST,
      success: result.success,
      message: result.message || "OTP verified successfully",
      data: result,
    });
  }
);

const createFirebaseSession = catchAsync(
  async (req: Request, res: Response) => {
    const result = await FirebaseAuthService.createSession(req.body.idToken);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Signed in successfully",
      data: result,
    });
  },
);

const linkFirebaseIdentity = catchAsync(
  async (req: Request, res: Response) => {
    const result = await FirebaseAuthService.linkIdentity(
      req.user!.id,
      req.body.idToken,
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Sign-in method linked successfully",
      data: result,
    });
  },
);

const sendPhoneLinkOtp = catchAsync(
  async (req: Request, res: Response) => {
    const result = await FirebaseAuthService.sendPhoneLinkOtp(req.body.phone);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Phone verification code sent",
      data: result,
    });
  },
);

const linkPhoneIdentity = catchAsync(
  async (req: Request, res: Response) => {
    const result = await FirebaseAuthService.linkPhoneIdentity(
      req.user!.id,
      req.body.phone,
      req.body.otp,
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Phone number linked successfully",
      data: result,
    });
  },
);


const updateProfile = catchAsync(async (req: Request, res: Response) => {
  const userId = req.user?.id as string;
  const result = await AuthService.updateProfile(userId, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "update profile successful",
    data: result,
  });
});

const deleteAccount = catchAsync(async (req: Request, res: Response) => {
  const targetUserId = req.params?.id as string;
  const result = await AuthService.deleteAccount(
    targetUserId,
    req.user!.id,
    req.user!.role,
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Account Deleted successful",
    data: result,
  });
});

const changeRole = catchAsync(async (req: Request, res: Response) => {
  const userId = req.params?.id as string;
  const result = await AuthService.changeRole(userId, req.body.role);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Role change successful",
    data: result,
  });
});

const AllUsers = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.AllUsers();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "AllUsers get successful",
    data: result,
  });
});

export const AuthController = {
changeRole,
AllUsers,
updateProfile,
deleteAccount,
createFirebaseSession,
linkFirebaseIdentity,
sendPhoneLinkOtp,
linkPhoneIdentity,
};