import jwt from "jsonwebtoken";
import { User } from "../models/User.js";

export function signToken(user) {
  const secret = process.env.JWT_SECRET || "claimguard_dev_secret_change_me";
  const expiresIn = process.env.JWT_EXPIRES_IN || "7d";
  return jwt.sign({ sub: user._id.toString(), role: user.role, email: user.email }, secret, {
    expiresIn,
  });
}

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : null;
    if (!token) {
      return res.status(401).json({ error: "Authentication token missing." });
    }

    const secret = process.env.JWT_SECRET || "claimguard_dev_secret_change_me";
    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({ error: "User associated with this token no longer exists." });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired authentication token." });
  }
}
