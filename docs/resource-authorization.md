# Ticket resource authorization

Ticket, assignment, status, and comment routes use these rules. Ownership and role checks are enforced in the backend services and route middleware; keep these requirements in place as the API grows.

## Permission matrix

| Operation             | Employee              | Agent       | Admin               |
| --------------------- | --------------------- | ----------- | ------------------- |
| Create ticket         | Own requester only    | Denied      | Denied              |
| List tickets          | Own tickets only      | All tickets | All tickets         |
| Read a ticket         | Own tickets only      | Any ticket  | Any ticket          |
| Add a comment         | Own tickets only      | Any ticket  | Any ticket          |
| Delete a ticket       | Own open tickets only | Denied      | Denied              |
| Assign ticket to self | Denied                | Allowed     | Allowed             |
| Change ticket status  | Denied                | Allowed     | Allowed             |
| Change user roles     | Denied                | Denied      | Admin-only user API |

## Enforcement rules

1. Run `authenticate` before any role check or ticket handler. `req.user.id` and `req.user.role` come from the authenticated database user; never accept either value from request data.
2. Validate ticket and user route IDs as MongoDB ObjectIds before querying. Validate body and query fields against explicit schemas, and reject unknown fields.
3. For employee list and detail queries, include ownership in the database filter itself. The ticket owner field is `requester`, set from `req.user.id` when a ticket is created. Do not fetch by ticket ID first and rely only on a later controller check.
4. Return 404 for a ticket that is absent or inaccessible to an employee so the response does not disclose whether another employee's ticket exists.
5. Before creating a comment, confirm in the database that the current user can access the parent ticket. Set the comment author from `req.user.id`; do not accept an author ID from the request.
6. Delete an employee ticket with one atomic conditional operation equivalent to `{ _id: ticketId, requester: req.user.id, status: "open" }`. Delete its comments in the same MongoDB transaction. Treat no matching ticket as 404. This makes ownership and open-status checks part of the deletion and prevents orphaned comments.
7. Agents and admins may list and read all tickets, but only agents and admins may assign or change status. Assignment must set the assignee to `req.user.id`; ignore any requested assignee identity. A ticket may be claimed when unassigned or already assigned to the caller. Status changes follow `open → in_progress → resolved`; do not reopen or skip a state.
8. Build MongoDB filters and update objects from validated fields explicitly. Never spread an untrusted request body into a query or update, and do not allow request data to overwrite requester, assignee, role, or other protected fields.
9. Put access checks on every route, including nested comment routes. Hiding buttons in the client is not authorization. Comment creation verifies the parent ticket in a transaction and sets its author from `req.user.id`.

## Intended route middleware pattern

Use the existing middleware with explicit role allowlists, for example:

```ts
router.post(
  "/",
  authenticate,
  authorizeRoles(UserRole.EMPLOYEE),
  validateBody(createTicketSchema),
  createTicket,
);
router.patch(
  "/:ticketId/assign",
  authenticate,
  authorizeRoles(UserRole.AGENT, UserRole.ADMIN),
  assignToSelf,
);
router.patch(
  "/:ticketId/status",
  authenticate,
  authorizeRoles(UserRole.AGENT, UserRole.ADMIN),
  updateStatus,
);
```

Role checks do not replace ownership filters: employee list, detail, comment, and delete operations still need the requester condition in their database access.
