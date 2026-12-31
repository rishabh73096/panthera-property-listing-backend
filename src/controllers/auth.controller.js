import { ADMIN_COOKIE_NAME } from '../middleware/auth.middleware.js';
import {
  changeAdminPassword,
  getAuthCookieOptions,
  loginAdmin,
} from '../services/auth.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function login(req, res, next) {
  try {
    const { admin, token } = await loginAdmin(req.body);
    res.cookie(ADMIN_COOKIE_NAME, token, getAuthCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login successful',
      data: {
        admin,
        token,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMe(req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Authenticated admin profile fetched successfully',
    data: {
      admin: req.admin,
    },
  });
}

export async function logout(_req, res) {
  const { maxAge: _ignored, ...clearOptions } = getAuthCookieOptions();
  res.clearCookie(ADMIN_COOKIE_NAME, clearOptions);

  return sendSuccess(res, {
    statusCode: 200,
    message:
      'Logged out successfully. Client cookie cleared; stateless Bearer tokens remain valid until expiration.',
  });
}

export async function changePassword(req, res, next) {
  try {
    await changeAdminPassword(req.admin.id, req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Password updated successfully',
    });
  } catch (error) {
    return next(error);
  }
}
