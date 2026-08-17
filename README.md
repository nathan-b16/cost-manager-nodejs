# Cost Manager RESTful Web Services

A Node.js microservices application for managing personal costs.
Built with Express.js, Mongoose, and Pino.

---

## Project Structure

```
CostManager/
├── service1-logs/        # Microservice 1 – Logs  (port 3001)
├── service2-users/       # Microservice 2 – Users (port 3002)
├── service3-costs/       # Microservice 3 – Costs (port 3003)
├── service4-about/       # Microservice 4 – About (port 3004)
└── package.json          # Root convenience scripts
```

Each service follows this internal layout:

```
serviceN-xxx/
├── app.js               # Express app + MongoDB connection
├── models/              # Mongoose schemas (models folder)
│   └── *.model.js
├── routes/              # Express route handlers
│   └── *.js
├── utils/
│   └── logger.js        # Pino logger + DB log writer
├── tests/
│   └── *.test.js        # Jest unit tests
├── .env                 # Environment variables (not committed)
├── .gitignore
└── package.json
```

---

## Setup

### 1. Prerequisites

- Node.js v18+
- A MongoDB Atlas cluster (free tier works fine)

### 2. Install dependencies

From the project root, install all four services at once:

```bash
npm run install:all
```

Or install each service individually:

```bash
cd service1-logs  && npm install
cd service2-users && npm install
cd service3-costs && npm install
cd service4-about && npm install
```

### 3. Configure environment variables

Each service has a `.env` file. Fill in your MongoDB Atlas connection string in **all four** `.env` files:

```
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/costmanager?retryWrites=true&w=majority
```

For **service4-about**, also set team member names:

```
TEAM_MEMBER_1_FIRST_NAME=Moshe
TEAM_MEMBER_1_LAST_NAME=Israeli
TEAM_MEMBER_2_FIRST_NAME=Yossi
TEAM_MEMBER_2_LAST_NAME=Cohen
```

> All four services share the **same** MongoDB database (`costmanager`).
> They each connect independently and use the same collections.

### 4. Initial database seed

Before running the project, make sure the `users` collection has the required imaginary user:

```json
{ "id": 123123, "first_name": "mosh", "last_name": "israeli", "birthday": "1990-01-01" }
```

You can add it by calling:

```
POST http://localhost:3002/api/add
Content-Type: application/json

{ "id": 123123, "first_name": "mosh", "last_name": "israeli", "birthday": "1990-01-01" }
```

---

## Running the Services

Start each service in a separate terminal:

```bash
# Terminal 1
cd service1-logs  && npm start   # http://localhost:3001

# Terminal 2
cd service2-users && npm start   # http://localhost:3002

# Terminal 3
cd service3-costs && npm start   # http://localhost:3003

# Terminal 4
cd service4-about && npm start   # http://localhost:3004
```

---

## API Endpoints

### Service 1 – Logs (port 3001)

| Method | URL         | Description              |
|--------|-------------|--------------------------|
| GET    | /api/logs   | Returns all log entries  |

---

### Service 2 – Users (port 3002)

| Method | URL              | Description                                         |
|--------|------------------|-----------------------------------------------------|
| POST   | /api/add         | Add a new user                                      |
| GET    | /api/users       | List all users                                      |
| GET    | /api/users/:id   | Get user details + total costs for that user        |

**POST /api/add – Request body:**
```json
{
  "id": 123123,
  "first_name": "mosh",
  "last_name": "israeli",
  "birthday": "1990-01-01"
}
```

**GET /api/users/123123 – Response:**
```json
{
  "id": 123123,
  "first_name": "mosh",
  "last_name": "israeli",
  "total": 42.5
}
```

---

### Service 3 – Costs (port 3003)

| Method | URL            | Description                                          |
|--------|----------------|------------------------------------------------------|
| POST   | /api/add       | Add a new cost item                                  |
| GET    | /api/report    | Get monthly report grouped by category               |

**POST /api/add – Request body:**
```json
{
  "userid": 123123,
  "description": "milk",
  "category": "food",
  "sum": 8
}
```

Supported categories: `food`, `health`, `housing`, `sport`, `education`

**GET /api/report – Query params:** `id`, `year`, `month`

Example: `GET /api/report?id=123123&year=2026&month=8`

**Response format:**
```json
{
  "userid": 123123,
  "year": 2026,
  "month": 8,
  "costs": [
    { "food":      [{"sum": 8, "description": "milk", "day": 17}] },
    { "health":    [] },
    { "housing":   [] },
    { "sport":     [] },
    { "education": [] }
  ]
}
```

> **Computed Design Pattern:** Reports for past months are computed once and
> cached in the `computedreports` collection. Future requests for the same
> month/year/user are served from the cache without querying `costs` again.

---

### Service 4 – About (port 3004)

| Method | URL         | Description                            |
|--------|-------------|----------------------------------------|
| GET    | /api/about  | Returns the development team members   |

**Response:**
```json
[
  { "first_name": "Moshe", "last_name": "Israeli" },
  { "first_name": "Yossi",  "last_name": "Cohen"   }
]
```

---

## Error Response Format

All errors return a JSON document with at minimum:

```json
{
  "id": "ERROR_CODE",
  "message": "Human readable description"
}
```

---

## Running Tests

Each service has its own Jest test suite. Run from inside the service directory:

```bash
cd service1-logs  && npm test
cd service2-users && npm test
cd service3-costs && npm test
cd service4-about && npm test
```

Tests use mocked Mongoose models — no real database connection required.

---

## Logging

Every HTTP request is logged using **Pino** and persisted to the MongoDB
`logs` collection. Each log document contains:

- `method` – HTTP verb
- `url` – request path
- `status` – response status code
- `timestamp` – when the request was received
- `message` – optional description

---

## Deployment Notes

Each microservice must run as a **separate process**. Deployment options:

- **Same server:** use different ports (3001–3004) — already configured.
- **Separate servers:** can all use port 3000 if desired.

Fill in the four service URLs in the submission form after deployment.
