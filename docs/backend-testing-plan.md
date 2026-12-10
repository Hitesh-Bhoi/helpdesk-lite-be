# HelpDesk Lite backend testing plan

This document describes backend test coverage. A partial automated suite has been added and run; the status and remaining scenarios are recorded below.

## Initial automated coverage

The plan has now been started with `test/api.test.ts`, using Node's test runner, Supertest, and an isolated MongoDB replica set. The executed suite currently covers signup role rejection and duplicate email, safe profiles, employee ticket isolation, assignment success/conflict, status authorization and transitions, comment access and author projection, open-ticket/comment deletion, invalid auth, ticket/user/comment pagination, role updates, and concurrent last-admin demotions. The latest run passed all 5 reported tests (including nested cases).

Remaining planned coverage includes seed-script behavior, concurrent duplicate signup and ticket claims, expired-token and malformed-ID cases, broad validation boundaries, pagination/filter/sort combinations, CORS/Helmet and payload limits, transaction rollback/failure paths, and production error/log redaction. Add these cases before treating this plan as fully covered.

## Test environment

- Run integration tests against an isolated MongoDB database configured as a replica set. Comment creation/deletion and role changes use transactions.
- Use a test-only JWT secret and short token expirations. Never use production credentials or data.
- Reset collections between tests; ensure unique indexes are built before duplicate-email scenarios.
- Exercise the Express app through HTTP requests and test services/models separately where isolation makes results clearer.
- For concurrency cases, launch requests simultaneously and assert final database state as well as each response.

## Authentication

| Scenario                                                                                                                                                 | Expected result                                             |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Signup with valid name, email, and strong password                                                                                                       | `201`; employee profile returned                            |
| Signup with email in mixed case, then repeat with normalized case                                                                                        | First succeeds; duplicate returns `409`                     |
| Signup includes `role`, extra field, missing field, malformed email, whitespace-only name, short/weak password, or password over 72 UTF-8 bytes          | `400`; no account created                                   |
| Concurrent signups use the same email                                                                                                                    | Exactly one account created; losing request gets `409`      |
| Stored password is inspected through a database query                                                                                                    | Value is a bcrypt hash and differs from submitted plaintext |
| Normal user queries, signup, login, and `/me` response are inspected                                                                                     | Password is not returned                                    |
| Login with correct credentials                                                                                                                           | `200`; signed token and safe profile returned               |
| Login with unknown email or wrong password                                                                                                               | Same generic `401` response                                 |
| Login email casing/outer whitespace differs                                                                                                              | Normalized lookup succeeds                                  |
| Login with missing/empty password or unknown fields                                                                                                      | `400`                                                       |
| `/me` with a valid token                                                                                                                                 | `200`; profile and current database role returned           |
| `/me` without Bearer token, malformed token, wrong algorithm/signature, missing subject/expiration, expired token, malformed subject ID, or deleted user | `401`                                                       |

## Authentication and role middleware

- Confirm protected routes reject missing and invalid credentials before reaching controllers.
- Confirm `authorizeRoles` returns `401` if no authenticated user is attached and `403` for a logged-in user with a disallowed role.
- Confirm explicit allowlists work for one role and multiple roles.
- Change a user's role in the database, then reuse an otherwise valid token; the next request must enforce the new role.
- Confirm invalid requests to signup/login are rate limited consistently and the limiter returns the standard error envelope with `429`.
- Confirm rate limits are documented/tested per process and do not assume shared state across server replicas.

## Ticket creation and access control

- Employee creates a valid ticket; requester is the authenticated employee, status is `open`, and priority defaults to `medium` when omitted.
- Test valid `low`, `medium`, and `high` priorities.
- Reject missing/short/oversized title, blank/oversized description, invalid priority, protected fields (`requester`, `assignee`, `status`), and unknown fields.
- Confirm agent/admin ticket creation returns `403`.
- Employee ticket list contains only that employee's tickets; other employee records never appear, regardless of query filters.
- Agent/admin lists can include tickets from multiple employees.
- Employee reads own ticket successfully and receives `404` for another employee's ticket, with the same response as a nonexistent ticket.
- Agent/admin can read existing tickets; nonexistent IDs return `404`.
- Malformed route IDs return `400` before database lookup.

## Ticket deletion and data integrity

- Employee deletes own `open` ticket; endpoint succeeds and the ticket and all its comments are gone.
- Employee cannot delete own `in_progress` or `resolved` ticket; endpoint returns `404` and data remains.
- Employee cannot delete another employee's open ticket; endpoint returns `404` and data remains.
- Agent/admin deletion returns `403`.
- Race deletion against a status transition from `open` to `in_progress`; final state must never be a deleted non-open ticket with surviving comments.
- Force comment deletion failure during the transaction; verify the ticket remains and the transaction rolls back.

