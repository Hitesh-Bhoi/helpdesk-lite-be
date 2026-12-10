import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import type { Express } from "express";
import { MongoMemoryReplSet } from "mongodb-memory-server";

// Test suite for the API, covering authentication, ticket management, user management, and related functionalities.
let replSet: MongoMemoryReplSet;
let app: Express;
let mongoose: typeof import("mongoose").default;
let User: typeof import("../src/models/user.model.js").User;
let Ticket: typeof import("../src/models/ticket.model.js").Ticket;
let Comment: typeof import("../src/models/comment.model.js").Comment;
let UserRole: typeof import("../src/types/types.js").UserRole;
let createAccessToken: typeof import("../src/utils/jwt.js").createAccessToken;
let server: ReturnType<Express["listen"]>;

before(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.MONGODB_URI = replSet.getUri();
  process.env.JWT_SECRET =
    "test-only-secret-with-at-least-32-random-characters";
  process.env.JWT_EXPIRES_IN = "1h";
  process.env.BCRYPT_SALT_ROUNDS = "10";
  process.env.NODE_ENV = "test";

  // Dynamically import modules to ensure they are loaded after the environment variables are set.
  const [
    { createServer },
    { connectDatabase },
    mongooseModule,
    userModule,
    ticketModule,
    commentModule,
    roleModule,
    jwtModule,
  ] = await Promise.all([
    import("../src/config/server.js"),
    import("../src/config/db.js"),
    import("mongoose"),
    import("../src/models/user.model.js"),
    import("../src/models/ticket.model.js"),
    import("../src/models/comment.model.js"),
    import("../src/types/types.js"),
    import("../src/utils/jwt.js"),
  ]);
  mongoose = mongooseModule.default;
  User = userModule.User;
  Ticket = ticketModule.Ticket;
  Comment = commentModule.Comment;
  UserRole = roleModule.UserRole;
  createAccessToken = jwtModule.createAccessToken;
  app = createServer();
  await connectDatabase();
  server = app.listen(0);
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  await mongoose.disconnect();
  await replSet.stop();
});

// Clear the database collections for users, tickets, and comments to ensure a clean state before each test.
const clearDatabase = async () => {
  await Promise.all([
    User.deleteMany({}),
    Ticket.deleteMany({}),
    Comment.deleteMany({}),
  ]);
};

// Helper functions for signing up users, logging in, and generating access tokens for tests.
const signup = (email: string) =>
  request(app).post("/api/auth/signup").send({
    name: "Test Employee",
    email,
    password: "SecurePass123",
  });

// Helper function to log in a user and retrieve the access token for authenticated requests.
const login = async (email: string) => {
  const response = await request(app)
    .post("/api/auth/login")
    .send({ email, password: "SecurePass123" });
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return response.body.data.accessToken as string;
};

// Helper function to retrieve a valid access token for a user by email, used for authenticated requests in tests.
const tokenFor = async (email: string) => {
  const user = await User.findOne({ email }).select("_id");
  assert.ok(user);
  return createAccessToken(user.id);
};

