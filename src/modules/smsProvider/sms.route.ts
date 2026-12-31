import { Router } from "express";
import { auth } from "../../shared/middlewares/authMiddleware";
import { validateRequest } from "../../shared/middlewares/validateRequest";
import { SmsController } from "./sms.controller";

const router = Router();

router.post("/send-sms",  SmsController.createSms);



export const SmsRoutes = router;