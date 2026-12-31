import https from "https";
import AppError from "../../shared/errors/AppError";
import { prisma } from "../../database/prisma";

const generateOtp = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const createSms = async (phone: string) => {
  console.log("phone", phone);

  const username = process.env.BULKSMS_USERNAME;
  const password = process.env.BULKSMS_PASSWORD;

  if (!username || !password) {
    throw new AppError(500, "SMS credentials missing");
  }

  const otp = generateOtp();

  const postData = JSON.stringify({
    to: [phone],
    body: `Your OTP code is ${otp}. It will expire in 2 minutes.`,
  });

  const options = {
    hostname: "api.bulksms.com",
    port: 443,
    path: "/v1/messages",
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Content-Length": Buffer.byteLength(postData),
      Authorization:
        "Basic " + Buffer.from(username + ":" + password).toString("base64"),
    },
  };

  // OTP valid for 2 minutes
  const expiresAt = new Date(Date.now() + 2 * 60 * 1000);

  return new Promise(async (resolve, reject) => {
    const req = https.request(options, async (resp) => {
      let data = "";

      resp.on("data", (chunk) => {
        data += chunk;
      });

      resp.on("end", async () => {
        console.log("Status Code:", resp.statusCode);
        console.log("Response Body:", data);

        if (resp.statusCode === 201 || resp.statusCode === 200) {
          // Save OTP log
          await prisma.oTPLog.create({
            data: {
              phone,
              otp,
              status: "SENT",
              expiresAt,
            },
          });

          resolve({ message: "OTP sent successfully" });
        } else {
          await prisma.oTPLog.create({
            data: {
              phone,
              otp,
              status: "FAILED",
              expiresAt,
            },
          });

          reject(new AppError(400, "Failed to send SMS"));
        }
      });
    });

    req.on("error", async (e) => {
      await prisma.oTPLog.create({
        data: {
          phone,
          otp,
          status: "FAILED",
          expiresAt,
        },
      });

      reject(new AppError(500, "SMS service error"));
    });

    req.write(postData);
    req.end();
  });
};

export const SmsService = {
  createSms,
};