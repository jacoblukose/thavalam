import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import type { Express, RequestHandler } from "express";
import { db, pool } from "./db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import { generateAlias, generateAvatarColor } from "./alias";
import { storage } from "./storage";
import { extractBearerToken, generateOpaqueToken, getTokenExpiryDate, hashToken, isRequestAuthenticated } from "./mobile-tokens";
import { OAuthTokenError, verifyAppleIdentityToken, verifyGoogleIdToken } from "./oauth-verify";
import { deleteFromSupabase } from "./supabase-storage";

declare module "express-session" {
  interface SessionData {
    passport: { user: string };
    oauthReturnTo?: string;
  }
}

export function sanitizeOAuthReturnTo(raw: unknown): string {
  if (typeof raw !== "string") return "/garage";
  const trimmed = raw.trim();
  if (trimmed === "/garage" || trimmed === "/partners") {
    return trimmed;
  }
  if (/^\/claim\/[A-Za-z0-9_-]{6,48}$/.test(trimmed)) {
    return trimmed;
  }
  return "/garage";
}

declare global {
  namespace Express {
    interface User {
      id: string;
      googleId: string | null;
      appleId: string | null;
      email: string;
      name: string;
      picture: string | null;
      alias: string | null;
      avatarColor: string | null;
      currency: string;
      timezone: string;
      createdAt: Date;
    }

    interface Request {
      authTokenHash?: string;
    }
  }
}

const VALID_CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "AUD", "CAD", "SGD", "JPY"];
const VALID_TIMEZONES = [
  "Asia/Kolkata", "America/New_York", "America/Chicago", "America/Denver",
  "America/Los_Angeles", "Europe/London", "Europe/Berlin", "Asia/Dubai",
  "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney", "Pacific/Auckland",
];

function serializeUser(user: Express.User) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    picture: user.picture,
    alias: user.alias,
    avatarColor: user.avatarColor,
    currency: user.currency,
    timezone: user.timezone,
  };
}

function getAllowedGoogleAudiences(): string[] {
  return [
    process.env.GOOGLE_IOS_CLIENT_ID,
    process.env.GOOGLE_CLIENT_ID,
  ].filter((v): v is string => typeof v === "string" && v.trim().length > 0);
}

function getAllowedAppleAudiences(): string[] {
  if (process.env.APPLE_CLIENT_IDS) {
    return process.env.APPLE_CLIENT_IDS
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const bundleId = process.env.APPLE_BUNDLE_ID?.trim() || "club.pocketgarage.app";
  return [bundleId];
}

function extractAppleDisplayName(fullName: unknown): string | null {
  if (typeof fullName === "string" && fullName.trim()) {
    return fullName.trim().slice(0, 120);
  }
  if (fullName && typeof fullName === "object") {
    const { givenName, familyName } = fullName as { givenName?: unknown; familyName?: unknown };
    const parts = [givenName, familyName]
      .filter((p): p is string => typeof p === "string" && p.trim().length > 0)
      .map((p) => p.trim());
    if (parts.length > 0) {
      return parts.join(" ").slice(0, 120);
    }
  }
  return null;
}

function sanitizeDeviceName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, 200) : null;
}

export { isRequestAuthenticated };

