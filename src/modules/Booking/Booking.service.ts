import { sendWhatsappViaMYRC } from "../../shared/utils/otpFunction";
import sendEmail from "../../shared/utils/sendMail";
import { bookingConfirmationTemplate } from "../../shared/utils/sendEmailTemplete";
import AppError from "../../shared/errors/AppError";
import { prisma } from "../../database/prisma";

const CASH_ON_DELIVERY_FEE = 5;

// const createBooking = async (data: any) => {
//   const { propertyItemIds, ...bookingData } = data;

//   const findUser = await prisma.user.findUnique({
//     where: { id: data.userId },
//   });

//   if (!findUser) {
//     throw new Error("User not found");
//   }

//   const formatDate = (dateString: string) => {
//     const date = new Date(dateString);
//     return date.toLocaleDateString("en-US", {
//       weekday: "long",
//       year: "numeric",
//       month: "long",
//       day: "numeric",
//     });
//   };

//   const formattedDate = formatDate(data.date);
//   const timeRange = data.time;

//   try {
//     const result = await prisma.$transaction(async (tx) => {
//       // 1Ã¯Â¸ÂÃ¢Æ’Â£ Create Booking
//       const booking = await tx.booking.create({
//         data: bookingData,
//       });

//       // 2Ã¯Â¸ÂÃ¢Æ’Â£ Create Join Entries
//       if (propertyItemIds && propertyItemIds.length > 0) {
//         const bookingItemsData = propertyItemIds.map((itemId: string) => ({
//           bookingId: booking.id,
//           propertyItemId: itemId,
//         }));

//         await tx.bookingPropertyItem.createMany({
//           data: bookingItemsData,
//         });
//       }

//       // 3Ã¯Â¸ÂÃ¢Æ’Â£ Fetch Full Booking Data
//       const fullBooking = await tx.booking.findUnique({
//         where: { id: booking.id },
//         include: {
//           bookingItems: {
//             include: {
//               propertyItem: {
//                 include: {
//                   propertyType: true,
//                 },
//               },
//             },
//           },
//           user: true,
//         },
//       });

//       return fullBooking;
//     });

//     // ==========================
//     // Ã°Å¸â€œÂ§ Send Email
//     // ==========================

//     const emailTemplate = bookingConfirmationTemplate({
//       customerName: `${findUser.firstName} ${findUser.lastName}`,
//       serviceDate: formattedDate,
//       serviceTime: timeRange,
//       serviceAddress: data.address,
//       serviceType: data.serviceName,
//       propertyItemTitle: data.serviceName,
//       propertyTypeTitle: data.serviceName,
//       serviceDetails: `${propertyItemIds.length} item(s)`,
//       serviceFee: data.serviceFee,
//       serviceCharges: data.serviceCharge,
//       vatAmount: data.vat,
//       totalAmount: data.totalPay,
//     });

//     await sendEmail({
//       to: findUser.email!,
//       subject: emailTemplate.subject,
//       html: emailTemplate.html,
//     });

//     const message = `Hi ${findUser.firstName},
// Your booking for ${data.serviceName} has been confirmed.

// Booking ID: ${result?.id}
// Date: ${formattedDate}
// Time: ${timeRange}
// Total: AED ${data.totalPay.toFixed(2)}

// Thank you for choosing us!`;

//     await sendWhatsappViaMYRC(findUser.phone, message);

//     return result;
//   } catch (error) {
//     console.error("Booking creation failed:", error);
//     throw new Error("Failed to create booking");
//   }
// };

