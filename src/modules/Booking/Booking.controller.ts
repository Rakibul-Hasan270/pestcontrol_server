import { Request, Response } from "express";
import { catchAsync } from "../../shared/utils/catchAsync";
import { sendResponse } from "../../shared/utils/sendResponse";
import httpStatus from "http-status-codes";
import { BookingServices } from "./Booking.service";

const createBooking = catchAsync(async (req: Request, res: Response) => {
  const result = await BookingServices.createBooking(req.body, req.user!.id);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Booking created successfully",
    data: result,
  });
});

const getAllBooking = catchAsync(async (req: Request, res: Response) => {
  const result = await BookingServices.getAllBooking();

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Booking retrieved successfully",
    data: result,
  });
});

const getAllMYBooking = catchAsync(async (req: Request, res: Response) => {
  const id = req.user?.id as string
  const result = await BookingServices.getAllMYBooking(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Booking retrieved successfully",
    data: result,
  });
});


const getSingleBooking = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const isAdmin = req.user?.role === "ADMIN" || req.user?.role === "SUPER_ADMIN";
  const result = await BookingServices.getSingleBooking(id, req.user!.id, isAdmin);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Booking retrieved successfully",
    data: result,
  });
});
const deleteBooking = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const result = await BookingServices.DeleteBooking(id);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Booking deleted successfully",
    data: result,
  });
});

const updateBooking = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const result = await BookingServices.updateBooking(id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Booking updated successfully",
    data: result,
  });
});

const updateUserBooking = catchAsync(async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const result = await BookingServices.updateUserBooking(id, req.user!.id, req.body);

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Booking updated successfully",
    data: result,
  });
});

export const BookingController = {
  createBooking,
  getAllBooking,
  getSingleBooking,
  deleteBooking,
  updateBooking,
  updateUserBooking,
  getAllMYBooking
};