import { Router } from "express";
// import { UserRoutes } from "../../modules/users/user.route";
import { AuthRoutes } from "../../modules/auth/auth.route";
import { ServicesRoutes } from "../../modules/service/service.route";
import { ServicesTypeRoutes } from "../../modules/serviceType/serviceType.route";
import { PropertyTypeRoutes } from "../../modules/propertyType/propertyType.route";
import { PropertyItemsRoutes } from "../../modules/propertyItems/propertyItems.route";
import { BookingsRoutes } from "../../modules/Booking/Booking.route";
import { DateTimeRoutes } from "../../modules/dateTime/date.route";
import { PromoCodeRoutes } from "../../modules/promoCode/promoCode.route";
import { paymentRoute } from "../../modules/Payment/payment.route";
import { SmsRoutes } from "../../modules/smsProvider/sms.route";


export const router = Router();

const modules = [
  {
    path: "/auth",
    route: AuthRoutes,
  },
  {
    path: "/service",
    route: ServicesRoutes,
  },
  {
    path: "/service-type",
    route: ServicesTypeRoutes,
  },
  {
    path: "/property-type",
    route: PropertyTypeRoutes,
  },
  {
    path: "/property-items",
    route: PropertyItemsRoutes,
  },
  {
    path: "/booking",
    route: BookingsRoutes,
  },
  {
    path: "/date-time",
    route: DateTimeRoutes,
  },
  {
    path: "/promo-code",
    route: PromoCodeRoutes,
  },
  {
    path: "/payments",
    route: paymentRoute,
  },
  {
    path: "/sms",
    route: SmsRoutes,
  },


];

modules.forEach((route) => {
  router.use(route.path, route.route);
});