import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import connectPg from "connect-pg-simple";
import { authStorage } from "../replit_integrations/auth/storage";
import { db } from "../db";
import { users as authUsers } from "@shared/models/auth";
import { users as schemaUsers } from "@shared/schema";
import { eq, sql } from "drizzle-orm";
import crypto from "crypto";

// Simple password hashing using Node's crypto (no external deps needed)
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
}

function comparePassword(password: string, storedHash: string): boolean {
  const [salt, hash] = storedHash.split(":");
  if (!salt || !hash) return false;
  const hashToVerify = crypto.pbkdf2Sync(password, salt, 1000, 64, "sha512").toString("hex");
  return hash === hashToVerify;
}

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: true,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  return session({
    secret: process.env.SESSION_SECRET || "local-dev-secret-change-in-production",
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: sessionTtl,
    },
  });
}

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  // Ensure password_hash column exists in users table
  try {
    await db.execute(sql`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255)
    `);
  } catch (error) {
    // Column might already exist or table structure different, continue
    console.log("Note: password_hash column setup skipped");
  }

  passport.use(
    new LocalStrategy(
      { usernameField: "email", passwordField: "password" },
      async (email, password, done) => {
        try {
          // Use raw SQL to get password hash
          const result = await db.execute(sql`
            SELECT id, email, first_name, last_name, profile_image_url, password_hash
            FROM users
            WHERE email = ${email}
            LIMIT 1
          `);
          
          const userRow = (result.rows as any[])[0];
          
          if (!userRow || !userRow.password_hash) {
            return done(null, false, { message: "Invalid email or password" });
          }

          const isValid = comparePassword(password, userRow.password_hash);
          if (!isValid) {
            return done(null, false, { message: "Invalid email or password" });
          }

          // Return user object matching auth schema
          const user = {
            id: userRow.id,
            email: userRow.email,
            firstName: userRow.first_name,
            lastName: userRow.last_name,
            profileImageUrl: userRow.profile_image_url,
            createdAt: null,
            updatedAt: null,
          };

          return done(null, user);
        } catch (error) {
          return done(error);
        }
      }
    )
  );

  passport.serializeUser((user: any, done) => {
    done(null, { id: user.id, email: user.email });
  });

  passport.deserializeUser(async (serialized: any, done) => {
    try {
      const user = await authStorage.getUser(serialized.id);
      done(null, user || serialized);
    } catch (error) {
      done(error);
    }
  });

  // Register routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, password, firstName, lastName } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required" });
      }

      if (password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }

      // Check if user already exists (check auth table)
      const [existing] = await db
        .select()
        .from(authUsers)
        .where(eq(authUsers.email, email))
        .limit(1);
      
      if (existing) {
        return res.status(400).json({ message: "Email already registered" });
      }

      // Hash password
      const passwordHash = hashPassword(password);

      // Create user
      const userId = `local_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
      
      // Insert user in auth table with password hash
      // Store password hash using raw SQL since it's not in the schema
      await db.execute(sql`
        INSERT INTO users (id, email, first_name, last_name, profile_image_url, password_hash)
        VALUES (${userId}, ${email}, ${firstName || null}, ${lastName || null}, NULL, ${passwordHash})
        ON CONFLICT (id) DO UPDATE
        SET email = EXCLUDED.email,
            first_name = EXCLUDED.first_name,
            last_name = EXCLUDED.last_name,
            password_hash = EXCLUDED.password_hash,
            updated_at = NOW()
      `);
      
      const [authUser] = await db
        .select()
        .from(authUsers)
        .where(eq(authUsers.id, userId))
        .limit(1);

      // Also create/update in schema users table for profile fields
      await db
        .insert(schemaUsers)
        .values({
          id: userId,
          email,
          firstName: firstName || null,
          lastName: lastName || null,
          profileImageUrl: null,
        })
        .onConflictDoUpdate({
          target: schemaUsers.id,
          set: {
            email,
            firstName: firstName || null,
            lastName: lastName || null,
            updatedAt: new Date(),
          },
        });
      
      const user = authUser;

      // Auto-login after registration
      req.login(user, (err) => {
        if (err) {
          return res.status(500).json({ message: "Failed to login after registration" });
        }
        res.json({ message: "Registration successful", user });
      });
    } catch (error: any) {
      console.error("Registration error:", error);
      res.status(500).json({ message: error.message || "Registration failed" });
    }
  });

  app.post("/api/auth/login", passport.authenticate("local"), (req, res) => {
    res.json({ message: "Login successful", user: req.user });
  });

  app.post("/api/auth/logout", (req, res) => {
    req.logout(() => {
      res.json({ message: "Logout successful" });
    });
  });

  // Get current authenticated user
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const user = await authStorage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }
  return res.status(401).json({ message: "Unauthorized" });
};
