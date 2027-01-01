import mongoose from 'mongoose';
import Subscriber from '../models/subscriber.model.js';
import { AppError } from '../utils/apiResponse.js';
import {
  escapeRegex,
  isNonEmpty,
  parsePaginationParams,
} from '../utils/queryHelpers.js';
import { isValidEmail } from '../utils/validators.js';

export async function subscribeEmail(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request body must be a valid JSON object', 400);
  }

  const { email } = payload;
  if (!isNonEmpty(email)) {
    throw new AppError('Email address is required', 400);
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) {
    throw new AppError('Please provide a valid email address', 400);
  }

  const existing = await Subscriber.findOne({ email: normalizedEmail });
  if (existing) {
    if (existing.status === 'Unsubscribed') {
      existing.status = 'Active';
      await existing.save();
      return {
        subscriber: existing,
        alreadySubscribed: false,
      };
    }

    return {
      subscriber: existing,
      alreadySubscribed: true,
    };
  }

  const subscriber = await Subscriber.create({ email: normalizedEmail });
  return {
    subscriber,
    alreadySubscribed: false,
  };
}

export async function getAllSubscribers(query = {}) {
  const { page, limit, skip } = parsePaginationParams(query);
  const filter = {};

  if (query.status === 'Active' || query.status === 'Unsubscribed') {
    filter.status = query.status;
  }

  if (isNonEmpty(query.search)) {
    const safeRegex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.email = safeRegex;
  }

  const [subscribers, totalRecords] = await Promise.all([
    Subscriber.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Subscriber.countDocuments(filter),
  ]);

  return {
    subscribers,
    pagination: {
      currentPage: page,
      totalPages: Math.max(1, Math.ceil(totalRecords / limit)),
      totalRecords,
      limit,
    },
  };
}

export async function sendMockEmailToSubscribers(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request body must be a valid JSON object', 400);
  }

  const { subscriberIds, sendToAll, subject, message } = payload;

  if (!isNonEmpty(subject) || String(subject).trim().length < 3) {
    throw new AppError('Email subject must be at least 3 characters', 400);
  }

  if (!isNonEmpty(message) || String(message).trim().length < 10) {
    throw new AppError('Email message must be at least 10 characters', 400);
  }

  let filter = {};
  if (sendToAll === true) {
    filter = { status: 'Active' };
  } else if (Array.isArray(subscriberIds) && subscriberIds.length > 0) {
    const validIds = subscriberIds.filter((id) =>
      mongoose.Types.ObjectId.isValid(id)
    );
    if (validIds.length === 0) {
      throw new AppError('No valid subscriber IDs provided', 400);
    }
    filter = { _id: { $in: validIds } };
  } else {
    throw new AppError(
      'Select at least one subscriber or choose sendToAll',
      400
    );
  }

  const targets = await Subscriber.find(filter).select('email').lean();
  if (targets.length === 0) {
    throw new AppError('No matching subscribers found to email', 404);
  }

  const targetIds = targets.map((item) => item._id);
  await Subscriber.updateMany(
    { _id: { $in: targetIds } },
    {
      $inc: { emailsSentCount: 1 },
      $set: { lastEmailedAt: new Date() },
    }
  );

  return {
    recipientCount: targets.length,
    recipients: targets.map((item) => item.email),
    subject: String(subject).trim(),
    sentAt: new Date().toISOString(),
  };
}

export async function deleteSubscriberById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid subscriber ID', 400);
  }

  const deleted = await Subscriber.findByIdAndDelete(id);
  if (!deleted) {
    throw new AppError('Subscriber not found', 404);
  }

  return deleted;
}
