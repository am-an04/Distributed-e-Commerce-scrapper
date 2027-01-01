# Multi-Platform Product Search Engine

[Open IntelEngine](https://distributed-e-commerce-scrapper.vercel.app/) · [Local setup](#local-setup) · [Search and checks](#search-and-checks)

Search for a product such as **wireless headphones** and compare prices as stores respond. No account is needed to search. A slow or unavailable store can leave a partial result set.

## How search works

The shopping dashboard compares prices from 15 configured stores. Express sends one task per selected store to Redis. Playwright workers save products in MongoDB, and the dashboard shows progress as each store finishes. Searches are public. Sign in to use the cart, wishlist, alerts, bookings and review submission.

Restaurant and hotel searches use records in MongoDB. An empty database has no venue listings. Bookings affect local inventory only. Each venue has one availability counter across all dates, and the app does not confirm reservations with external providers.

---

## Screenshots

### 1. Product search
Search and compare live deals across Amazon, Flipkart, Myntra, Ajio, Tata CLIQ, Snapdeal, Meesho, Puma, Nike, and more with instant sorting and lowest price detection.

![Multi-Store Shopping Scraper](docs/images/shopping-scraper.png)

---

### 2. Nearby Restaurants & Table Reservations
Discover nearby dining, fine dining, and fast food spots with live GPS location detection, stored distances, ratings, and instant table booking.

![Nearby Restaurants & Table Reservations](docs/images/nearby-restaurants.png)

---

### 3. Hotel Stays & Room Availability
Browse luxury resorts, beachside hotels, and boutique stays. Filter by amenities (Beachfront, Swimming Pool, Spa, Free WiFi, Rooftop Bar) and check instant room availability.

![Hotel Stays & Rooms](docs/images/hotel-stays.png)

---

### 4. Community Reviews & Website Feedback
Share user experience, report bugs/faults, submit feature suggestions, and upvote helpful community feedback.

![Community Reviews & Feedback](docs/images/reviews-feedback.png)

---

## Features

- **Multi-Store Aggregation**: Distributed scraping workers aggregate e-commerce products in parallel.
- **GPS Location Detection**: Suggest a city from browser geolocation.
- **Price Drop Alerts**: Flag discounts of at least 5% against the listed original price when loading alerts or completing a search. There is no scheduled price monitor.
- **Cart & Wishlist Drawers**: Seamless slide-out drawers for managing saved deals and cart items.
- **JWT User Authentication**: Secure login and signup with personalized saved state.
- **Shopping interface** — The white storefront includes nine category shortcuts, search, store filters and product sorting. The category pictures are illustrations. Prices come from search results.

---

## Technology

- **Frontend**: React, Vite, TailwindCSS / Custom Glassmorphic Styling, Lucide Icons
- **Backend API**: Node.js, Express.js, JWT Authentication
- **Worker Engine**: Distributed Worker Nodes, Playwright with Chromium
- **Database & Cache**: MongoDB (Mongoose Schemas), Redis (Task Queue & Cache)

---

## Local setup

Use Node.js 22.12+ or Node.js 24, MongoDB and Redis. Run the following from the extracted project root in PowerShell.

```powershell
npm ci
npm --prefix frontend ci
npx playwright install chromium
Copy-Item .env.example .env
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Copy the generated value into JWT_SECRET in the root .env file. Preserve an existing .env when updating. Set MONGO_URI and REDIS_URL for remote services or leave them blank for local defaults on ports 27017 and 6379. On Windows, use an existing Redis service, WSL or a hosted Redis instance if embedded Redis cannot start. Set WORKER_COUNT=1 to reduce local memory use.

```powershell
npm start
```

Open the Vite URL printed in the terminal, normally http://localhost:5173. The API defaults to http://localhost:3000. The local launcher uses a separate Redis queue prefixed with `local:` to avoid taking deployed searches. The local launcher generates a temporary secret when JWT_SECRET is blank, which invalidates sessions after restart. Direct API startup requires a secret of at least 32 characters.

## Docker and deployment

Set JWT_SECRET in .env before running Compose. From the project root, run `npm run build` to build and start the API, MongoDB, Redis and three workers. In another terminal run `npm --prefix frontend run dev` after installing frontend dependencies. Use `npm run down` to stop the stack. Compose uses its own MongoDB volume and internal database URLs.

For separate deployments use `npm run api` and `npm run worker` with the same MONGO_URI and REDIS_URL. Install Chromium on each worker or use docker/worker.Dockerfile. An existing browser can be selected with CHROMIUM_PATH. Set VITE_API_URL to your API origin before building the frontend. Never put database credentials or JWT_SECRET in frontend variables.

Deploy the worker, API and frontend together. The queue format changed. Drain old tasks before switching versions. At least one worker must be running to process searches.

## Search and checks

- POST /api/search accepts a productName string of 1–150 characters and returns a server-generated searchId.
- GET /api/results?searchId=ID returns a price-sorted array. Add &progress=1 for products and counts of total, completed and failed stores. Completed includes failures. Status expires after one hour.
- Polling continues while stores finish. After 90 seconds without progress, the dashboard keeps any results already shown. Each worker can reuse successful product listings for two minutes. Confirm prices on the store page. A worker crash after removing a task from Redis can leave that search incomplete. There is no automatic requeue. External stores may change their markup or deny access.
- Inventory updates are conditional. A failed booking insert triggers an attempt to restore inventory. A process crash between writes may require reconciliation.

Run `npm test` for unit tests and `npm run test:browser` for local HTML extraction with Chromium. Run `npm --prefix frontend run lint` and `npm --prefix frontend run build` to check the frontend.

For `npm run test:integration`, start disposable MongoDB on 127.0.0.1 port 27081 and disposable Redis on 127.0.0.1 port 16879 with database 15 empty. The suite creates and removes a unique MongoDB test database. A fixture replaces external store responses while exercising the API, Redis worker and database writes.

## License

MIT License. Created by Aman.
