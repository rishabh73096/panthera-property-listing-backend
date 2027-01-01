import { recordVisit } from '../services/analytics.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const trackVisit = async (req, res, next) => {
  try {
    await recordVisit(req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Visit recorded',
    });
  } catch (error) {
    return next(error);
  }
};
