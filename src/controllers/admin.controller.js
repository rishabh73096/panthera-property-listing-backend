import { getAdminDashboardSummary } from '../services/admin.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getDashboardSummary(_req, res, next) {
  try {
    const summary = await getAdminDashboardSummary();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Dashboard summary fetched successfully',
      data: summary,
    });
  } catch (error) {
    return next(error);
  }
}
