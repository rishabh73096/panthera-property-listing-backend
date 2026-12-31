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
  return { status: res.status, headers: res.headers, body };
}

async function main() {
  console.log('--- Panthera Module 12: Security Hardening Tests ---\n');

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await runTest('Helmet security headers are present on responses', async () => {
      const { status, headers } = await requestJson(baseUrl, '/');
      assert.equal(status, 200);
      assert.equal(headers.get('x-content-type-options'), 'nosniff');
      assert.ok(headers.get('x-frame-options'));
    });

    await runTest('Allowed CORS origin receives credentials headers', async () => {
      const { status, headers } = await requestJson(baseUrl, '/api/health', {
        headers: { Origin: 'http://localhost:3000' },
      });
      assert.ok(status === 200 || status === 503);
      assert.equal(
        headers.get('access-control-allow-origin'),
        'http://localhost:3000'
      );
      assert.equal(headers.get('access-control-allow-credentials'), 'true');
    });

    await runTest('Disallowed CORS origin is rejected with 403', async () => {
      const { status, body } = await requestJson(baseUrl, '/', {
        headers: { Origin: 'https://unauthorized-origin.example' },
      });
      assert.equal(status, 403);
      assert.equal(body.success, false);
    });

    await runTest('NoSQL operator injection on login is sanitized and rejected (400)', async () => {
      const { status, body } = await requestJson(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: { $ne: '' },
          password: { $gt: '' },
        }),
      });
      assert.equal(status, 400);
      assert.equal(body.success, false);
    });

    await runTest('Oversized request payload (>100kb) is rejected with 413', async () => {
      const oversizedTitle = 'A'.repeat(120 * 1024);
      const { status, body } = await requestJson(baseUrl, '/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({ message: oversizedTitle }),
      });
      assert.equal(status, 413);
      assert.equal(body.success, false);
    });

    await runTest('RateLimit headers are active on login and public enquiry endpoints', async () => {
      const loginRes = await requestJson(baseUrl, '/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      assert.ok(loginRes.headers.get('ratelimit-limit'));

      const enqRes = await requestJson(baseUrl, '/api/enquiries', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      assert.ok(enqRes.headers.get('ratelimit-limit'));
    });

    await runTest('Unauthorized property creation & deletion return 401', async () => {
      const createRes = await requestJson(baseUrl, '/api/properties', {
        method: 'POST',
        body: JSON.stringify({ title: 'Blocked' }),
      });
      assert.equal(createRes.status, 401);

      const delRes = await requestJson(
        baseUrl,
        `/api/properties/${new mongoose.Types.ObjectId().toString()}`,
        { method: 'DELETE' }
      );
      assert.equal(delRes.status, 401);
    });

    if (process.env.MONGODB_URI && process.env.JWT_SECRET) {
      await connectDB();

      const testAdmin = await Admin.create({
        name: 'Security Test Admin',
        email: `sec.test.${Date.now()}@panthera.example`,
        password: 'StrongSecurityPassword#2026',
        role: 'admin',
      });
      const token = jwt.sign(
        { id: testAdmin._id.toString(), role: 'admin' },
        process.env.JWT_SECRET,
        { expiresIn: '5m' }
      );
      const prop = await Property.create({
        title: 'Security Verification Residence',
        city: 'Noida',
        locality: 'Sector 150',
        bhk: 3,
        price: 15000000,
        area: 1800,
        status: 'Ready',
        description:
          'Temporary property used to test unexpected update fields.',
        image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c',
        propertyType: 'Apartment',
      });

      try {
        await runTest('Unexpected update fields only are rejected with 400', async () => {
          const { status } = await requestJson(
            baseUrl,
            `/api/properties/${prop._id.toString()}`,
            {
              method: 'PUT',
              headers: { Authorization: `Bearer ${token}` },
              body: JSON.stringify({
                __proto_hack__: true,
                $set: { price: 1 },
                randomField: 'ignored',
              }),
            }
          );
          assert.equal(status, 400);
        });
      } finally {
        await Property.deleteOne({ _id: prop._id });
        await Admin.deleteOne({ _id: testAdmin._id });
      }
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
  console.error('Security test suite failed:', err);
  process.exit(1);
});