// Test case covering authentication, ticket ownership, assignment, status transitions, and comment management.
test("authentication, ticket ownership, assignment, status, and comments", async (t) => {
  await clearDatabase();

  await t.test(
    "signup rejects role escalation and returns a safe employee profile",
    async () => {
      const rejected = await request(app).post("/api/auth/signup").send({
        name: "Test Employee",
        email: "bad@example.com",
        password: "SecurePass123",
        role: "admin",
      });
      assert.equal(rejected.status, 400);

      const created = await signup("employee@example.com");
      assert.equal(created.status, 201);
      assert.equal(created.body.data.user.role, "employee");
      assert.equal("password" in created.body.data.user, false);
      const duplicate = await signup("EMPLOYEE@example.com");
      assert.equal(duplicate.status, 409);
    },
  );

  await t.test(
    "employees are isolated and agents claim/manage their tickets",
    async () => {
      const employeeToken = await login("employee@example.com");
      const secondSignup = await signup("other@example.com");
      assert.equal(secondSignup.status, 201);
      const otherToken = await tokenFor("other@example.com");

      const created = await request(app)
        .post("/api/tickets")
        .set("Authorization", `Bearer ${employeeToken}`)
        .send({
          title: "Office network",
          description: "Connection is unavailable",
          priority: "high",
        });
      assert.equal(created.status, 201);
      const ticketId = created.body.data.ticket._id as string;

      const hidden = await request(app)
        .get(`/api/tickets/${ticketId}`)
        .set("Authorization", `Bearer ${otherToken}`);
      assert.equal(hidden.status, 404);

      const agent = await User.create({
        name: "Support Agent",
        email: "agent@example.com",
        password: "SecurePass123",
        role: UserRole.AGENT,
      });
      const agentToken = await tokenFor(agent.email);
      const assigned = await request(app)
        .patch(`/api/tickets/${ticketId}/assign`)
        .set("Authorization", `Bearer ${agentToken}`);
      assert.equal(assigned.status, 200);
      assert.equal(String(assigned.body.data.ticket.assignee), agent.id);

      const status = await request(app)
        .patch(`/api/tickets/${ticketId}/status`)
        .set("Authorization", `Bearer ${agentToken}`)
        .send({ status: "in_progress" });
      assert.equal(status.status, 200);

      const comment = await request(app)
        .post(`/api/tickets/${ticketId}/comments`)
        .set("Authorization", `Bearer ${agentToken}`)
        .send({ content: "Investigating" });
      assert.equal(comment.status, 201);
      assert.equal(comment.body.data.comment.author.name, "Support Agent");
      assert.equal("password" in comment.body.data.comment.author, false);
      const commentPage = await request(app)
        .get(`/api/tickets/${ticketId}/comments?page=1&limit=1`)
        .set("Authorization", `Bearer ${employeeToken}`);
      assert.equal(commentPage.status, 200);
      assert.equal(commentPage.body.pagination.totalRecords, 1);
      assert.equal(commentPage.body.data.length, 1);

      const otherClaim = await User.create({
        name: "Second Agent",
        email: "agent2@example.com",
        password: "SecurePass123",
        role: UserRole.AGENT,
      });
      const otherAgentToken = await tokenFor(otherClaim.email);
      const conflict = await request(app)
        .patch(`/api/tickets/${ticketId}/assign`)
        .set("Authorization", `Bearer ${otherAgentToken}`);
      assert.equal(conflict.status, 409);

      const employeeStatus = await request(app)
        .patch(`/api/tickets/${ticketId}/status`)
        .set("Authorization", `Bearer ${employeeToken}`)
        .send({ status: "resolved" });
      assert.equal(employeeStatus.status, 403);

      const invalidTransition = await request(app)
        .patch(`/api/tickets/${ticketId}/status`)
        .set("Authorization", `Bearer ${agentToken}`)
        .send({ status: "open" });
      assert.equal(invalidTransition.status, 409);

      const resolved = await request(app)
        .patch(`/api/tickets/${ticketId}/status`)
        .set("Authorization", `Bearer ${agentToken}`)
        .send({ status: "resolved" });
      assert.equal(resolved.status, 200);
      const cannotDelete = await request(app)
        .delete(`/api/tickets/${ticketId}`)
        .set("Authorization", `Bearer ${employeeToken}`);
      assert.equal(cannotDelete.status, 404);

      const inaccessibleComments = await request(app)
        .get(`/api/tickets/${ticketId}/comments`)
        .set("Authorization", `Bearer ${otherToken}`);
      assert.equal(inaccessibleComments.status, 404);

      const openTicket = await request(app)
        .post("/api/tickets")
        .set("Authorization", `Bearer ${employeeToken}`)
        .send({ title: "Printer jam", description: "Printer is jammed" });
      const openTicketId = openTicket.body.data.ticket._id as string;
      await request(app)
        .post(`/api/tickets/${openTicketId}/comments`)
        .set("Authorization", `Bearer ${employeeToken}`)
        .send({ content: "Paper tray checked" })
        .expect(201);
      await request(app)
        .delete(`/api/tickets/${openTicketId}`)
        .set("Authorization", `Bearer ${employeeToken}`)
        .expect(200);
      assert.equal(await Comment.countDocuments({ ticket: openTicketId }), 0);
    },
  );

  await t.test(
    "ticket pagination, filters, validation, and authentication failures",
    async () => {
      const employeeToken = await tokenFor("employee@example.com");
      await request(app)
        .get(
          "/api/tickets?page=1&limit=1&priority=high&sortBy=updatedAt&sortOrder=asc",
        )
        .set("Authorization", `Bearer ${employeeToken}`)
        .expect(200)
        .expect((response) => {
          assert.equal(response.body.pagination.page, 1);
          assert.equal(response.body.pagination.limit, 1);
          assert.equal(response.body.data.length, 1);
        });
      await request(app)
        .get("/api/tickets?page=0")
        .set("Authorization", `Bearer ${employeeToken}`)
        .expect(400);
      await request(app)
        .get("/api/tickets?unknown=value")
        .set("Authorization", `Bearer ${employeeToken}`)
        .expect(400);
      await request(app).get("/api/auth/me").expect(401);
      await request(app)
        .get("/api/auth/me")
        .set("Authorization", "Bearer invalid-token")
        .expect(401);
      await request(app)
        .post("/api/auth/login")
        .send({ email: "employee@example.com", password: "wrong" })
        .expect(401);
    },
  );
});

