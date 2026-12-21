# WheelsOnRoad — Vehicle Rental Platform

A full-stack vehicle rental application for discovering and booking cars and motorcycles. It includes customer and administrator workflows, a real-time availability layer, a 300-vehicle demo catalog, and a payment simulator.

## Live links

- **Customer application:** https://wheelsonroad-jeevank2865.vercel.app/
- **Backend API:** https://wheelsonroad-api.onrender.com/
- **Source code:** https://github.com/jeevank2865/WheelsOnRoad-Vehicle-Rental-MERN-Stack

> The deployed customer app is a portfolio demo. Payments in the default checkout are simulated and do not move money. Optional Razorpay support is limited to test mode when explicitly configured.

## Features

### Customer experience
- Browse and search a catalog of 300 demo vehicles, with category, price, and vehicle details.
- View vehicle specifications, image galleries, availability calendars, and date-based booking options.
- Create an account, sign in, manage a profile, and review bookings and trip history.
- Receive live fleet availability updates through Socket.IO.
- See rental quotes with weekday/weekend pricing and a 10% rental discount for bookings of 7 or more days; deposit is shown separately.
- Use the payment simulator for UPI, QR, or card demo flows, with transaction status/history and simulated partial refunds.

### Administrator experience
- Review bookings and manage fleet listings and vehicle status.
- Manage customer records and maintenance information.
- Configure payment display preferences, including UPI details and a QR image.
- Review simulated payment transactions and initiate simulated refunds.

### Booking and payment behavior
- Booking requests validate date ranges and vehicle availability on the server.
- MongoDB transactions and overlap checks protect against conflicting reservations; availability events are emitted after successful changes.
- The built-in payment simulator is the default and never transfers funds. Admin UPI settings are display preferences and do not change simulator behavior.
- Optional Razorpay integration is disabled unless test credentials and a separate webhook secret are configured. Do not use this portfolio setup for live payments.

## Technology stack

| Area | Technologies |
| --- | --- |
| Customer UI | React, JavaScript, HTML, CSS |
| Admin UI | React, Vite |
| API and real-time | Node.js, Express, Socket.IO |
| Database and data layer | MongoDB Atlas, Mongoose |
| Authentication | JWT, bcrypt, role-based access control |
| Deployment | Vercel (frontend), Render (API), MongoDB Atlas |

## Repository structure

```text
WheelsOnRoad-Vehicle-Rental-MERN-Stack/
├── admin/                 # Administrator React app (Vite)
├── backend/               # Express API, models, routes, services and seed/catalog data
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── fleet.json         # Demo fleet catalog
│   └── server.js
├── frontend/              # Customer React app (Create React App)
├── Images/                # Project screenshots and visual assets, if present
└── README.md
```

## Run locally

### Prerequisites

- Node.js 18 or later and npm
- A MongoDB Atlas database or local MongoDB replica set (booking transactions require transaction-capable MongoDB)

### 1. Configure the backend

Create `backend/.env`:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<database>?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret
```

The server also accepts `MONGO_URI` if that is the variable already configured in your environment. Keep secrets out of Git.

Optional Razorpay test mode only:

```env
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_test_key_secret
RAZORPAY_WEBHOOK_SECRET=a_separate_webhook_secret
```

Do not add production payment credentials to a demo deployment. Without these variables, use the built-in simulator.

### 2. Install dependencies

```bash
cd backend && npm install
cd ../frontend && npm install
cd ../admin && npm install
```

### 3. Start the services

Run each command in a separate terminal from the repository root:

```bash
cd backend && node server.js
```

```bash
cd frontend && npm start
```

```bash
cd admin && npm run dev
```

The backend defaults to port `5000`; the customer app uses the Create React App development server (usually port `3000`), and Vite usually serves the admin app at `5173`. Configure the frontend API base URL using the environment variable supported by its API client. If the backend CORS allowlist does not include the admin origin, add `http://localhost:5173` to that allowlist before using the local admin app.

## API overview

The Express API is organized around authentication, vehicles, bookings, payment, and administrator operations. Routes validate inputs and use JWT-protected middleware for account-specific and administrator-only actions. The exact route definitions in `backend/routes/` are the source of truth.

## Build and checks

```bash
cd frontend && npm run build
cd ../admin && npm run build
```

The customer app's test script is `npm test` (Create React App interactive test runner). Run checks from each package directory.

## Configuration and security notes

- Never commit `.env` files, database credentials, JWT secrets, or payment secrets.
- Use a dedicated database and restricted network access for deployments.
- This project is a demo portfolio application; simulated checkout and refunds are not real financial operations.
- Confirm deployment variables and the MongoDB network allowlist in their respective hosting dashboards.

## Author

**Jeevan K** — [GitHub](https://github.com/jeevank2865) · [LinkedIn](https://www.linkedin.com/in/jeevan-k2865/)