const createBooking = async (data: any, userId: string) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError(404, "User not found");

  const propertyItemIds = [...new Set(data.propertyItemIds as string[])];
  if (propertyItemIds.length !== data.propertyItemIds.length) {
    throw new AppError(400, "Duplicate booking items are not allowed");
  }

  const [propertyItems, promoUse] = await Promise.all([
    prisma.propertyItem.findMany({
      where: { id: { in: propertyItemIds } },
      include: {
        propertyType: {
          include: { serviceType: { include: { service: true } } },
        },
      },
    }),
    data.promoCode
      ? prisma.usePromoCode.findFirst({
          where: { userId, code: data.promoCode, alreadyUse: true },
        })
      : Promise.resolve(null),
  ]);

  if (propertyItems.length !== propertyItemIds.length) {
    throw new AppError(400, "One or more selected services are unavailable");
  }
  if (data.promoCode && !promoUse) {
    throw new AppError(400, "Promo code has not been applied to this account");
  }

  const serviceFee = propertyItems.reduce((sum, item) => sum + item.price, 0);
  const serviceCharge = propertyItems.reduce((sum, item) => sum + item.serviceCharge, 0);
  const subTotal = serviceFee + serviceCharge;
  const vat = subTotal * 0.05;
  const discount = promoUse?.discount ?? 0;
  const discountAmount = ((subTotal + vat) * discount) / 100;
  const cashOnDelivery = data.paymentMethod === "CashOnDelivery" ? CASH_ON_DELIVERY_FEE : 0;
  const totalPay = subTotal + vat - discountAmount + cashOnDelivery;
  const serviceName = [...new Set(
    propertyItems.map((item) => item.propertyType.serviceType.title),
  )].join(", ");
  const offer = promoUse ? `${discount}% discount` : "No offer";

  const result = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.create({
      data: {
        serviceName,
        date: data.date,
        time: data.time,
        address: data.address,
        offer,
        userName: `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim(),
        userEmail: user.email,
        paymentMethod: data.paymentMethod,
        serviceFee,
        serviceCharge,
        cashOnDelivery,
        discount,
        subTotal: subTotal + cashOnDelivery,
        vat,
        totalPay,
        longitude: data.longitude,
        latitude: data.latitude,
        status: "Requested",
        paymentStatus: "Unpaid",
        userId,
      },
    });

    await tx.bookingPropertyItem.createMany({
      data: propertyItemIds.map((propertyItemId) => ({
        bookingId: booking.id,
        propertyItemId,
      })),
    });

    return tx.booking.findUnique({
      where: { id: booking.id },
      include: {
        bookingItems: {
          include: {
            propertyItem: {
              include: {
                propertyType: {
                  include: { serviceType: true },
                },
              },
            },
          },
        },
        user: true,
      },
    });
  });

  if (!result) throw new AppError(500, "Booking was not saved");

  const formattedDate = new Date(data.date).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const itemTitles = propertyItems.map((item) => item.title).join(", ");
  const typeTitles = [...new Set(
    propertyItems.map((item) => item.propertyType.title),
  )].join(", ");
  const serviceDetails = `<ul>${propertyItems
    .map((item) => `<li><strong>${item.title}</strong> (${item.propertyType.title})</li>`)
    .join("")}</ul>`;
  const tasks: Promise<unknown>[] = [];
  if (user.phone) {
    tasks.push(sendWhatsappViaMYRC(
      user.phone,
      `Hi ${user.firstName ?? ""},\n\nYour booking request was received.\n\nBooking ID: ${result.id}\nServices: ${itemTitles}\nDate: ${formattedDate}\nTime: ${data.time}\nTotal: AED ${totalPay.toFixed(2)}\n\nThank you for choosing us!`,
    ));
  }

  if (user.email) {
    const emailTemplate = bookingConfirmationTemplate({
      customerName: `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim(),
      serviceDate: formattedDate,
      serviceTime: data.time,
      serviceAddress: data.address,
      serviceType: typeTitles,
      propertyItemTitle: itemTitles,
      propertyTypeTitle: typeTitles,
      serviceDetails,
      serviceFee,
      serviceCharges: serviceCharge,
      vatAmount: vat,
      totalAmount: totalPay,
    });
    tasks.push(sendEmail({
      to: user.email,
      subject: emailTemplate.subject,
      html: emailTemplate.html,
    }));
  }

  const notificationResults = await Promise.allSettled(tasks);
  notificationResults.forEach((notification) => {
    if (notification.status === "rejected") {
      console.error("Booking notification failed:", notification.reason);
    }
  });

  return result;
};

const getAllBooking = async () => {
  return await prisma.booking.findMany({
    orderBy: {
      createdAt: "desc",
    },
    include: {
      bookingItems: {
        include: {
          propertyItem: {
            include: {
              propertyType: {
                include: {
                  serviceType: true,
                },
              },
            },
          },
        },
      },
      user: true,
    },
  });
};

