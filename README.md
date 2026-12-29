# AmenityHub

[![Tests](https://github.com/parththakkar06/AmenityHub/actions/workflows/tests.yml/badge.svg)](https://github.com/parththakkar06/AmenityHub/actions/workflows/tests.yml)

Amenity booking for a residential society. Residents book shared facilities by time slot, and admins manage amenities and approve or reject bookings.

**Stack:** Angular 19, Angular Material, Chart.js, Node.js, Express 5, MongoDB (Mongoose)

## What it does

- Login with a one-time code sent by email, then a JWT session
- Bookings checked against the amenity's opening hours and existing bookings, so overlapping slots are refused even when two people book at the same moment
- Admin approval and rejection, with counts, revenue by amenity and usage trends
- A transaction record for each booking (payments are recorded, not processed by a gateway)

## Run it

You need Node.js and MongoDB.

```bash
cd Backend
cp .env.example .env    # fill in your own values
npm install
npm start               # http://localhost:3000
```

In another terminal:

```bash
cd Frontend
npm install
npm start               # http://localhost:4200
```

### Create an admin

Sign-up always creates a normal resident. Register the account first, then run this in `Backend/`:

```bash
npm run make-admin -- user@example.com
```

## Test it

With MongoDB running, in `Backend/`:

```bash
npm test
```

The tests use their own temporary databases and never send email. They cover access for signed-out users, residents and admins, and many people booking the same slot at once. Set `TEST_MONGODB_URI` if MongoDB isn't at `mongodb://127.0.0.1:27017`. GitHub Actions runs them on every push to `main` and every pull request.

## Access

- **Residents** can view amenities, book a slot, see their own bookings and change their own password.
- **Admins** can also manage amenities, approve or reject bookings, and see users, transactions and reports.

The API checks this on every request, not only the Angular pages.

## Layout

- `Backend/`: Express API with routes, controllers, models and auth middleware
- `Frontend/`: Angular app
