import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { User, IUser, UserRole } from "../models/User";

export const getDemoCustomerEmail = (): string =>
  (process.env.DEMO_CUSTOMER_EMAIL || "demo@salonbook.com")
    .toLowerCase()
    .trim();

export const isDemoEmail = (email?: string): boolean =>
  Boolean(email && email.toLowerCase().trim() === getDemoCustomerEmail());

export interface AuthJwtPayload {
  userId: string;
  email: string;
  role: UserRole;
  isDemo?: boolean;
}

export interface AuthRequest extends Request {
  user?: IUser;
  isDemo?: boolean;
}

export const verifyToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res
        .status(401)
        .json({ message: "Unauthorized: Missing or invalid token." });
      return;
    }

    const token = authHeader.split(" ")[1];
    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      res
        .status(500)
        .json({ message: "Server error: JWT_SECRET is not configured." });
      return;
    }

    const decoded = jwt.verify(token, jwtSecret) as AuthJwtPayload;
    const user = await User.findById(decoded.userId);

    if (!user) {
      res.status(401).json({ message: "Unauthorized: User not found." });
      return;
    }

    if (user.isBlocked) {
      res
        .status(403)
        .json({ message: "Forbidden: Your account has been blocked." });
      return;
    }

    req.user = user;
    req.isDemo =
      user.role === "customer" &&
      (Boolean(decoded.isDemo) || isDemoEmail(user.email));
    next();
  } catch (error) {
    res
      .status(401)
      .json({ message: "Unauthorized: Invalid or expired token." });
  }
};

export const blockDemoUser =
  (message = "This action is disabled in Demo Mode.") =>
  (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (req.isDemo) {
      res.status(403).json({ message });
      return;
    }
    next();
  };

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  if (!req.user || req.user.role !== "admin") {
    res.status(403).json({ message: "Forbidden: Admin access required." });
    return;
  }
  next();
};

export const requireCustomer = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  if (!req.user || req.user.role !== "customer") {
    res.status(403).json({ message: "Forbidden: Customer access required." });
    return;
  }
  next();
};