export const bearerAuthMiddleware: RequestHandler = async (req, _res, next) => {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (token) {
      const tokenHash = hashToken(token);
      const user = await storage.getUserByAuthTokenHash(tokenHash);
      if (user) {
        req.user = user;
        req.authTokenHash = tokenHash;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
};

export function registerAuthEndpoints(app: Express) {
  app.post("/api/auth/mobile/google", async (req, res) => {
    const allowedAudiences = getAllowedGoogleAudiences();
    if (allowedAudiences.length === 0) {
      return res.status(503).json({ error: "Google Sign-In is not configured" });
    }

    const { idToken, deviceName } = req.body ?? {};
    if (!idToken || typeof idToken !== "string") {
      return res.status(400).json({ error: "idToken is required" });
    }

    try {
      const identity = await verifyGoogleIdToken(idToken, allowedAudiences);
      const user = await storage.findOrCreateGoogleUser(identity);
      const token = generateOpaqueToken();
      const expiresAt = getTokenExpiryDate();
      await storage.createAuthToken(user.id, hashToken(token), expiresAt, sanitizeDeviceName(deviceName));

      return res.json({
        token,
        expiresAt: expiresAt.toISOString(),
        user: serializeUser(user),
      });
    } catch (err) {
      if (err instanceof OAuthTokenError) {
        return res.status(401).json({ error: err.message });
      }
      console.error("Mobile Google auth error:", err);
      return res.status(500).json({ error: "Authentication failed" });
    }
  });

  app.post("/api/auth/mobile/apple", async (req, res) => {
    const { identityToken, fullName, email, deviceName } = req.body ?? {};
    if (!identityToken || typeof identityToken !== "string") {
      return res.status(400).json({ error: "identityToken is required" });
    }

    try {
      const allowedAudiences = getAllowedAppleAudiences();
      const identity = await verifyAppleIdentityToken(identityToken, allowedAudiences);
      const fallbackEmail = !identity.email && typeof email === "string" && email.trim()
        ? email.trim().toLowerCase()
        : null;

      const user = await storage.findOrCreateAppleUser({
        appleId: identity.appleId,
        email: identity.email ?? fallbackEmail,
        emailVerified: identity.email ? identity.emailVerified : false,
        name: extractAppleDisplayName(fullName),
      });

      const token = generateOpaqueToken();
      const expiresAt = getTokenExpiryDate();
      await storage.createAuthToken(user.id, hashToken(token), expiresAt, sanitizeDeviceName(deviceName));

      return res.json({
        token,
        expiresAt: expiresAt.toISOString(),
        user: serializeUser(user),
      });
    } catch (err) {
      if (err instanceof OAuthTokenError) {
        return res.status(401).json({ error: err.message });
      }
      console.error("Mobile Apple auth error:", err);
      return res.status(500).json({ error: "Authentication failed" });
    }
  });

  app.get("/api/auth/me", (req, res) => {
    if (isRequestAuthenticated(req) && req.user) {
      res.json(serializeUser(req.user));
    } else {
      res.status(401).json({ error: "Not authenticated" });
    }
  });

  app.patch("/api/auth/profile", async (req, res) => {
    if (!isRequestAuthenticated(req) || !req.user) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    const { currency, timezone } = req.body ?? {};
    const updates: Record<string, string> = {};
    if (currency && typeof currency === "string") {
      if (!VALID_CURRENCIES.includes(currency)) {
        return res.status(400).json({ error: "Invalid currency" });
      }
      updates.currency = currency;
    }
    if (timezone && typeof timezone === "string") {
      if (!VALID_TIMEZONES.includes(timezone)) {
        return res.status(400).json({ error: "Invalid timezone" });
      }
      updates.timezone = timezone;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: "No valid fields to update" });
    }

    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, req.user.id))
      .returning();

    res.json(serializeUser(updated));
  });

  app.get("/api/auth/data-export", async (req, res) => {
    if (!isRequestAuthenticated(req) || !req.user) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    const data = await storage.getUserDataExport(req.user.id);
    if (!data) {
      return res.status(404).json({ error: "User not found" });
    }
    res.setHeader("Content-Disposition", `attachment; filename="pocket-garage-data-${Date.now()}.json"`);
    res.setHeader("Content-Type", "application/json");
    res.json(data);
  });

  app.delete("/api/auth/account", async (req, res) => {
    if (!isRequestAuthenticated(req) || !req.user) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    const userId = req.user.id;

    // Best-effort cleanup of uploaded files from Supabase Storage before deleting DB rows
    const fileUrls = await storage.getOwnedDocumentFileUrls(userId);
    if (fileUrls.length > 0) {
      const results = await Promise.allSettled(fileUrls.map((url) => deleteFromSupabase(url)));
      for (const result of results) {
        if (result.status === "rejected") {
          console.error("Failed to delete document file during account deletion:", result.reason);
        }
      }
    }

    await storage.deleteUserAccount(userId);

    const hasSession = typeof req.logout === "function" && Boolean(req.session);
    if (!hasSession) {
      return res.json({ ok: true });
    }

    req.logout((err) => {
      if (err) {
        return res.status(500).json({ error: "Account deleted but logout failed" });
      }
      req.session.destroy(() => {
        res.clearCookie("connect.sid");
        res.json({ ok: true });
      });
    });
  });

  app.post("/api/auth/logout", async (req, res) => {
    if (req.authTokenHash) {
      await storage.revokeAuthToken(req.authTokenHash);
    }

    const hasSession = typeof req.logout === "function" && Boolean(req.session);
    if (!hasSession) {
      return res.json({ ok: true });
    }

    req.logout((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      req.session.destroy(() => {
        res.clearCookie("connect.sid");
        res.json({ ok: true });
      });
    });
  });
}

