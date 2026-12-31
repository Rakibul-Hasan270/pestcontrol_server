import { Router } from "express";
import { auth } from "../../shared/middlewares/authMiddleware";
import { validateRequest } from "../../shared/middlewares/validateRequest";
import { BookingController } from "./Booking.controller";
import {
  BookingAdminUpdateSchema,
  BookingCreateSchema,
  BookingUserUpdateSchema,
} from "./Booking.validation";

const router = Router();

router.post(
  "/create",
  auth("USER"),
  validateRequest(BookingCreateSchema),
  BookingController.createBooking,
);

router.get("/", auth("ADMIN", "SUPER_ADMIN"), BookingController.getAllBooking);

router.get("/my-booking", auth("USER"), BookingController.getAllMYBooking);
router.get("/:id", auth("USER", "ADMIN","SUPER_ADMIN"), BookingController.getSingleBooking);
router.patch(
  "/update/:id",
  auth("ADMIN", "SUPER_ADMIN"),
  validateRequest(BookingAdminUpdateSchema),
  BookingController.updateBooking,
);
router.patch(
  "/userBooking/:id",
  auth("USER"),
  validateRequest(BookingUserUpdateSchema),
  BookingController.updateUserBooking,
);
router.delete(
  "/delete/:id",
  auth("ADMIN", "SUPER_ADMIN"),
  BookingController.deleteBooking,
);

export const BookingsRoutes = router;