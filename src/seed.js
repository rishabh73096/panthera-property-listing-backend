import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import Property from './models/property.model.js';
import propertySeedData from './seed/property.seed.js';

const runSeed = async () => {
  if (process.env.NODE_ENV === 'production') {
    console.error(
      'Seed aborted: destructive delete-and-reinsert seeding is disabled in production.'
    );
    process.exit(1);
  }

  try {
    await connectDB();

    console.warn(
      'WARNING: Clearing existing documents in the Properties collection before re-seeding...'
    );
    await Property.deleteMany({});

    const inserted = await Property.insertMany(propertySeedData, {
      ordered: true,
    });

    console.log(`Seed complete: inserted ${inserted.length} properties.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown seed error';
    console.error(`Seed failed: ${message}`);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
      console.log('Database connection closed.');
    }
  }
};

runSeed();