// Test case covering user management, role changes, and ensuring that the last administrator cannot be demoted.
test("admin user management protects roles and the last administrator", async () => {
  await clearDatabase();
  const admin = await User.create({
    name: "Test Admin",
    email: "admin@example.com",
    password: "SecurePass123",
    role: UserRole.ADMIN,
  });
  const adminToken = await tokenFor(admin.email);
  const employee = await User.create({
    name: "Regular User",
    email: "regular@example.com",
    password: "SecurePass123",
    role: UserRole.EMPLOYEE,
  });
  const employeeToken = await tokenFor(employee.email);

  const deniedList = await request(app)
    .get("/api/users")
    .set("Authorization", `Bearer ${employeeToken}`);
  assert.equal(deniedList.status, 403);
  const userPage = await request(app)
    .get("/api/users?page=1&limit=1")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(userPage.status, 200);
  assert.equal(userPage.body.pagination.limit, 1);
  assert.equal(userPage.body.data.length, 1);
  const demoteLastAdmin = await request(app)
    .patch(`/api/users/${admin.id}/role`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ role: "employee" });
  assert.equal(demoteLastAdmin.status, 409);

  const changed = await request(app)
    .patch(`/api/users/${employee.id}/role`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ role: "agent" });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.data.user.role, "agent");
  assert.equal("password" in changed.body.data.user, false);
  const updatedRoleRequest = await request(app)
    .get("/api/users")
    .set("Authorization", `Bearer ${employeeToken}`);
  assert.equal(updatedRoleRequest.status, 403);

  const secondAdmin = await User.create({
    name: "Second Admin",
    email: "admin2@example.com",
    password: "SecurePass123",
    role: UserRole.ADMIN,
  });
  const secondAdminToken = await tokenFor(secondAdmin.email);
  const concurrentDemotions = await Promise.all([
    request(app)
      .patch(`/api/users/${admin.id}/role`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "employee" }),
    request(app)
      .patch(`/api/users/${secondAdmin.id}/role`)
      .set("Authorization", `Bearer ${secondAdminToken}`)
      .send({ role: "employee" }),
  ]);
  assert.ok(concurrentDemotions.some((response) => response.status === 200));
  assert.ok(concurrentDemotions.some((response) => response.status === 409));
  assert.equal(await User.countDocuments({ role: UserRole.ADMIN }), 1);
});
