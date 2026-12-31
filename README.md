# panthera-property-listing-backend

Backend REST API for **Panthera Property Listing**, built with **Node.js**, **Express.js (ES Modules)**, and **MongoDB Atlas (Mongoose)**.

---

## Tech Stack

- **Runtime**: Node.js (ES Modules)
- **Framework**: Express.js 4
- **Database**: MongoDB Atlas with Mongoose 8
- **Middleware**: CORS, JSON & URL-encoded body parsing, centralized error handler
- **Dev & Testing**: Nodemon, Node `assert` / `http` verification suites, Postman collection

---

## Folder Structure

```text
backend/
├── postman/
│   └── panthera-properties.postman_collection.json
├── src/
│   ├── config/
│   │   └── db.js                 # MongoDB Atlas connection
│   ├── controllers/
│   │   ├── enquiry.controller.js
│   │   └── property.controller.js
│   ├── middleware/
│   │   └── error.middleware.js   # 404 & centralized error handler
│   ├── models/
│   │   ├── enquiry.model.js      # Enquiry schema & indexes
│   │   └── property.model.js     # Property schema & indexes
│   ├── routes/
│   │   ├── enquiry.routes.js
│   │   └── property.routes.js
│   ├── seed/
│   │   └── property.seed.js      # 16 deterministic Indian property records
│   ├── services/
│   │   ├── enquiry.service.js
│   │   └── property.service.js
│   ├── tests/
│   │   ├── db.verify.js
│   │   ├── enquiry.api.test.js
│   │   └── property.api.test.js
│   ├── utils/
│   │   ├── apiResponse.js
│   │   ├── queryHelpers.js
│   │   └── validators.js
│   ├── seed.js                   # Development seed script
│   └── server.js                 # Express app & startup
├── .env.example
├── .gitignore
└── package.json
```

---

## Environment Configuration

Copy `.env.example` to `.env` and fill in your MongoDB Atlas URI:

```bash
cp .env.example .env
```

```env
PORT=8000
NODE_ENV=development
MONGODB_URI=your_mongodb_atlas_connection_string
CLIENT_URL=http://localhost:3000
```

> Never commit `.env` or expose database credentials in logs.

---

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Seed sample properties (development only)**
   ```bash
   npm run seed
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```
   API runs at `http://localhost:8000`.

---

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Express API with Nodemon on port `8000` |
| `npm start` | Start Express API in production mode |
| `npm run seed` | Clear & seed 16 sample properties (blocked in `production`) |
| `npm run test:db` | Verify Mongoose schemas, validations, and DB connection |
| `npm run test:api` | Run Property CRUD API tests |
| `npm run test:enquiries` | Run Enquiry Management API tests |

---

## API Endpoints

### Health
- `GET /` — API service banner
- `GET /api/health` — API & MongoDB connection telemetry (`200` / `503`)

### Properties (`/api/properties`)
- `GET /api/properties` — List active properties (`page`, `limit`, `search`, `city`, `locality`, `bhk`, `minPrice`, `maxPrice`, `status`, `propertyType`, `furnishing`, `isFeatured`, `sort`)
- `GET /api/properties/:id` — Get single active property
- `POST /api/properties` — Create property *(Admin auth planned in Module 06)*
- `PUT /api/properties/:id` — Update supplied fields *(Admin auth planned in Module 06)*
- `DELETE /api/properties/:id` — Soft-delete property (`isActive=false`) *(Admin auth planned in Module 06)*

### Enquiries (`/api/enquiries`)
- `POST /api/enquiries` — Submit enquiry for an active property
- `GET /api/enquiries` — List enquiries with pagination, filters, search & sort *(Admin auth planned in Module 06)*
- `GET /api/enquiries/:id` — Get single enquiry with populated property details *(Admin auth planned in Module 06)*
- `PATCH /api/enquiries/:id/status` — Update status (`New`, `Contacted`, `Closed`) *(Admin auth planned in Module 06)*
- `DELETE /api/enquiries/:id` — Delete enquiry *(Admin auth planned in Module 06)*
