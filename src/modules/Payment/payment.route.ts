// payment.route.ts
import { Router } from "express";
import {
  createPayment,
  paymentHistory,
  paymentStatus,
} from "./payment.controller";
import { auth } from "../../shared/middlewares/authMiddleware";
import { validateRequest } from "../../shared/middlewares/validateRequest";
import { createZiinaPaymentSchema } from "./payment.validation";

const router = Router();

router.post(
  "/ziina/create",
  auth("USER", "ADMIN", "SUPER_ADMIN"),
  validateRequest(createZiinaPaymentSchema),
  createPayment,
);
router.get('/payment-history',auth("USER","ADMIN","SUPER_ADMIN"), paymentHistory)
router.get("/ziina/status/:paymentId",auth("USER","ADMIN","SUPER_ADMIN"),  paymentStatus);

export const paymentRoute = router;