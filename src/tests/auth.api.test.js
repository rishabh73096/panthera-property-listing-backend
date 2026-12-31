import 'dotenv/config';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import { authorizeRoles } from '../middleware/auth.middleware.js';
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
  return { status: res.status, headers: res.headers, body };
}

async function main() {
  console.log('--- Panthera Module 06: Admin Auth & Protected Routes Tests ---\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // Middleware & token-absence tests
    await runTest('Missing credentials on POST /api/auth/login returns 400', async () => {
      const { status, body } = await requestJson(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: '' }),
      });
      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    await runTest('Missing token on GET /api/auth/me returns 401', async () => {
      const { status } = await requestJson(baseUrl, '/api/auth/me');
      assert.equal(status, 401);
    });

    await runTest('Invalid token on GET /api/auth/me returns 401', async () => {
      const { status } = await requestJson(baseUrl, '/api/auth/me', {
        headers: { Authorization: 'Bearer invalid.jwt.token' },
      });
      assert.equal(status, 401);
    });

    await runTest('Protected POST /api/properties without auth returns 401', async () => {
      const { status } = await requestJson(baseUrl, '/api/properties', {
        method: 'POST',
        body: JSON.stringify({ title: 'Unauthorized Create Attempt' }),
      });
      assert.equal(status, 401);
    });

    await runTest('Protected GET /api/enquiries without auth returns 401', async () => {
      const { status } = await requestJson(baseUrl, '/api/enquiries');
      assert.equal(status, 401);
    });

    await runTest('Non-admin role triggers 403 in authorizeRoles', async () => {
      const middleware = authorizeRoles('admin');
      let capturedError = null;
      middleware(
        { admin: { id: '123', role: 'viewer' } },
        {},
        (err) => {
          capturedError = err;
        }
      );
      assert.ok(capturedError);
      assert.equal(capturedError.statusCode, 403);
    });

    if (process.env.MONGODB_URI && process.env.JWT_SECRET) {
      await connectDB();

      const testEmail = `test.admin.${Date.now()}@panthera.example`;
      const testPassword = 'StrongTestPassword#2026';

      const testAdmin = await Admin.create({
        name: 'Test Verification Admin',
        email: testEmail,
        password: testPassword,
        role: 'admin',
      });

      const tempProperty = await Property.create({
        title: 'Auth Test Public Property',
        city: 'Noida',
        locality: 'Sector 150',
        bhk: 2,
        price: 8500000,
        area: 1200,
        status: 'Ready',
        description:
          'Temporary property used to test public enquiry & protected CRUD.',
        image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c',
        propertyType: 'Apartment',
        isActive: true,
      });

      let issuedToken = '';
      let createdEnquiryId = null;
      let createdPropertyId = null;

      try {
        await runTest('Admin seed idempotency prevents duplicate email records', async () => {
          const existing = await Admin.findOne({ email: testEmail }).lean();
          assert.ok(existing);
          await assert.rejects(
            Admin.create({
              name: 'Duplicate Admin',
              email: testEmail,
              password: testPassword,
            })
          );
        });

        await runTest('Invalid email on login returns 401 generic message', async () => {
          const { status, body } = await requestJson(baseUrl, '/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({
              email: 'nobody@panthera.example',
              password: testPassword,
            }),
          });
          assert.equal(status, 401);
          assert.equal(body.message, 'Invalid email or password');
        });

        await runTest('Incorrect password on login returns 401 generic message', async () => {
          const { status, body } = await requestJson(baseUrl, '/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({
              email: testEmail,
              password: 'WrongPassword123',
            }),
          });
          assert.equal(status, 401);
          assert.equal(body.message, 'Invalid email or password');
        });

        await runTest('Valid admin login returns 200, safe profile, HttpOnly cookie, and token', async () => {
          const { status, headers, body } = await requestJson(
            baseUrl,
            '/api/auth/login',
            {
              method: 'POST',
              body: JSON.stringify({
                email: testEmail,
                password: testPassword,
              }),
            }
          );
          assert.equal(status, 200);
          assert.equal(body.success, true);
          assert.equal(body.data.admin.email, testEmail);
          assert.equal(body.data.admin.password, undefined);
          assert.ok(body.data.token);
          const setCookie = headers.get('set-cookie') || '';
          assert.ok(setCookie.includes('panthera_admin_token='));
          assert.ok(setCookie.toLowerCase().includes('httponly'));
          issuedToken = body.data.token;
        });

        await runTest('Valid token accesses GET /api/auth/me', async () => {
          const { status, body } = await requestJson(baseUrl, '/api/auth/me', {
            headers: { Authorization: `Bearer ${issuedToken}` },
          });
          assert.equal(status, 200);
          assert.equal(body.data.admin.email, testEmail);
          assert.equal(body.data.admin.password, undefined);
        });

        await runTest('Expired token on GET /api/auth/me returns 401', async () => {
          const expiredToken = jwt.sign(
            { id: testAdmin._id.toString(), role: 'admin' },
            process.env.JWT_SECRET,
            { expiresIn: '-1s' }
          );
          const { status } = await requestJson(baseUrl, '/api/auth/me', {
            headers: { Authorization: `Bearer ${expiredToken}` },
          });
          assert.equal(status, 401);
        });

        await runTest('Public GET /api/properties works without auth', async () => {
          const { status, body } = await requestJson(baseUrl, '/api/properties');
          assert.equal(status, 200);
          assert.equal(body.success, true);
        });

        await runTest('Public POST /api/enquiries works without auth', async () => {
          const { status, body } = await requestJson(baseUrl, '/api/enquiries', {
            method: 'POST',
            body: JSON.stringify({
              propertyId: tempProperty._id.toString(),
              name: 'Public Visitor',
              phone: '9876543210',
              email: 'visitor@example.com',
              message: 'Checking public enquiry submission without admin token.',
            }),
          });
          assert.equal(status, 201);
          createdEnquiryId = body.data._id;
        });

        await runTest('Protected POST /api/properties & GET /api/enquiries succeed with admin token', async () => {
          const createProp = await requestJson(baseUrl, '/api/properties', {
            method: 'POST',
            headers: { Authorization: `Bearer ${issuedToken}` },
            body: JSON.stringify({
              title: 'Auth Protected Created Property',
              city: 'Noida',
              locality: 'Sector 150',
              bhk: 3,
              price: 13500000,
              area: 1700,
              status: 'Ready',
              description:
                'Property created with valid admin JWT during Module 06 tests.',
              image:
                'https://images.unsplash.com/photo-1600585154340-be6161a56a0c',
              propertyType: 'Apartment',
            }),
          });
          assert.equal(createProp.status, 201);
          createdPropertyId = createProp.body.data._id;

          const listEnq = await requestJson(baseUrl, '/api/enquiries', {
            headers: { Authorization: `Bearer ${issuedToken}` },
          });
          assert.equal(listEnq.status, 200);

          const summaryRes = await requestJson(baseUrl, '/api/admin/summary', {
            headers: { Authorization: `Bearer ${issuedToken}` },
          });
          assert.equal(summaryRes.status, 200);
          assert.equal(
            typeof summaryRes.body.data.counts.totalActiveProperties,
            'number'
          );
          assert.ok(Array.isArray(summaryRes.body.data.recentProperties));
          assert.ok(Array.isArray(summaryRes.body.data.recentEnquiries));
        });

        await runTest('PATCH /api/auth/change-password updates admin password and verifies new login', async () => {
          const wrongRes = await requestJson(
            baseUrl,
            '/api/auth/change-password',
            {
              method: 'PATCH',
              headers: { Authorization: `Bearer ${issuedToken}` },
              body: JSON.stringify({
                currentPassword: 'WrongPassword123',
                newPassword: 'UpdatedPassword123!',
                confirmPassword: 'UpdatedPassword123!',
              }),
            }
          );
          assert.equal(wrongRes.status, 401);

          const okRes = await requestJson(
            baseUrl,
            '/api/auth/change-password',
            {
              method: 'PATCH',
              headers: { Authorization: `Bearer ${issuedToken}` },
              body: JSON.stringify({
                currentPassword: testPassword,
                newPassword: 'UpdatedPassword123!',
                confirmPassword: 'UpdatedPassword123!',
              }),
            }
          );
          assert.equal(okRes.status, 200);
          assert.equal(okRes.body.success, true);

          const loginWithNew = await requestJson(baseUrl, '/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({
              email: testEmail,
              password: 'UpdatedPassword123!',
            }),
          });
          assert.equal(loginWithNew.status, 200);
          assert.equal(loginWithNew.body.success, true);
        });

        await runTest('POST /api/auth/logout clears cookie and returns 200', async () => {
          const { status, headers, body } = await requestJson(
            baseUrl,
            '/api/auth/logout',
            { method: 'POST' }
          );
          assert.equal(status, 200);
          assert.equal(body.success, true);
          const setCookie = headers.get('set-cookie') || '';
          assert.ok(setCookie.includes('panthera_admin_token='));
        });
      } finally {
        if (createdEnquiryId) {
          await Enquiry.deleteOne({ _id: createdEnquiryId });
        }
        if (createdPropertyId) {
          await Property.deleteOne({ _id: createdPropertyId });
        }
        await Property.deleteOne({ _id: tempProperty._id });
        await Admin.deleteOne({ _id: testAdmin._id });
      }
    } else {
      console.log(
        '\nSKIP: End-to-end MongoDB auth tests (MONGODB_URI or JWT_SECRET missing)'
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
  console.error('Auth API test suite failed:', err);
  process.exit(1);
});
