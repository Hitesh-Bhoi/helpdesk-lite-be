# HelpDesk Lite API

Backend API for HelpDesk Lite, an internal support ticket tracker. The server uses Express, TypeScript, Mongoose, MongoDB, JWT, bcrypt, and Zod.

## Architecture

The backend is organized by responsibility:

```text
src/
├── config/         # Environment, database, and Express setup
├── controllers/    # HTTP request and response handling
├── middlewares/    # Authentication, roles, validation, and errors
├── models/         # Mongoose User, Ticket, and Comment schemas
├── routes/         # API route definitions
├── scripts/        # Administrative scripts
├── services/       # Application and database operations
├── types/          # Express request extensions and shared domain types
├── utils/          # Shared errors, JWT, passwords, pagination
└── validations/    # Zod request schemas
```

## Setup

Use Node.js and npm, and provide a MongoDB deployment. Transactions are used when creating comments, deleting a ticket and its comments, and changing user roles. MongoDB must run as a replica set; MongoDB Atlas deployments satisfy this. For local MongoDB, configure a replica set named `rs0` before using those operations.

```bash
cd server
npm install
cp .env.example .env
```

Set `JWT_SECRET` to a randomly generated value of at least 32 characters. For example, generate one locally with `openssl rand -base64 48` and copy the result into `.env`. Configure `MONGODB_URI` for your replica set.

Start the development server:

```bash
npm run dev
```

The server defaults to port `5000`. `GET /api/health` returns an API health response; it does not perform a database readiness check.

## Environment variables

| Variable             | Required  | Description                                                                       |
| -------------------- | --------- | --------------------------------------------------------------------------------- |
| `PORT`               | No        | HTTP port; defaults to `5000`                                                     |
| `NODE_ENV`           | No        | `development`, `test`, or `production`; defaults to `development`                 |
| `MONGODB_URI`        | No        | MongoDB connection string; defaults to local `helpdesk` database                  |
| `JWT_SECRET`         | No        | JWT signing secret; use a strong value in production, with a development fallback |
| `JWT_EXPIRES_IN`     | No        | Positive duration such as `15m`, `1h`, or `7d`; defaults to `1h`                  |
| `BCRYPT_SALT_ROUNDS` | No        | Bcrypt cost setting; defaults to `10`                                             |
| `CORS_ORIGIN`        | No        | Comma-separated allowed browser origins; defaults to `http://localhost:3000`      |
| `ADMIN_NAME`         | Seed only | Initial administrator's name                                                      |
| `ADMIN_EMAIL`        | Seed only | Initial administrator's email                                                     |
| `ADMIN_PASSWORD`     | Seed only | Initial administrator's password; uses signup password rules                      |

## Initial administrator

Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `.env`, then run:

```bash
npm run seed:admin
```

The seed is idempotent. It creates an administrator if the email is unused, reports success if that email already belongs to an admin, and refuses to promote an existing non-admin account. The User model hashes the password before it is stored. The seed does not change an existing admin's password.

## Authentication and authorization

Public signup creates employee accounts only. The request rejects a `role` field. Passwords must be at least 8 characters, no more than 72 UTF-8 bytes, and include a lowercase letter, uppercase letter, and number.

After login, send the returned token on protected requests:

```http
Authorization: Bearer <accessToken>
```

Tokens use HS256 and expire according to `JWT_EXPIRES_IN`. Each authenticated request reloads the user from MongoDB, so current role changes take effect on subsequent requests. Deleted users cannot continue using their token. There is no refresh or revocation mechanism; bearer tokens remain valid until expiration unless the user is deleted or another revocation mechanism is added.

Authentication endpoints share a rate limit of 10 requests per 15 minutes per client IP. The limiter uses in-memory storage and does not coordinate across multiple server instances.

### Role permissions

| Permission              | Employee        | Agent       | Admin       |
| ----------------------- | --------------- | ----------- | ----------- |
| Create tickets          | Yes             | No          | No          |
| List tickets            | Own only        | All         | All         |
| View ticket details     | Own only        | All         | All         |
| Add/read comments       | Own tickets     | All tickets | All tickets |
| Delete ticket           | Own open ticket | No          | No          |
| Assign a ticket to self | No              | Yes         | Yes         |
| Update status           | No              | Yes         | Yes         |
| List users/change roles | No              | No          | Yes         |

## API conventions

Successful responses use `{ "success": true, "message": "...", "data": ... }`. List endpoints also include a `pagination` object. Errors use `{ "success": false, "message": "..." }`.

Protected endpoints require the bearer header above. JSON request bodies use `Content-Type: application/json`. Unknown body and query fields are rejected. JSON request bodies are limited to 10 KB.

### Authentication

| Method | Endpoint           | Access        | Request                           | Success                        |
| ------ | ------------------ | ------------- | --------------------------------- | ------------------------------ |
| `POST` | `/api/auth/signup` | Public        | `{ "name", "email", "password" }` | `201`, safe employee profile   |
| `POST` | `/api/auth/login`  | Public        | `{ "email", "password" }`         | `200`, `{ accessToken, user }` |
| `GET`  | `/api/auth/me`     | Authenticated | No body                           | `200`, current safe profile    |

