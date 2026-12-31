import cookieParser from "cookie-parser";
import express, { Request, Response } from "express";
import { Application } from "express";
import cors from "cors";
import { router } from "./routes/index";
import { globalErrorHandler } from "../shared/middlewares/globalErrorHandler";
import notFound from "../shared/middlewares/notFound";


const app: Application = express();
app.use(express.json());
app.use(
  cors({
    origin: [
      "http://localhost:5173",
      "http://148.135.136.142:4000",
      "https://booking.mpcpest.ae",
      "https://api.ziina.app",
      ...(process.env.CLIENT_URL
        ? [process.env.CLIENT_URL.replace(/\/$/, "")]
        : []),
    ],
    credentials: true,
  }),
);

app.use(cookieParser());

app.use("/api/v1", router);

app.get("/", (req: Request, res: Response) => {
  res.send("service-market start on vps!");
});

app.use(globalErrorHandler);

app.use(notFound);

export default app;