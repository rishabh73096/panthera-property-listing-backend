import {
  deleteSubscriberById,
  getAllSubscribers,
  sendMockEmailToSubscribers,
  subscribeEmail,
} from '../services/subscriber.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const createSubscriber = async (req, res, next) => {
  try {
    const { subscriber, alreadySubscribed } = await subscribeEmail(req.body);
    return sendSuccess(res, {
      statusCode: alreadySubscribed ? 200 : 201,
      message: alreadySubscribed
        ? 'You are already subscribed to Panthera updates.'
        : 'Subscribed successfully! You will receive new property updates.',
      data: subscriber,
    });
  } catch (error) {
    return next(error);
  }
};

export const listSubscribers = async (req, res, next) => {
  try {
    const { subscribers, pagination } = await getAllSubscribers(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Subscribers fetched successfully',
      data: subscribers,
      pagination,
    });
  } catch (error) {
    return next(error);
  }
};

export const broadcastMockEmail = async (req, res, next) => {
  try {
    const result = await sendMockEmailToSubscribers(req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: `Mock email sent to ${result.recipientCount} ${
        result.recipientCount === 1 ? 'subscriber' : 'subscribers'
      }.`,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteSubscriber = async (req, res, next) => {
  try {
    await deleteSubscriberById(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Subscriber deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
};
