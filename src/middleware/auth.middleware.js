import jwt from 'jsonwebtoken';
import Admin from '../models/admin.model.js';
import { AppError } from '../utils/apiResponse.js';

export const ADMIN_COOKIE_NAME = 'panthera_admin_token';

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) {
      return bearerToken;
    }
  }

  const cookieToken = req.cookies?.[ADMIN_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }

  return null;
}

export async function authenticateAdmin(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new AppError('Authentication required', 401);
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new AppError('Server authentication is not configured', 500);
    }

    let decoded;
    try {
      decoded = jwt.verify(token, jwtSecret);
    } catch (jwtError) {
      if (jwtError?.name === 'TokenExpiredError') {
        throw new AppError('Session expired. Please log in again.', 401);
      }
      throw new AppError('Invalid authentication token', 401);
    }

    if (!decoded || typeof decoded !== 'object' || !decoded.id) {
      throw new AppError('Invalid authentication token payload', 401);
    }

    const admin = await Admin.findById(decoded.id).select('-password -__v').lean();
    if (!admin) {
      throw new AppError('Authenticated account no longer exists', 401);
    }

    req.admin = {
      id: admin._id.toString(),
      name: admin.name,
      email: admin.email,
      role: admin.role,
      createdAt: admin.createdAt,
      updatedAt: admin.updatedAt,
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.admin) {
      return next(new AppError('Authentication required', 401));
    }

    if (!allowedRoles.includes(req.admin.role)) {
      return next(
        new AppError('Access denied: insufficient permissions', 403)
      );
    }

    return next();
  };
}
