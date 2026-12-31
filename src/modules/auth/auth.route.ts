import { Router } from "express";
import { AuthController, reSendOtpHandler, sendOtpHandler, verifyOtpHandler } from "./auth.controller";
import { auth } from "../../shared/middlewares/authMiddleware";
import { validateRequest } from "../../shared/middlewares/validateRequest";
import {
  FirebaseIdTokenSchema,
  PhoneLinkRequestSchema,
  PhoneLinkVerifySchema,
  UpdateProfileSchema,
} from "./auth.validation";

const router = Router();

router.post('/send-otp', sendOtpHandler);
router.post('/verify-otp', verifyOtpHandler);
router.post('/resend-otp', reSendOtpHandler);
router.post(
  "/firebase/session",
  validateRequest(FirebaseIdTokenSchema),
  AuthController.createFirebaseSession,
);
router.post(
  "/firebase/link",
  auth("USER", "ADMIN", "SUPER_ADMIN"),
  validateRequest(FirebaseIdTokenSchema),
  AuthController.linkFirebaseIdentity,
);
router.post(
  "/phone/link/send-otp",
  auth("USER", "ADMIN", "SUPER_ADMIN"),
  validateRequest(PhoneLinkRequestSchema),
  AuthController.sendPhoneLinkOtp,
);
router.post(
  "/phone/link/verify",
  auth("USER", "ADMIN", "SUPER_ADMIN"),
  validateRequest(PhoneLinkVerifySchema),
  AuthController.linkPhoneIdentity,
);

router.get("/users", auth("ADMIN","SUPER_ADMIN"), AuthController.AllUsers);
router.patch("/change-role/:id",auth("ADMIN","SUPER_ADMIN"), AuthController.changeRole);
router.delete("/delete-account/:id", auth("SUPER_ADMIN","ADMIN","USER"), AuthController.deleteAccount);

router.patch(
  "/update/profile",
  auth("SUPER_ADMIN","ADMIN", "USER"),
  validateRequest(UpdateProfileSchema),
  AuthController.updateProfile,
);




export const AuthRoutes = router;