export function setupAuth(app: Express) {
  const clientID = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  // Trust Azure's reverse proxy so Express sees HTTPS
  app.set("trust proxy", 1);

  if (clientID && clientSecret) {
    const PgStore = connectPgSimple(session);

    app.use(
      session({
        store: new PgStore({
          pool,
          createTableIfMissing: true,
        }),
        secret: process.env.SESSION_SECRET || (process.env.NODE_ENV === "production"
          ? (() => { throw new Error("SESSION_SECRET must be set in production"); })()
          : "thavalam-dev-secret"),
        resave: false,
        saveUninitialized: false,
        proxy: true,
        cookie: {
          secure: process.env.NODE_ENV === "production",
          httpOnly: true,
          maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
          sameSite: "lax",
        },
      })
    );

    app.use(passport.initialize() as RequestHandler);
    app.use(passport.session() as RequestHandler);

    passport.use(
      new GoogleStrategy(
        {
          clientID,
          clientSecret,
          callbackURL: "/api/auth/google/callback",
        },
        async (_accessToken, _refreshToken, profile, done) => {
          try {
            const googleId = profile.id;
            const email = profile.emails?.[0]?.value ?? "";
            const name = profile.displayName ?? "";
            const picture = profile.photos?.[0]?.value ?? null;

            let [user] = await db
              .select()
              .from(users)
              .where(eq(users.googleId, googleId));

            if (!user) {
              [user] = await db
                .insert(users)
                .values({
                  googleId,
                  email,
                  name,
                  picture,
                  alias: generateAlias(),
                  avatarColor: generateAvatarColor(),
                })
                .returning();
            } else {
              const updates: Record<string, string> = { email, name };
              if (picture) updates.picture = picture;
              if (!user.alias) updates.alias = generateAlias();
              if (!user.avatarColor) updates.avatarColor = generateAvatarColor();

              [user] = await db
                .update(users)
                .set(updates)
                .where(eq(users.googleId, googleId))
                .returning();
            }

            done(null, user);
          } catch (err) {
            done(err as Error);
          }
        }
      )
    );

    passport.serializeUser((user, done) => {
      done(null, user.id);
    });

    passport.deserializeUser(async (id: string, done) => {
      try {
        const [user] = await db.select().from(users).where(eq(users.id, id));
        done(null, user || null);
      } catch (err) {
        done(err);
      }
    });

    app.get(
      "/api/auth/google",
      (req, _res, next) => {
        if (req.session) {
          req.session.oauthReturnTo = sanitizeOAuthReturnTo(req.query.returnTo);
          req.session.save((err) => {
            if (err) {
              console.error("Failed to save oauthReturnTo in session:", err);
            }
            next();
          });
          return;
        }
        next();
      },
      passport.authenticate("google", {
        scope: ["profile", "email"],
      }) as RequestHandler
    );

    app.get(
      "/api/auth/google/callback",
      (req, res, next) => {
        // Capture oauthReturnTo BEFORE passport.authenticate runs, because Passport 0.7
        // calls req.session.regenerate() internally inside req.login() and wipes session fields.
        res.locals.oauthReturnTo = sanitizeOAuthReturnTo(req.session?.oauthReturnTo);
        next();
      },
      passport.authenticate("google", {
        failureRedirect: "/?error=auth",
      }) as RequestHandler,
      (req, res) => {
        const user = req.user;
        const returnTo = sanitizeOAuthReturnTo(res.locals.oauthReturnTo ?? req.session?.oauthReturnTo);
        req.session.regenerate((err) => {
          if (err) {
            console.error("Session regeneration failed:", err);
            return res.redirect("/?error=auth");
          }
          req.logIn(user!, (loginErr) => {
            if (loginErr) {
              console.error("Re-login after session regeneration failed:", loginErr);
              return res.redirect("/?error=auth");
            }
            res.redirect(returnTo);
          });
        });
      }
    );
  } else {
    console.warn("Google OAuth web credentials not set, web cookie OAuth disabled");
  }

  // Always enable Bearer-token authentication and unified/mobile auth endpoints
  app.use(bearerAuthMiddleware);
  registerAuthEndpoints(app);
}