## Assignment

- Agent/admin claims an unassigned ticket; assignee becomes the authenticated user.
- Repeating assignment by the same user succeeds without changing the assignee.
- A second agent concurrently claims the same unassigned ticket; only one becomes assignee and the other receives `409`.
- Attempt to claim a ticket assigned to another user; receive `409` and preserve the existing assignee.
- Missing ticket returns `404`; malformed ID returns `400`.
- Employee receives `403`; any body field such as `assignee`, `requester`, or `role` is rejected.

## Ticket status lifecycle

- Agent/admin moves `open → in_progress → resolved` successfully.
- Repeating the current state succeeds.
- Reject `open → resolved`, `in_progress → open`, and `resolved → in_progress` with `409`.
- Employee receives `403` even with a valid status body.
- Reject missing, invalid, or unexpected status fields with `400`.
- Race `open → in_progress` against `in_progress → resolved`; final state must obey the allowed transition order, and stale/backward requests must not overwrite a later state.
- Missing ticket returns `404`.

## Comments

- Employee adds and lists comments on own ticket; author is set from the authenticated user.
- Agent/admin add and list comments on accessible tickets.
- Employee cannot read or comment on another employee's ticket; both operations return `404`.
- Missing parent ticket returns `404`; malformed ticket ID returns `400`.
- Reject empty/whitespace-only, oversized, missing, and extra comment fields.
- Verify comment results sort oldest first with stable ordering for equal timestamps.
- Verify pagination returns correct records and metadata across first, middle, last, and out-of-range pages.
- Verify populated author response contains only name, email, and role, never password or unrelated fields.
- Race comment creation against deletion of an open ticket; transaction results must not leave an orphan comment.

## User management and admin seed

- Admin lists users and receives only safe profile fields.
- Employee/agent cannot list users or change roles (`403`).
- Admin changes employee to agent, agent to employee, and valid user to admin; updated response is safe and next authenticated request uses the changed role.
- Reject invalid/missing role, extra fields, malformed user ID, and nonexistent user ID.
- Final administrator cannot be demoted; response is `409` and role remains admin.
- Two concurrent requests attempt to remove the final two admins; at least one administrator must remain.
- Seed creates a new admin with a hashed password and configured email/name.
- Re-running seed for an existing admin succeeds without changing password or role.
- Seed refuses an existing non-admin account and never promotes it.
- Missing/invalid seed credentials fail without logging the password.
- Concurrent seed invocations result in one admin record and idempotent success for the duplicate.

## Pagination, filters, and sorting

- Default page and limit are applied; requested limit up to 100 is honored.
- Reject zero, negative, decimal, non-numeric, repeated/array, oversized limit, excessive page offset, and unexpected query fields.
- Validate title search trims whitespace, rejects empty/oversized input, searches title text, and cannot inject MongoDB operators.
- Validate each status and priority filter and their combinations.
- `assignedToMe=true` returns only the current agent/admin's assignments; employee request receives `403`.
- Sort by `createdAt` and `updatedAt` in ascending and descending order; equal timestamps remain deterministic.
- Verify authorization scope is applied with each filter, including employees combining search/status/priority.
- Verify pagination metadata (`totalRecords`, `totalPages`, next/previous flags) for empty data, one page, multiple pages, and out-of-range pages.
- Test pagination on users and comments as well as tickets.

## Error handling and security

- All validation, auth, authorization, not-found, conflict, rate-limit, payload-size, and unexpected errors use the documented response structure.
- Invalid JSON returns `400`; payload above 10 KB returns `413`; unknown route returns `404`.
- Duplicate email returns `409`; Mongoose validation/cast errors do not expose database internals.
- Production-mode unexpected errors return generic `500` and do not expose stack traces, raw Mongo errors, JWTs, passwords, or connection credentials.
- Allowed CORS origins receive the configured headers; disallowed origins are rejected; Helmet headers are present.
- Test NoSQL injection strings in body and query fields; schemas must reject unexpected structures and query construction must use validated scalar values.
- Confirm `.env` is ignored and logs contain no submitted credentials or tokens.

## Database indexes and query behavior

- Confirm the unique email index prevents duplicate users.
- Confirm ticket list, assigned list, comment timeline, and user list use the intended indexes after indexes are deployed.
- Review MongoDB explain plans with representative data before adding or removing indexes; avoid treating index declarations alone as proof of performance.
- Confirm read-only listing operations remain bounded by pagination and do not load entire collections.

## Completion criteria

- All role and ownership boundaries above pass positive and negative cases.
- Concurrent assignment, status, deletion/comment, and last-admin scenarios preserve the stated invariants.
- Every endpoint returns the documented status and response shape.
- No test execution is authorized by this plan; execution requires a separate explicit instruction.