Signup normalizes email to lowercase. Duplicate email returns `409`. Login returns the same generic `401` message for an unknown email and a wrong password.

Example login response:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "<jwt>",
    "user": {
      "id": "<userId>",
      "name": "Avery Employee",
      "email": "avery@example.com",
      "role": "employee",
      "createdAt": "<ISO date>",
      "updatedAt": "<ISO date>"
    }
  }
}
```

### Tickets

| Method   | Endpoint                        | Access                        | Request / behavior                                                                          | Success                                         |
| -------- | ------------------------------- | ----------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `POST`   | `/api/tickets`                  | Employee                      | `{ "title", "description", "priority?" }`; requester comes from token; status starts `open` | `201` ticket                                    |
| `GET`    | `/api/tickets`                  | Employee own; agent/admin all | Query options below                                                                         | `200` tickets and pagination                    |
| `GET`    | `/api/tickets/:ticketId`        | Employee own; agent/admin all | 24-character MongoDB ObjectId                                                               | `200` ticket; inaccessible ticket is `404`      |
| `DELETE` | `/api/tickets/:ticketId`        | Employee                      | Deletes only caller's `open` ticket and related comments atomically                         | `200` confirmation; no eligible match is `404`  |
| `PATCH`  | `/api/tickets/:ticketId/assign` | Agent/admin                   | Empty body; assigns to caller if unassigned or already assigned to caller                   | `200` ticket; assigned to another user is `409` |
| `PATCH`  | `/api/tickets/:ticketId/status` | Agent/admin                   | `{ "status": "in_progress" }` or `{ "status": "resolved" }`                                 | `200` ticket; invalid transition is `409`       |

Ticket title is 3–160 characters, description is 1–5000 characters, and priority is `low`, `medium`, or `high` (default `medium`). Ticket search uses MongoDB text search on the title; it is token-based text search, not arbitrary substring matching.

List query options:

| Parameter      | Values / default                                | Meaning                                                                            |
| -------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------- |
| `page`         | Positive integer; default `1`                   | Page number                                                                        |
| `limit`        | `1`–`100`; default `10`                         | Page size                                                                          |
| `search`       | Up to 100 characters                            | Search title text                                                                  |
| `status`       | `open`, `in_progress`, `resolved`               | Status filter                                                                      |
| `priority`     | `low`, `medium`, `high`                         | Priority filter                                                                    |
| `assignedToMe` | `true` or `false`                               | Agents/admins can filter to their own assignments; employees cannot request `true` |
| `sortBy`       | `createdAt` or `updatedAt`; default `createdAt` | Sort field                                                                         |
| `sortOrder`    | `asc` or `desc`; default `desc`                 | Sort direction                                                                     |

Status transitions move forward only: `open → in_progress → resolved`. Repeating the current status is allowed; skipping or reversing a transition returns `409`.

### Ticket comments

| Method | Endpoint                          | Access                               | Request / behavior                              | Success                       |
| ------ | --------------------------------- | ------------------------------------ | ----------------------------------------------- | ----------------------------- |
| `GET`  | `/api/tickets/:ticketId/comments` | Employee own ticket; agent/admin any | Supports `page` and `limit`; oldest first       | `200` comments and pagination |
| `POST` | `/api/tickets/:ticketId/comments` | Employee own ticket; agent/admin any | `{ "content": "..." }`; author comes from token | `201` comment                 |

Comment content is 1–5000 characters. Responses include only the comment author's name, email, and role. Comment editing and deletion are not provided.

### User management

| Method  | Endpoint                  | Access | Request / behavior          | Success                         |
| ------- | ------------------------- | ------ | --------------------------- | ------------------------------- | ---------- | -------------------------- |
| `GET`   | `/api/users`              | Admin  | Supports `page` and `limit` | `200` safe users and pagination |
| `PATCH` | `/api/users/:userId/role` | Admin  | `{ "role": "employee"       | "agent"                         | "admin" }` | `200` safe updated profile |

Role changes use a transaction and cannot remove the last administrator. Current database roles are loaded by auth middleware, so changes apply to subsequent requests.

### Pagination response example

```json
{
  "success": true,
  "message": "Tickets retrieved successfully",
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 10,
    "totalRecords": 0,
    "totalPages": 0,
    "hasNextPage": false,
    "hasPreviousPage": false
  }
}
```

## Data relationships

- A user can request many tickets; each ticket has one immutable requester.
- A ticket can be assigned to one user or remain unassigned.
- A ticket can have many comments; each comment has one ticket and one immutable author.
- Comments are stored separately and removed in the same transaction when an eligible ticket is deleted.

## Common status codes

| Status | Meaning                                                                                   |
| ------ | ----------------------------------------------------------------------------------------- |
| `200`  | Successful read or update                                                                 |
| `201`  | Resource created                                                                          |
| `400`  | Invalid body, route ID, or query                                                          |
| `401`  | Missing, invalid, or expired token; deleted account                                       |
| `403`  | Role or permission denied                                                                 |
| `404`  | Missing or inaccessible resource                                                          |
| `409`  | Duplicate email, assignment conflict, invalid status transition, or last-admin protection |
| `413`  | Request payload too large                                                                 |
| `429`  | Authentication rate limit exceeded                                                        |
| `500`  | Unexpected server error; internal details are not returned                                |
