import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";

export const signToken = (userId: string) =>
  jwt.sign({ userId }, process.env.JWT_SECRET!, { expiresIn: "7d" });

export const requireAuth: RequestHandler = (req, res, next) => {
  const token = req.headers.authorization?.replace("Bearer ", "");
  try {
    const payload = jwt.verify(token ?? "", process.env.JWT_SECRET!) as { userId: string };
    res.locals.userId = payload.userId;
    next();
  } catch {
    res.status(401).json({ error: "Not logged in" });
  }
};