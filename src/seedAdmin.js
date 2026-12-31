import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import Admin from './models/admin.model.js';

const seedAdmin = async () => {
  if (process.env.NODE_ENV === 'production') {
    console.error('Admin seed aborted: disabled in production mode.');
    process.exit(1);
  }

  const name = process.env.ADMIN_NAME?.trim();
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!name || !email || !password) {
    console.error(
      'Admin seed error: ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set in backend/.env'
    );
    process.exit(1);
  }

  if (password.length < 8) {
    console.error(
      'Admin seed error: ADMIN_PASSWORD must be at least 8 characters.'
    );
    process.exit(1);
  }

  try {
    await connectDB();

    const existing = await Admin.findOne({ email }).select('_id email').lean();
    if (existing) {
      console.log(`Admin account already exists for ${existing.email}. Skipping.`);
      return;
    }

    const created = await Admin.create({
      name,
      email,
      password,
      role: 'admin',
    });

    console.log(`Admin account created successfully for ${created.email}.`);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error(`Admin seed failed: ${message}`);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
      console.log('Database connection closed.');
    }
  }
};

seedAdmin();
