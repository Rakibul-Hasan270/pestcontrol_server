import { Router } from "express";
import { auth } from "../../middlewares/authMiddleware";
import { validateRequest } from "../../middlewares/validateRequest";
import { SmsController } from "./sms.controller";

const router = Router();

router.post("/send-sms",  SmsController.createSms);



export const SmsRoutes = router;
