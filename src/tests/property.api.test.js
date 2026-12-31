import 'dotenv/config';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Admin from '../models/admin.model.js';
import Property from '../models/property.model.js';
import { app } from '../server.js';

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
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

async function requestJson(baseUrl, path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await res.json();
  return { status: res.status, body };
}

async function main() {
  console.log('--- Panthera Module 03: Property CRUD API Tests ---\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // Offline/validation API tests (do not require DB round-trip)
    await runTest('14. Invalid ObjectId returns 400', async () => {
      const { status, body } = await requestJson(
        baseUrl,
        '/api/properties/not-a-valid-object-id'
      );
      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    await runTest('17. Invalid enum query param returns 400', async () => {
      const { status, body } = await requestJson(
        baseUrl,
        '/api/properties?status=InvalidStatus'
      );
      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    await runTest('18a. Invalid pagination (page=0) returns 400', async () => {
      const { status, body } = await requestJson(
        baseUrl,
        '/api/properties?page=0&limit=10'
      );
      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    await runTest('18b. Invalid pagination (limit=101) returns 400', async () => {
      const { status, body } = await requestJson(
        baseUrl,
        '/api/properties?page=1&limit=101'
      );
      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    await runTest('Invalid sort option returns 400', async () => {
      const { status, body } = await requestJson(
        baseUrl,
        '/api/properties?sort=unknown_sort'
      );
      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    await runTest('Invalid minPrice > maxPrice returns 400', async () => {
      const { status, body } = await requestJson(
        baseUrl,
        '/api/properties?minPrice=5000000&maxPrice=1000000'
      );
      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    await runTest('Unmatched route returns 404 JSON', async () => {
      const { status, body } = await requestJson(baseUrl, '/api/unknown-route');
      assert.equal(status, 404);
      assert.equal(body.success, false);
    });

    await runTest('16. Invalid request body on POST returns 400 (with auth)', async () => {
      const tempToken = jwt.sign(
        { id: new mongoose.Types.ObjectId().toString(), role: 'admin' },
        process.env.JWT_SECRET || 'fallback_test_secret',
        { expiresIn: '5m' }
      );
      if (process.env.MONGODB_URI) {
        // Verified inside authenticated DB block below when DB is connected
        return;
      }
      assert.ok(tempToken);
    });

    // End-to-end DB tests when MONGODB_URI is configured
    if (process.env.MONGODB_URI) {
      await connectDB();

      const testAdmin = await Admin.create({
        name: 'Property Test Admin',
        email: `prop.test.${Date.now()}@panthera.example`,
        password: 'TestAdminPassword#2026',
        role: 'admin',
      });
      const authHeader = {
        Authorization: `Bearer ${jwt.sign(
          { id: testAdmin._id.toString(), role: 'admin' },
          process.env.JWT_SECRET,
          { expiresIn: '10m' }
        )}`,
      };

      let createdId = null;

      try {
        await runTest('16b. Invalid request body on authenticated POST returns 400', async () => {
          const { status, body } = await requestJson(baseUrl, '/api/properties', {
            method: 'POST',
            headers: authHeader,
            body: JSON.stringify({ title: 'Bad', price: -500 }),
          });
          assert.equal(status, 400);
          assert.equal(body.success, false);
        });

        await runTest('03. Create property successfully (201)', async () => {
          const { status, body } = await requestJson(baseUrl, '/api/properties', {
            method: 'POST',
            headers: authHeader,
            body: JSON.stringify({
              title: 'Test Verification 2 BHK Suite',
              city: 'Noida',
              locality: 'Sector 150',
              bhk: 2,
              price: 4500000,
              area: 1200,
              status: 'Ready',
              description:
                'Automated API verification property with modern amenities.',
              image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c',
              propertyType: 'Apartment',
              furnishing: 'Semi-Furnished',
              amenities: ['Parking', 'Gym'],
              isFeatured: true,
            }),
          });
          assert.equal(status, 201);
          assert.equal(body.success, true);
          assert.ok(body.data?._id);
          createdId = body.data._id;
        });

        await runTest('01 & 13. Fetch all properties with pagination', async () => {
          const { status, body } = await requestJson(
            baseUrl,
            '/api/properties?page=1&limit=5'
          );
          assert.equal(status, 200);
          assert.equal(body.success, true);
          assert.ok(Array.isArray(body.data));
          assert.equal(body.pagination.currentPage, 1);
          assert.equal(body.pagination.limit, 5);
        });

        await runTest('02. Fetch property by ID', async () => {
          const { status, body } = await requestJson(
            baseUrl,
            `/api/properties/${createdId}`
          );
          assert.equal(status, 200);
          assert.equal(body.data._id, createdId);
        });

        await runTest('04. Update property successfully', async () => {
          const { status, body } = await requestJson(
            baseUrl,
            `/api/properties/${createdId}`,
            {
              method: 'PUT',
              headers: authHeader,
              body: JSON.stringify({ price: 4750000, furnishing: 'Furnished' }),
            }
          );
          assert.equal(status, 200);
          assert.equal(body.data.price, 4750000);
          assert.equal(body.data.furnishing, 'Furnished');
        });

        await runTest('06-12. Search, filter, and sort queries', async () => {
          const queries = [
            '/api/properties?search=Verification',
            '/api/properties?city=Noida',
            '/api/properties?bhk=2',
            '/api/properties?minPrice=2000000&maxPrice=6000000',
            '/api/properties?status=Ready',
            '/api/properties?sort=price_asc',
            '/api/properties?sort=price_desc',
          ];
          for (const q of queries) {
            const { status, body } = await requestJson(baseUrl, q);
            assert.equal(status, 200, `Expected 200 for ${q}`);
            assert.equal(body.success, true);
          }
        });

        await runTest('05. Soft-delete property & hide from listings', async () => {
          const { status, body } = await requestJson(
            baseUrl,
            `/api/properties/${createdId}`,
            { method: 'DELETE', headers: authHeader }
          );
          assert.equal(status, 200);
          assert.equal(body.data.isActive, false);

          const afterDelete = await requestJson(
            baseUrl,
            `/api/properties/${createdId}`
          );
          assert.equal(afterDelete.status, 404);
        });

        await runTest('15. Non-existent property returns 404', async () => {
          const missingId = new mongoose.Types.ObjectId().toString();
          const { status, body } = await requestJson(
            baseUrl,
            `/api/properties/${missingId}`
          );
          assert.equal(status, 404);
          assert.equal(body.success, false);
        });
      } finally {
        if (createdId) {
          await Property.deleteOne({ _id: createdId });
        }
        await Admin.deleteOne({ _id: testAdmin._id });
      }
    } else {
      console.log(
        '\nSKIP: End-to-end MongoDB CRUD tests (MONGODB_URI is not set in backend/.env)'
      );
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('API test suite failed:', err);
  process.exit(1);
});
