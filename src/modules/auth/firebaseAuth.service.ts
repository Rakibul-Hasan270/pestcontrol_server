import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
} from "firebase-admin/app";
import { DecodedIdToken, getAuth } from "firebase-admin/auth";
import AppError from "../../shared/errors/AppError";
import { envVars } from "../../config/env";
import { prisma } from "../../database/prisma";
import {
  issueAppToken,
  SessionUser,
  sessionUserSelect,
} from "./session.service";
import { consumeOTP, otpService } from "./otp.service";

const firebaseProviders = new Set([
  "google.com",
  "github.com",
  "facebook.com",
  "password",
]);

const getFirebaseAuth = () => {
  if (!envVars.FIREBASE_PROJECT_ID) {
    throw new AppError(503, "Firebase authentication is not configured");
  }

  let credential;
  if (envVars.FIREBASE_SERVICE_ACCOUNT_JSON) {
    credential = cert(JSON.parse(envVars.FIREBASE_SERVICE_ACCOUNT_JSON));
  } else if (envVars.FIREBASE_CLIENT_EMAIL && envVars.FIREBASE_PRIVATE_KEY) {
    credential = cert({
      projectId: envVars.FIREBASE_PROJECT_ID,
      clientEmail: envVars.FIREBASE_CLIENT_EMAIL,
      privateKey: envVars.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    });
  } else {
    credential = applicationDefault();
  }

  const app =
    getApps().find((registeredApp) => registeredApp.name === "[DEFAULT]") ??
    initializeApp({
      credential,
      projectId: envVars.FIREBASE_PROJECT_ID,
    });

  return getAuth(app);
};

const verifyIdentityToken = async (
  idToken: string,
  allowUnverifiedPassword = false,
): Promise<DecodedIdToken> => {
  let firebaseAuth;
  try {
    firebaseAuth = getFirebaseAuth();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(503, "Firebase Admin credentials are unavailable");
  }

  try {
    const decoded = await firebaseAuth.verifyIdToken(idToken, true);
    if (!firebaseProviders.has(decoded.firebase?.sign_in_provider ?? "")) {
      throw new AppError(401, "Unsupported Firebase sign-in provider");
    }
    if (
      decoded.firebase?.sign_in_provider === "password" &&
      decoded.email_verified !== true &&
      !allowUnverifiedPassword
    ) {
      throw new AppError(403, "Verify your email address before signing in");
    }
    return decoded;
  } catch (error) {
    if (error instanceof AppError) throw error;
    const code =
      typeof error === "object" && error !== null && "code" in error
        ? String(error.code)
        : "";
    if (code.startsWith("auth/")) {
      throw new AppError(401, "Invalid or expired Firebase ID token");
    }
    throw new AppError(503, "Firebase token verification is unavailable");
  }
};

const findIdentityUser = async (providerUid: string) => {
  const identity = await prisma.authIdentity.findUnique({
    where: {
      provider_providerUid: { provider: "FIREBASE", providerUid },
    },
    select: { userId: true },
  });
  if (!identity) return null;

  const user = await prisma.user.findUnique({
    where: { id: identity.userId },
    select: sessionUserSelect,
  });
  if (!user) throw new AppError(409, "Linked account no longer exists");
  return user;
};

const isUniqueConstraintError = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error.code === "P2002" || error.code === 11000);

const createFirebaseUser = async (
  decoded: DecodedIdToken,
): Promise<SessionUser> => {
  const email =
    decoded.email_verified === true && decoded.email
      ? decoded.email.toLowerCase()
      : null;

  if (email) {
    const existing = await prisma.user.findFirst({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(
        409,
        "An account already uses this email. Sign in to that account and link this provider from your profile.",
      );
    }
  }

  const name = decoded.name?.trim().split(/\s+/) ?? [];
  const firstName = name.shift() || null;
  const lastName = name.join(" ") || null;

  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          phone: null,
          email,
          firstName,
          lastName,
          isVerified: true,
        },
        select: sessionUserSelect,
      });
      await tx.authIdentity.create({
        data: {
          provider: "FIREBASE",
          providerUid: decoded.uid,
          userId: user.id,
        },
      });
      return user;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const user = await findIdentityUser(decoded.uid);
      if (user) return user;
    }
    throw error;
  }
};

const createSession = async (idToken: string) => {
  const decoded = await verifyIdentityToken(idToken);
  const user =
    (await findIdentityUser(decoded.uid)) ?? (await createFirebaseUser(decoded));
  return { user, token: issueAppToken(user) };
};

const linkIdentity = async (userId: string, idToken: string) => {
  const decoded = await verifyIdentityToken(idToken, true);
  if (Date.now() / 1000 - decoded.auth_time > 10 * 60) {
    throw new AppError(401, "Sign in again before linking this provider");
  }

  const existing = await prisma.authIdentity.findUnique({
    where: {
      provider_providerUid: { provider: "FIREBASE", providerUid: decoded.uid },
    },
  });
  if (existing) {
    if (existing.userId !== userId) {
      throw new AppError(409, "This provider account is already linked elsewhere");
    }
    return { linked: true };
  }

  try {
    await prisma.authIdentity.create({
      data: {
        provider: "FIREBASE",
        providerUid: decoded.uid,
        userId,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const concurrentLink = await prisma.authIdentity.findUnique({
        where: {
          provider_providerUid: {
            provider: "FIREBASE",
            providerUid: decoded.uid,
          },
        },
      });
      if (concurrentLink?.userId === userId) return { linked: true };
      if (concurrentLink) {
        throw new AppError(409, "This provider account is already linked elsewhere");
      }
    }
    throw error;
  }

  return { linked: true };
};

const sendPhoneLinkOtp = async (phone: string) => otpService.sendOTP({ phone });

const linkPhoneIdentity = async (
  userId: string,
  phone: string,
  otp: string,
) => {
  if (!(await consumeOTP({ phone, otp }))) {
    throw new AppError(400, "Invalid or expired OTP");
  }

  const user = await prisma.$transaction(async (tx) => {
    const currentUser = await tx.user.findUnique({
      where: { id: userId },
      select: sessionUserSelect,
    });
    if (!currentUser) throw new AppError(404, "User not found");

    const identity = await tx.authIdentity.findUnique({
      where: {
        provider_providerUid: { provider: "PHONE_OTP", providerUid: phone },
      },
    });
    if (identity && identity.userId !== userId) {
      throw new AppError(409, "This phone number is linked to another account");
    }

    if (!identity) {
      const existingPhoneUser = await tx.user.findFirst({
        where: { phone, id: { not: userId } },
        select: { id: true },
      });
      if (existingPhoneUser) {
        throw new AppError(
          409,
          "This phone number belongs to another account. Sign in to that account to link it.",
        );
      }

      await tx.authIdentity.create({
        data: { provider: "PHONE_OTP", providerUid: phone, userId },
      });
    }

    if (!currentUser.phone) {
      return tx.user.update({
        where: { id: userId },
        data: { phone, isVerified: true },
        select: sessionUserSelect,
      });
    }
    return currentUser;
  });

  return { user, token: issueAppToken(user) };
};

export const FirebaseAuthService = {
  createSession,
  linkIdentity,
  sendPhoneLinkOtp,
  linkPhoneIdentity,
};