import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Property from '../models/property.model.js';
import Enquiry from '../models/enquiry.model.js';
import propertySeedData from '../seed/property.seed.js';

let passed = 0;
let failed = 0;

async function runCheck(name, fn) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    passed += 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`FAIL: ${name} -> ${message}`);
    failed += 1;
  }
}

async function expectValidationError(doc, expectedField) {
  let caughtError = null;
  try {
    await doc.validate();
  } catch (error) {
    caughtError = error;
  }

  assert.ok(caughtError, `Expected validation error for field "${expectedField}"`);
  assert.ok(
    caughtError.errors && caughtError.errors[expectedField],
    `Expected validation error on "${expectedField}", got: ${Object.keys(
      caughtError.errors || {}
    ).join(', ')}`
  );
}

const validPropertyPayload = {
  title: 'Verification Test 3 BHK Residence',
  city: 'Noida',
  locality: 'Sector 150',
  bhk: 3,
  price: 14500000,
  area: 1750,
  status: 'Ready',
  description:
    'A spacious verification property description that exceeds twenty characters.',
  image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c',
  propertyType: 'Apartment',
  furnishing: 'Semi-Furnished',
  amenities: ['Clubhouse', 'Parking'],
  isFeatured: true,
  isActive: true,
};

async function main() {
  console.log('--- Panthera Module 02: Database & Schema Verification ---\n');

  // 1. MongoDB Atlas connection check (only when MONGODB_URI is configured)
  if (process.env.MONGODB_URI) {
    await runCheck('1. MongoDB Atlas connection', async () => {
      await connectDB();
      assert.equal(mongoose.connection.readyState, 1);
    });
  } else {
    console.log(
      'SKIP: 1. MongoDB Atlas connection (MONGODB_URI is not set in backend/.env)'
    );
  }

  // 2. Property model creation & seed dataset validation
  await runCheck('2. Property model creation & seed records validation', async () => {
    const property = new Property(validPropertyPayload);
    await property.validate();
    assert.equal(property.isFeatured, true);
    assert.equal(property.isActive, true);

    assert.ok(
      propertySeedData.length >= 15,
      `Expected at least 15 seed properties, found ${propertySeedData.length}`
    );
    for (const item of propertySeedData) {
      const seedDoc = new Property(item);
      await seedDoc.validate();
    }
  });

  // 3. Enquiry model creation
  await runCheck('3. Enquiry model creation & normalization', async () => {
    const samplePropertyId = new mongoose.Types.ObjectId();
    const enquiry = new Enquiry({
      propertyId: samplePropertyId,
      name: 'Aarav Sharma',
      phone: '+91 9876543210',
      email: 'Aarav.Sharma@Example.COM',
      message: 'I would like to schedule a site visit this weekend.',
    });
    await enquiry.validate();
    assert.equal(enquiry.status, 'New');
    assert.equal(enquiry.email, 'aarav.sharma@example.com');
  });

  // 4. Required-field validation
  await runCheck('4. Required-field validation (Property & Enquiry)', async () => {
    const emptyProperty = new Property({});
    await expectValidationError(emptyProperty, 'title');
    await expectValidationError(emptyProperty, 'city');
    await expectValidationError(emptyProperty, 'locality');
    await expectValidationError(emptyProperty, 'bhk');
    await expectValidationError(emptyProperty, 'price');
    await expectValidationError(emptyProperty, 'area');
    await expectValidationError(emptyProperty, 'status');
    await expectValidationError(emptyProperty, 'description');
    await expectValidationError(emptyProperty, 'image');
    await expectValidationError(emptyProperty, 'propertyType');

    const emptyEnquiry = new Enquiry({});
    await expectValidationError(emptyEnquiry, 'propertyId');
    await expectValidationError(emptyEnquiry, 'name');
    await expectValidationError(emptyEnquiry, 'phone');
    await expectValidationError(emptyEnquiry, 'email');
    await expectValidationError(emptyEnquiry, 'message');
  });

  // 5. Invalid price rejection
  await runCheck('5. Invalid price rejection (<= 0)', async () => {
    await expectValidationError(
      new Property({ ...validPropertyPayload, price: 0 }),
      'price'
    );
    await expectValidationError(
      new Property({ ...validPropertyPayload, price: -1000 }),
      'price'
    );
  });

  // 6. Invalid BHK rejection
  await runCheck('6. Invalid BHK rejection (< 1 or > 10)', async () => {
    await expectValidationError(
      new Property({ ...validPropertyPayload, bhk: 0 }),
      'bhk'
    );
    await expectValidationError(
      new Property({ ...validPropertyPayload, bhk: 11 }),
      'bhk'
    );
  });

  // 7. Invalid status rejection
  await runCheck('7. Invalid status rejection (Property & Enquiry)', async () => {
    await expectValidationError(
      new Property({ ...validPropertyPayload, status: 'Pending' }),
      'status'
    );
    await expectValidationError(
      new Enquiry({
        propertyId: new mongoose.Types.ObjectId(),
        name: 'Priya Nair',
        phone: '9876543210',
        email: 'priya@example.com',
        message: 'Interested in knowing the possession timeline.',
        status: 'Archived',
      }),
      'status'
    );
  });

  // 8. Invalid email rejection
  await runCheck('8. Invalid email rejection', async () => {
    await expectValidationError(
      new Enquiry({
        propertyId: new mongoose.Types.ObjectId(),
        name: 'Priya Nair',
        phone: '9876543210',
        email: 'invalid-email-format',
        message: 'Interested in knowing the possession timeline.',
      }),
      'email'
    );
  });

  // 9. Invalid phone rejection
  await runCheck('9. Invalid Indian phone rejection', async () => {
    await expectValidationError(
      new Enquiry({
        propertyId: new mongoose.Types.ObjectId(),
        name: 'Priya Nair',
        phone: '12345',
        email: 'priya@example.com',
        message: 'Interested in knowing the possession timeline.',
      }),
      'phone'
    );
    await expectValidationError(
      new Enquiry({
        propertyId: new mongoose.Types.ObjectId(),
        name: 'Priya Nair',
        phone: '5123456789',
        email: 'priya@example.com',
        message: 'Interested in knowing the possession timeline.',
      }),
      'phone'
    );
  });

  // 10. Property ObjectId reference validity
  await runCheck('10. Property ObjectId reference validity', async () => {
    const refOption = Enquiry.schema.path('propertyId').options.ref;
    assert.equal(refOption, 'Property');

    const badRefEnquiry = new Enquiry({
      propertyId: 'not-a-valid-object-id',
      name: 'Priya Nair',
      phone: '9876543210',
      email: 'priya@example.com',
      message: 'Interested in knowing the possession timeline.',
    });
    await expectValidationError(badRefEnquiry, 'propertyId');
  });

  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Verification script error:', err);
  process.exit(1);
});
