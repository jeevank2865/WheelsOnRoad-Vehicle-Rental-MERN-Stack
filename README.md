# WheelsOnRoad — Vehicle Rental Platform

A full-stack booking platform for discovering and renting cars and motorcycles. The repository contains a customer application, an administrator console, an Express API, MongoDB persistence, and Socket.IO events for availability updates.

[![Live customer app](https://img.shields.io/badge/Live-Customer%20App-111827?style=for-the-badge)](https://wheelsonroad-jeevank2865.vercel.app/)
[![API](https://img.shields.io/badge/API-Render-46E3B7?style=for-the-badge)](https://wheelsonroad-api.onrender.com/)

| Resource | Link |
| --- | --- |
| Customer app | https://wheelsonroad-jeevank2865.vercel.app/ |
| Backend API | https://wheelsonroad-api.onrender.com/ |
| GitHub repository | https://github.com/jeevank2865/WheelsOnRoad-Vehicle-Rental-MERN-Stack |

> **Demo note:** Default UPI, QR, and card checkout, transaction results, and refunds are simulated; they do not transfer money. Razorpay support is optional and test-mode only when credentials are explicitly configured. This portfolio demo is not a live payment service.

## Screenshots

### Landing page and vehicle discovery
![WheelsOnRoad landing page](Images/1st.png)

### Fleet listing
![Vehicle fleet listing](Images/User%20Fleet%20Page.png)

### Vehicle details and gallery
![Vehicle details](Images/Vehicle%20Details%20Page.png)

### Demo UPI checkout
![UPI checkout simulator](Images/UPI%20Checkout.png)

### Admin fleet management
![Admin fleet management console](Images/%20Fleet%20Management%20Console.png)

### MongoDB vehicle data
![MongoDB Atlas vehicle collection](Images/MongoDB%20Database.png)

## Features

### Customer application
- Browse a **300-vehicle demo catalog** of cars and motorcycles, with category and vehicle details.
- Search and explore vehicle cards, specifications, features, photos, and related vehicles.
- Check dates, availability, calendar information, and rental quote before creating a booking.
- Register/sign in, manage a customer profile, and review bookings or trip history.
- Get live fleet availability events over Socket.IO when inventory changes.
- View weekday/weekend pricing, rental duration, a 10% rental discount for rentals of 7+ days, and a separately displayed security deposit.
- Complete a demo checkout using UPI, QR, or card simulation; view statuses/history and simulate partial refunds.

### Admin console
- Review and update booking statuses; manage vehicles and availability.
- Maintain customer and fleet records, including vehicle status and maintenance information.
- Configure UPI display preferences and a QR image for the admin payment settings.
- Review demo transactions and simulate full or partial refunds.
- Admin APIs are protected by authentication and role authorization.

### Booking integrity
- The API validates rental dates and checks for existing overlapping reservations.
- Booking writes use MongoDB transactions and a vehicle calendar version to coordinate competing requests.
- Availability notifications are emitted through Socket.IO following successful booking/fleet changes.

## Architecture

```mermaid
flowchart LR
    Customer[Customer React app] --> API[Express REST API]
    Admin[Admin React console] --> API
    API --> DB[(MongoDB Atlas)]
    API <-->|Socket.IO events| Customer
```

The customer app and admin console are separate React applications. Both call the Node.js/Express backend. Mongoose models persist users, vehicles, bookings, and payment settings. JWT middleware protects user and admin operations; Socket.IO carries real-time fleet updates to connected clients.

## Key user flows

### Search and booking

```mermaid
flowchart LR
    Browse[Browse fleet] --> Details[Choose vehicle and dates]
    Details --> Quote[Check availability and quote]
    Quote --> Reserve[Create booking]
    Reserve --> Pay[Complete demo checkout]
```

1. The customer selects a vehicle and rental dates.
2. The API validates the date range, calculates the quote, and checks for conflicts.
3. If available, the API creates a pending booking and records its calculated rental days, cost, and deposit.
4. The customer completes the simulator flow. The application records a demo payment result and updates booking/payment status.
5. Successful changes trigger a fleet availability event; the customer can review booking details in their account.

### Demo payment and refund

```mermaid
flowchart LR
    Booking[Pending booking] --> Method[UPI, QR, or card demo]
    Method --> Result[Simulated result and transaction]
    Result --> Refund[Optional simulated partial refund]
```

The simulator can represent success, failure, or expiry and keeps transaction history for demonstration. Simulated refunds update demo records only. Configured UPI display information is not used to transfer funds. Optional Razorpay test mode uses Razorpay test credentials and a dedicated webhook secret; never use live credentials in this demo.

### Administrator operations

```mermaid
flowchart LR
    SignIn[Admin sign-in] --> Manage[Manage fleet and bookings]
    Manage --> Update[Update status, customer, or maintenance data]
    Update --> Notify[Persist and publish availability update]
```

## Data model overview

| Model | Key information |
| --- | --- |
| **User** | Name, unique email, bcrypt-hashed password, role (customer, artisan, or admin), timestamps |
| **Vehicle** | Name/title, make/model/year, type/category, engine/power, daily and weekend rates, deposit, images, features/specifications, branch, availability, rating/reviews |
| **Booking** | References to vehicle and user, start/end dates, total days/cost, deposit, payment status, booking status, optional Razorpay identifiers, timestamps |
| **PaymentSettings** | Admin-configured UPI/payment display preferences and QR image settings |

Vehicle documents include separate image URLs and product specifications. Booking status and payment status are stored separately to represent booking lifecycle and checkout outcome independently.

## API areas

Routes are mounted by the Express server and implemented under backend/src/routes/ and backend/src/controllers/.

| Route module | Main operations |
| --- | --- |
| authRoutes.js | Register, login, and authenticated profile operations |
| vehicleRoutes.js | List/detail, availability check, and admin vehicle create/update/delete |
| bookingRoutes.js | Create booking, get current user bookings, admin list, update booking status |
| paymentRoutes.js | Demo payment and optional Razorpay test-mode operations |
| paymentSettingsRoutes.js | Read/update administrator payment display settings |

All writes should go through the API so authentication, authorization, input checks, booking overlap validation, and persistence rules are applied.

## Technology

| Layer | Stack |
| --- | --- |
| Customer UI | React 18, React Router, Axios, Socket.IO Client, Lucide React |
| Admin UI | React 18, Vite, React Router |
| Backend | Node.js, Express, Socket.IO |
| Database | MongoDB Atlas, Mongoose |
| Security | JWT, bcryptjs, role-based authorization |
| Deployment | Vercel, Render, MongoDB Atlas |

## Repository structure

```text
WheelsOnRoad-Vehicle-Rental-MERN-Stack/
├── Images/                         # Screenshots used in this README
├── admin/                          # Admin React/Vite application
│   └── src/Components, Pages/      # Admin UI components and screens
├── backend/
│   ├── src/config/                 # Database connection
│   ├── src/controllers/            # Auth, vehicle, booking, payment logic
│   ├── src/middlewares/            # Authentication and role checks
│   ├── src/models/                 # User, Vehicle, Booking, PaymentSettings
│   ├── src/routes/                 # Express route modules
│   ├── src/services/               # Rental pricing service
│   ├── fleet.json                  # Vehicle demo catalog
│   ├── catalog.js                  # Catalog validation/helpers
│   ├── seedVehicles.js             # Fleet seeding utility
│   └── server.js                   # API and Socket.IO entry point
├── frontend/                       # Customer React application
│   └── src/Components, Pages/      # Customer UI, booking, account and admin screens
└── README.md
```

## Run locally

### Requirements

- Node.js 18+ and npm
- MongoDB Atlas or a transaction-capable MongoDB replica set

### 1. Configure the backend

Create backend/.env:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>/<database>?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret
```

The server also supports MONGO_URI. Keep .env and all secrets out of Git.

Optional Razorpay test mode only:

```env
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_test_key_secret
RAZORPAY_WEBHOOK_SECRET=a_separate_webhook_secret
```

Without these variables, use the built-in payment simulator.

### 2. Install dependencies

From the repository root, install each package:

```bash
cd backend && npm install
cd ../frontend && npm install
cd ../admin && npm install
```

### 3. Start the services

Open a separate terminal for each command:

```bash
cd backend && node server.js
```

```bash
cd frontend && npm start
```

```bash
cd admin && npm run dev
```

The API defaults to port 5000; the customer app usually runs at http://localhost:3000 and the admin app at http://localhost:5173. The API must allow the local admin origin in its CORS configuration. Configure each UI's API base URL in the relevant app environment/configuration.

### Build

```bash
cd frontend && npm run build
cd ../admin && npm run build
```

frontend includes a Create React App test script (npm test). The backend package currently does not define a general npm test script; its booking service test file is backend/trip.test.js.

## Deployment notes

- **Frontend:** Vercel
- **Backend/API:** Render
- **Database:** MongoDB Atlas
- Set backend environment variables in Render and allow the Render service to access the Atlas cluster.
- Configure the deployed frontend API URL and allow the deployed frontend origin in backend CORS settings.
- For live availability, keep the API and Socket.IO URL configuration aligned.
- Never commit database credentials, JWT secrets, or payment keys. The public demo should use simulated payment or Razorpay test keys only.

## Author

**Jeevan K** · [GitHub](https://github.com/jeevank2865) · [LinkedIn](https://www.linkedin.com/in/jeevan-k2865/)