const getSingleBooking = async (id: string, userId: string, isAdmin: boolean) => {
  const result = await prisma.booking.findUnique({
    where: {
      id,
    },
    include: {
      bookingItems: {
        include: {
          propertyItem: {
            include: {
              propertyType: {
                include: { serviceType: true },
              },
            },
          },
        },
      },
    },
  });
  if (!result || (!isAdmin && result.userId !== userId)) {
    throw new AppError(404, "Booking not found");
  }
  return result;
};

const getAllMYBooking = async (id: string) => {
  const bookings = await prisma.booking.findMany({
    where: { userId: id },
    orderBy: { createdAt: "desc" },
    include: {
      bookingItems: {
        include: {
          propertyItem: {
            include: {
              propertyType: {
                include: {
                  serviceType: true,
                },
              },
            },
          },
        },
      },
    },
  });

  // Ã°Å¸â€Â¥ Flatten structure
  return bookings.map((booking) => ({
    ...booking,
    propertyItems: booking.bookingItems.map((item) => item.propertyItem),
  }));
};

const DeleteBooking = async (id: string) => {
  const result = await prisma.booking.delete({
    where: {
      id,
    },
  });
  return result;
};

const updateBooking = async (id: string, data: any) => {
  const booking = await prisma.booking.findFirst({
    where: {
      id,
    },
  });

  if (!booking) {
    throw new AppError(404, "booking not found!");
  }
  const user = await prisma.user.findFirst({
    where: { id: booking.userId },
  });

  const result = await prisma.booking.update({
    where: { id },
    data: {
      ...(data.date !== undefined && { date: data.date }),
      ...(data.time !== undefined && { time: data.time }),
      ...(data.address !== undefined && { address: data.address }),
      ...(data.status !== undefined && { status: data.status }),
      ...(data.paymentStatus !== undefined && { paymentStatus: data.paymentStatus }),
      ...(data.paymentMethod !== undefined && { paymentMethod: data.paymentMethod }),
      ...(data.totalPay !== undefined && { totalPay: data.totalPay }),
    },
  });
  const message = `Hi ${result.userName}, 
 Your ${result.serviceName}  booking  status for has been ${result.status}.

Booking ID: ${id}
Date: ${result.date}
Total: AED ${result.totalPay.toFixed(2)}

Thank you for choosing us!`;

  if (user?.phone) {
    try {
      await sendWhatsappViaMYRC(user.phone, message);
    } catch (error) {
      console.error("Booking status notification failed:", error);
    }
  }

  return result;
};

const updateUserBooking = async (id: string, userId: string, data: any) => {
  const booking = await prisma.booking.findFirst({ where: { id, userId } });
  if (!booking) throw new AppError(404, "Booking not found");

  const updateData: Record<string, unknown> = {
    ...(data.date !== undefined && { date: data.date }),
    ...(data.time !== undefined && { time: data.time }),
    ...(data.address !== undefined && { address: data.address }),
    ...(data.paymentMethod !== undefined && { paymentMethod: data.paymentMethod }),
    ...(data.status !== undefined && { status: data.status }),
  };

  if (data.paymentMethod && data.paymentMethod !== booking.paymentMethod) {
    if (booking.paymentStatus?.toLowerCase() === "paid") {
      throw new AppError(409, "Payment method cannot be changed after payment");
    }
    if (booking.status === "Cancelled") {
      throw new AppError(409, "Payment method cannot be changed for a cancelled booking");
    }

    if (booking.paymentMethod === "CashOnDelivery" && data.paymentMethod === "Online") {
      const cashOnDelivery = booking.cashOnDelivery ?? CASH_ON_DELIVERY_FEE;
      updateData.cashOnDelivery = 0;
      updateData.subTotal = Math.max(0, booking.subTotal - cashOnDelivery);
      updateData.totalPay = Math.max(0, booking.totalPay - cashOnDelivery);
    } else if (booking.paymentMethod === "Online" && data.paymentMethod === "CashOnDelivery") {
      const cashOnDelivery = CASH_ON_DELIVERY_FEE;
      updateData.cashOnDelivery = cashOnDelivery;
      updateData.subTotal = booking.subTotal + cashOnDelivery;
      updateData.totalPay = booking.totalPay + cashOnDelivery;
    }
  }

  return prisma.booking.update({
    where: { id },
    data: updateData,
  });
};

export const BookingServices = {
  createBooking,
  getAllBooking,
  getSingleBooking,
  DeleteBooking,
  updateBooking,
  updateUserBooking,
  getAllMYBooking,
};