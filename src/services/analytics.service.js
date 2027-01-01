import mongoose from 'mongoose';
import Property from '../models/property.model.js';
import Visit from '../models/visit.model.js';
import { AppError } from '../utils/apiResponse.js';

export async function recordVisit(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request body must be a valid JSON object', 400);
  }

  const { visitorId, type, propertyId, path } = payload;

  if (typeof visitorId !== 'string' || visitorId.trim().length < 8) {
    throw new AppError('Valid visitorId is required', 400);
  }

  if (type !== 'site' && type !== 'property') {
    throw new AppError('Visit type must be "site" or "property"', 400);
  }

  const cleanVisitorId = visitorId.trim().slice(0, 100);
  const cleanPath =
    typeof path === 'string' && path.trim() ? path.trim().slice(0, 200) : '/';

  let targetPropertyId = null;

  if (type === 'property') {
    if (
      typeof propertyId !== 'string' ||
      !mongoose.Types.ObjectId.isValid(propertyId)
    ) {
      throw new AppError('Valid propertyId is required for property visits', 400);
    }

    const exists = await Property.exists({ _id: propertyId, isActive: true });
    if (!exists) {
      throw new AppError('Active property not found', 404);
    }

    targetPropertyId = new mongoose.Types.ObjectId(propertyId);
  }

  await Visit.findOneAndUpdate(
    {
      type,
      propertyId: targetPropertyId,
      visitorId: cleanVisitorId,
    },
    {
      $inc: { viewCount: 1 },
      $set: {
        path: cleanPath,
        lastVisitedAt: new Date(),
      },
      $setOnInsert: {
        visitorId: cleanVisitorId,
        type,
        propertyId: targetPropertyId,
      },
    },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    }
  );
}

export async function getVisitorAnalyticsSummary() {
  const [
    allUniqueVisitorIds,
    typeTotals,
    uniquePropertyVisitorIds,
    topVisitedProperties,
  ] = await Promise.all([
    Visit.distinct('visitorId'),
    Visit.aggregate([
      {
        $group: {
          _id: '$type',
          uniqueCount: { $sum: 1 },
          totalViews: { $sum: '$viewCount' },
        },
      },
    ]),
    Visit.distinct('visitorId', { type: 'property' }),
    Visit.aggregate([
      { $match: { type: 'property', propertyId: { $ne: null } } },
      {
        $group: {
          _id: '$propertyId',
          uniqueVisitors: { $sum: 1 },
          totalViews: { $sum: '$viewCount' },
          lastVisitedAt: { $max: '$lastVisitedAt' },
        },
      },
      { $sort: { uniqueVisitors: -1, totalViews: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'properties',
          localField: '_id',
          foreignField: '_id',
          as: 'property',
        },
      },
      { $unwind: '$property' },
      { $match: { 'property.isActive': true } },
      {
        $project: {
          _id: 0,
          propertyId: '$_id',
          title: '$property.title',
          city: '$property.city',
          locality: '$property.locality',
          price: '$property.price',
          uniqueVisitors: 1,
          totalViews: 1,
          lastVisitedAt: 1,
        },
      },
    ]),
  ]);

  let totalWebsiteViews = 0;
  let totalPropertyViews = 0;

  for (const row of typeTotals) {
    if (row._id === 'site') {
      totalWebsiteViews = row.totalViews;
    } else if (row._id === 'property') {
      totalPropertyViews = row.totalViews;
    }
  }

  return {
    uniqueWebsiteVisitors: allUniqueVisitorIds.length,
    totalWebsiteViews: totalWebsiteViews + totalPropertyViews,
    uniquePropertyVisitors: uniquePropertyVisitorIds.length,
    totalPropertyViews,
    topVisitedProperties,
  };
}
