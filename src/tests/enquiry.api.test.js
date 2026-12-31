import 'dotenv/config';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Admin from '../models/admin.model.js';
import Enquiry from '../models/enquiry.model.js';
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
  console.log('--- Panthera Module 04: Enquiry Management API Tests ---\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // Offline validation & error-handling tests
    await runTest('Missing propertyId on POST /api/enquiries returns 400', async () => {
      const { status, body } = await requestJson(baseUrl, '/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Test User',
          phone: '9876543210',
          email: 'test@example.com',
          message: 'Interested in scheduling a visit.',
        }),
      });
      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    await runTest('Invalid propertyId format on POST /api/enquiries returns 400', async () => {
      const { status, body } = await requestJson(baseUrl, '/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          propertyId: 'invalid-object-id',
          name: 'Test User',
          phone: '9876543210',
          email: 'test@example.com',
          message: 'Interested in scheduling a visit.',
        }),
      });
      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    await runTest('Unauthenticated GET /api/enquiries/:id returns 401', async () => {
      const { status } = await requestJson(
        baseUrl,
        '/api/enquiries/invalid-id'
      );
      assert.equal(status, 401);
    });

    await runTest('Unauthenticated GET /api/enquiries returns 401', async () => {
      const { status } = await requestJson(
        baseUrl,
        '/api/enquiries?status=Archived'
      );
      assert.equal(status, 401);
    });

    await runTest('Unauthenticated PATCH /api/enquiries/:id/status returns 401', async () => {
      const sampleId = new mongoose.Types.ObjectId().toString();
      const { status } = await requestJson(
        baseUrl,
        `/api/enquiries/${sampleId}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: 'InvalidStatus' }),
        }
      );
      assert.equal(status, 401);
    });

    // End-to-end DB tests when MONGODB_URI is configured
    if (process.env.MONGODB_URI) {
      await connectDB();

      const testAdmin = await Admin.create({
        name: 'Enquiry Test Admin',
        email: `enq.test.${Date.now()}@panthera.example`,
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

      const activeProp = await Property.create({
        title: 'Enquiry Test Active Property',
        city: 'Noida',
        locality: 'Sector 150',
        bhk: 3,
        price: 12000000,
        area: 1600,
        status: 'Ready',
        description:
          'Temporary active property created for Module 04 API verification.',
        image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c',
        propertyType: 'Apartment',
        isActive: true,
      });

      const inactiveProp = await Property.create({
        title: 'Enquiry Test Inactive Property',
        city: 'Noida',
        locality: 'Sector 76',
        bhk: 2,
        price: 7500000,
        area: 1100,
        status: 'Ready',
        description:
          'Temporary inactive property created for Module 04 API verification.',
        image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c',
        propertyType: 'Apartment',
        isActive: false,
      });

      let createdEnquiryId = null;

      try {
        await runTest('Create enquiry for active property returns 201', async () => {
          const { status, body } = await requestJson(baseUrl, '/api/enquiries', {
            method: 'POST',
            body: JSON.stringify({
              propertyId: activeProp._id.toString(),
              name: '  Rohan Mehta  ',
              phone: '+91 9876543210',
              email: 'Rohan.Mehta@Example.COM',
              message: 'Please share the floor plan and site visit slots.',
            }),
          });
          assert.equal(status, 201);
          assert.equal(body.success, true);
          assert.equal(body.data.status, 'New');
          assert.equal(body.data.email, 'rohan.mehta@example.com');
          assert.equal(body.data.propertyId.title, activeProp.title);
          createdEnquiryId = body.data._id;
        });

        await runTest('Create enquiry with invalid email/phone returns 400', async () => {
          const badEmail = await requestJson(baseUrl, '/api/enquiries', {
            method: 'POST',
            body: JSON.stringify({
              propertyId: activeProp._id.toString(),
              name: 'Rohan Mehta',
              phone: '9876543210',
              email: 'not-an-email',
              message: 'Please share the floor plan and site visit slots.',
            }),
          });
          assert.equal(badEmail.status, 400);

          const badPhone = await requestJson(baseUrl, '/api/enquiries', {
            method: 'POST',
            body: JSON.stringify({
              propertyId: activeProp._id.toString(),
              name: 'Rohan Mehta',
              phone: '12345',
              email: 'rohan@example.com',
              message: 'Please share the floor plan and site visit slots.',
            }),
          });
          assert.equal(badPhone.status, 400);
        });

        await runTest('Create enquiry for nonexistent property returns 404', async () => {
          const missingId = new mongoose.Types.ObjectId().toString();
          const { status } = await requestJson(baseUrl, '/api/enquiries', {
            method: 'POST',
            body: JSON.stringify({
              propertyId: missingId,
              name: 'Rohan Mehta',
              phone: '9876543210',
              email: 'rohan@example.com',
              message: 'Please share the floor plan and site visit slots.',
            }),
          });
          assert.equal(status, 404);
        });

        await runTest('Create enquiry for inactive property returns 400', async () => {
          const { status } = await requestJson(baseUrl, '/api/enquiries', {
            method: 'POST',
            body: JSON.stringify({
              propertyId: inactiveProp._id.toString(),
              name: 'Rohan Mehta',
              phone: '9876543210',
              email: 'rohan@example.com',
              message: 'Please share the floor plan and site visit slots.',
            }),
          });
          assert.equal(status, 400);
        });

        await runTest('Authenticated enquiry validation checks return 400', async () => {
          const badId = await requestJson(baseUrl, '/api/enquiries/invalid-id', {
            headers: authHeader,
          });
          assert.equal(badId.status, 400);

          const badStatus = await requestJson(
            baseUrl,
            '/api/enquiries?status=Archived',
            { headers: authHeader }
          );
          assert.equal(badStatus.status, 400);

          const badLimit = await requestJson(
            baseUrl,
            '/api/enquiries?page=1&limit=200',
            { headers: authHeader }
          );
          assert.equal(badLimit.status, 400);
        });

        await runTest('Fetch enquiries with pagination, filter, search & sort', async () => {
          const queries = [
            '/api/enquiries?page=1&limit=5',
            `/api/enquiries?status=New&propertyId=${activeProp._id.toString()}`,
            '/api/enquiries?search=Rohan',
            '/api/enquiries?search=9876543210&sort=oldest',
            '/api/enquiries?sort=newest',
          ];
          for (const q of queries) {
            const { status, body } = await requestJson(baseUrl, q, {
              headers: authHeader,
            });
            assert.equal(status, 200, `Expected 200 for ${q}`);
            assert.equal(body.success, true);
            assert.ok(Array.isArray(body.data));
          }
        });

        await runTest('Fetch single enquiry by ID', async () => {
          const { status, body } = await requestJson(
            baseUrl,
            `/api/enquiries/${createdEnquiryId}`,
            { headers: authHeader }
          );
          assert.equal(status, 200);
          assert.equal(body.data._id, createdEnquiryId);
          assert.equal(body.data.propertyId.title, activeProp.title);
        });

        await runTest('Update enquiry status to Contacted', async () => {
          const { status, body } = await requestJson(
            baseUrl,
            `/api/enquiries/${createdEnquiryId}/status`,
            {
              method: 'PATCH',
              headers: authHeader,
              body: JSON.stringify({ status: 'Contacted' }),
            }
          );
          assert.equal(status, 200);
          assert.equal(body.data.status, 'Contacted');
        });

        await runTest('Delete enquiry and verify 404 afterwards', async () => {
          const del = await requestJson(
            baseUrl,
            `/api/enquiries/${createdEnquiryId}`,
            { method: 'DELETE', headers: authHeader }
          );
          assert.equal(del.status, 200);

          const afterDel = await requestJson(
            baseUrl,
            `/api/enquiries/${createdEnquiryId}`,
            { headers: authHeader }
          );
          assert.equal(afterDel.status, 404);
          createdEnquiryId = null;
        });
      } finally {
        if (createdEnquiryId) {
          await Enquiry.deleteOne({ _id: createdEnquiryId });
        }
        await Property.deleteMany({
          _id: { $in: [activeProp._id, inactiveProp._id] },
        });
        await Admin.deleteOne({ _id: testAdmin._id });
      }
    } else {
      console.log(
        '\nSKIP: End-to-end MongoDB Enquiry CRUD tests (MONGODB_URI is not set in backend/.env)'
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
  console.error('Enquiry API test suite failed:', err);
  process.exit(1);
});
