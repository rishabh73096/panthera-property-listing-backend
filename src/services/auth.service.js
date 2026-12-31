import jwt from 'jsonwebtoken';
import Admin from '../models/admin.model.js';
import { AppError } from '../utils/apiResponse.js';
import { isNonEmpty } from '../utils/queryHelpers.js';
import { isValidEmail } from '../utils/validators.js';

export function getAuthCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000, // 1 day
  };
}

export async function loginAdmin(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request body must be a valid JSON object', 400);
  }

  const { email, password } = payload;

  if (!isNonEmpty(email) || !isNonEmpty(password)) {
    throw new AppError('Email and password are required', 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) {
    throw new AppError('Please provide a valid email address', 400);
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new AppError('Server authentication is not configured', 500);
  }

  let admin = await Admin.findOne({ email: normalizedEmail }).select(
    '+password'
  );

  if (!admin) {
    const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const envPassword = process.env.ADMIN_PASSWORD;
    const envName = process.env.ADMIN_NAME?.trim() || 'Panthera Admin';

    if (
      envEmail &&
      envPassword &&
      normalizedEmail === envEmail &&
      String(password) === String(envPassword)
    ) {
      admin = await Admin.create({
        name: envName,
        email: envEmail,
        password: String(envPassword),
        role: 'admin',
      });
    } else {
      throw new AppError('Invalid email or password', 401);
    }
  } else {
    const isPasswordValid = await admin.comparePassword(String(password));
    if (!isPasswordValid) {
      throw new AppError('Invalid email or password', 401);
    }
  }

  const expiresIn = process.env.JWT_EXPIRES_IN || '1d';
  const token = jwt.sign(
    {
      id: admin._id.toString(),
      role: admin.role,
    },
    jwtSecret,
    { expiresIn }
  );

  return {
    token,
    admin: {
      id: admin._id.toString(),
      name: admin.name,
      email: admin.email,
      role: admin.role,
      createdAt: admin.createdAt,
      updatedAt: admin.updatedAt,
    },
  };
}

export async function changeAdminPassword(adminId, payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request body must be a valid JSON object', 400);
  }

  const { currentPassword, newPassword, confirmPassword } = payload;

  if (!isNonEmpty(currentPassword) || !isNonEmpty(newPassword)) {
    throw new AppError(
      'Current password and new password are required',
      400
    );
  }

  if (String(newPassword).length < 8) {
    throw new AppError('New password must be at least 8 characters', 400);
  }

  if (
    confirmPassword !== undefined &&
    String(newPassword) !== String(confirmPassword)
  ) {
    throw new AppError('New password and confirmation do not match', 400);
  }

  if (String(currentPassword) === String(newPassword)) {
    throw new AppError(
      'New password must be different from your current password',
      400
    );
  }

  const admin = await Admin.findById(adminId).select('+password');
  if (!admin) {
    throw new AppError('Admin account not found', 404);
  }

  const isCurrentValid = await admin.comparePassword(String(currentPassword));
  if (!isCurrentValid) {
    throw new AppError('Current password is incorrect', 401);
  }

  admin.password = String(newPassword);
  await admin.save();
}
