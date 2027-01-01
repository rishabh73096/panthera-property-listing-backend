import Enquiry from '../models/enquiry.model.js';
import Property from '../models/property.model.js';
import { getVisitorAnalyticsSummary } from './analytics.service.js';

export async function getAdminDashboardSummary() {
  const [
    propertyStats,
    enquiryStats,
    recentProperties,
    recentEnquiries,
    analytics,
  ] = await Promise.all([
      Property.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: null,
            totalActiveProperties: { $sum: 1 },
            totalFeaturedProperties: {
              $sum: { $cond: ['$isFeatured', 1, 0] },
            },
          },
        },
      ]),
      Enquiry.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
      Property.find({ isActive: true })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('title city locality price bhk status isFeatured isActive createdAt')
        .lean(),
      Enquiry.find({})
        .sort({ createdAt: -1 })
        .limit(5)
        .populate('propertyId', 'title city locality price')
        .select('propertyId name email phone status createdAt')
        .lean(),
      getVisitorAnalyticsSummary(),
    ]);

  const propSummary = propertyStats[0] || {
    totalActiveProperties: 0,
    totalFeaturedProperties: 0,
  };

  const enquiryCountsByStatus = {
    New: 0,
    Contacted: 0,
    Closed: 0,
  };

  let totalEnquiries = 0;
  for (const row of enquiryStats) {
    totalEnquiries += row.count;
    if (
      row._id === 'New' ||
      row._id === 'Contacted' ||
      row._id === 'Closed'
    ) {
      enquiryCountsByStatus[row._id] = row.count;
    }
  }

  return {
    counts: {
      totalActiveProperties: propSummary.totalActiveProperties,
      totalFeaturedProperties: propSummary.totalFeaturedProperties,
      totalEnquiries,
      newEnquiries: enquiryCountsByStatus.New,
      contactedEnquiries: enquiryCountsByStatus.Contacted,
      closedEnquiries: enquiryCountsByStatus.Closed,
    },
    recentProperties,
    recentEnquiries,
    analytics,
  };
}
