import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { createApp } from "./app.js";
import { createTodoDatabase } from "./db.js";

function extractCookie(res) {
  const setCookie = res.headers.get("set-cookie");
  if (!setCookie) return "";
  return setCookie.split(";")[0];
}

describe("Todo API with Roles, Default Admins, Task Assignment, and Daily History", () => {
  let db;
  let server;
  let baseUrl;

  before(async () => {
    db = createTodoDatabase(":memory:");
    const app = createApp(db, { distDir: "__nonexistent__" });
    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  it("seeds default Accountant admin accounts and blocks unauthenticated requests", async () => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { status: "ok", database: "sqlite" });

    const unauthRes = await fetch(`${baseUrl}/api/todos`);
    assert.equal(unauthRes.status, 401);

    const loginShyam = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "shyamrareinfra@gmail.com",
        password: "Admin@123",
      }),
    });
    assert.equal(loginShyam.status, 200);
    const shyamBody = await loginShyam.json();
    assert.equal(shyamBody.user.name, "Shyam Maurya");
    assert.equal(shyamBody.user.accountType, "admin");
    assert.equal(shyamBody.user.siteRole, "Accountant");

    const loginSurya = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "suryarareinfra@gmail.com",
        password: "Admin@123",
      }),
    });
    assert.equal(loginSurya.status, 200);
    const suryaBody = await loginSurya.json();
    assert.equal(suryaBody.user.accountType, "admin");
    assert.equal(suryaBody.user.siteRole, "Accountant");
  });

  it("enforces user isolation, construction role registration, and admin task assignment/reports", async () => {
    // Register User A as Supervisor (trying to spoof accountType: 'admin' is ignored)
    const regARes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Ramesh",
        email: "ramesh@example.com",
        mobile: "+91 98765-43210",
        password: "password123",
        siteRole: "Supervisor",
        accountType: "admin",
      }),
    });
    assert.equal(regARes.status, 201);
    const regABody = await regARes.json();
    assert.equal(regABody.user.accountType, "user");
    assert.equal(regABody.user.siteRole, "Supervisor");
    assert.equal(regABody.user.mobile, "9876543210");
    const cookieA = extractCookie(regARes);

    // User A can update name, mobile number, and photo via PATCH /api/auth/me
    const profilePatch = await fetch(`${baseUrl}/api/auth/me`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        name: "Ramesh Kumar",
        mobile: "09123456789",
        photoUrl: "data:image/png;base64,iVBORw0KGgo=",
      }),
    });
    assert.equal(profilePatch.status, 200);
    const profileBody = await profilePatch.json();
    assert.equal(profileBody.user.name, "Ramesh Kumar");
    assert.equal(profileBody.user.mobile, "9123456789");
    assert.equal(profileBody.user.photoUrl, "data:image/png;base64,iVBORw0KGgo=");

    // Regular user cannot access admin endpoints
    const forbiddenRes = await fetch(`${baseUrl}/api/admin/reports`, {
      headers: { Cookie: cookieA },
    });
    assert.equal(forbiddenRes.status, 403);

    // Register User B as Operator
    const regBRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Vikram",
        email: "vikram@example.com",
        mobile: "8765432109",
        password: "password123",
        siteRole: "Operator",
      }),
    });
    assert.equal(regBRes.status, 201);
    const cookieB = extractCookie(regBRes);

    // Ramesh adds daily tasks
    const createA1 = await fetch(`${baseUrl}/api/todos`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        todo: "Pour slab concrete",
        description: "Block B second floor",
        todoDate: "2026-12-03",
      }),
    });
    assert.equal(createA1.status, 201);
    const { todo: todoA1 } = await createA1.json();
    assert.equal(todoA1.description, "Block B second floor");

    // Vikram cannot see or edit Ramesh's tasks
    const vikramList = await fetch(`${baseUrl}/api/todos`, {
      headers: { Cookie: cookieB },
    });
    assert.deepEqual(await vikramList.json(), { todos: [] });

    const vikramPatch = await fetch(`${baseUrl}/api/todos/${todoA1.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({ completed: true }),
    });
    assert.equal(vikramPatch.status, 404);

    // Admin Shyam logs in, views reports, and assigns a task to Ramesh
    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "shyamrareinfra@gmail.com",
        password: "Admin@123",
      }),
    });
    const adminCookie = extractCookie(adminLogin);

    const assignRes = await fetch(`${baseUrl}/api/admin/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        userId: regABody.user.id,
        todo: "Check steel delivery",
        description: "Verify 12mm TMT invoice",
        todoDate: "2026-12-04",
      }),
    });
    assert.equal(assignRes.status, 201);
    const { todo: assignedTodo } = await assignRes.json();
    assert.equal(assignedTodo.assignedByName, "Shyam Maurya");

    // Ramesh sees the admin-assigned task for 2026-12-04
    const rameshDec4 = await fetch(`${baseUrl}/api/todos?date=2026-12-04`, {
      headers: { Cookie: cookieA },
    });
    const rameshDec4Body = await rameshDec4.json();
    assert.equal(rameshDec4Body.todos.length, 1);
    assert.equal(rameshDec4Body.todos[0].todo, "Check steel delivery");
    assert.equal(rameshDec4Body.todos[0].assignedByName, "Shyam Maurya");

    // Admin daily report for 2026-12-03 shows Ramesh's task
    const reportsRes = await fetch(
      `${baseUrl}/api/admin/reports?date=2026-12-03&userId=${regABody.user.id}`,
      { headers: { Cookie: adminCookie } }
    );
    assert.equal(reportsRes.status, 200);
    const reportsBody = await reportsRes.json();
    assert.equal(reportsBody.reports.length, 1);
    assert.equal(reportsBody.reports[0].user.siteRole, "Supervisor");
    assert.equal(reportsBody.reports[0].total, 1);
    assert.equal(reportsBody.reports[0].todos[0].todo, "Pour slab concrete");

    // Admin cannot see other admin accounts in users or reports
    const adminUsersRes = await fetch(`${baseUrl}/api/admin/users`, {
      headers: { Cookie: adminCookie },
    });
    const adminUsersBody = await adminUsersRes.json();
    assert.equal(
      adminUsersBody.users.some((u) => u.accountType === "admin"),
      false
    );

    const allReportsRes = await fetch(`${baseUrl}/api/admin/reports`, {
      headers: { Cookie: adminCookie },
    });
    const allReportsBody = await allReportsRes.json();
    assert.equal(
      allReportsBody.reports.some((r) => r.user.accountType === "admin"),
      false
    );

    // Admin can create a site user and delete a regular user, but CANNOT delete another admin
    const adminCreateUser = await fetch(`${baseUrl}/api/admin/users`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({
        name: "Suresh",
        email: "suresh@example.com",
        mobile: "7890123456",
        password: "password123",
        siteRole: "Engineer",
      }),
    });
    assert.equal(adminCreateUser.status, 201);
    const { user: suresh } = await adminCreateUser.json();
    assert.equal(suresh.accountType, "user");
    assert.equal(suresh.mobile, "7890123456");

    // Admin deleting another admin (Surya = id 2) is forbidden
    const loginSurya = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "suryarareinfra@gmail.com",
        password: "Admin@123",
      }),
    });
    const { user: suryaUser } = await loginSurya.json();

    const deleteOtherAdminRes = await fetch(
      `${baseUrl}/api/admin/users/${suryaUser.id}`,
      {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      }
    );
    assert.equal(deleteOtherAdminRes.status, 403);

    // Admin can delete Suresh (regular user)
    const deleteUserRes = await fetch(`${baseUrl}/api/admin/users/${suresh.id}`, {
      method: "DELETE",
      headers: { Cookie: adminCookie },
    });
    assert.equal(deleteUserRes.status, 200);

    // Regular user can delete their own account
    const selfDeleteRes = await fetch(`${baseUrl}/api/auth/me`, {
      method: "DELETE",
      headers: { Cookie: cookieB },
    });
    assert.equal(selfDeleteRes.status, 200);

    const afterSelfDeleteMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookieB },
    });
    assert.equal(afterSelfDeleteMe.status, 401);
  });

  it("validates Indian mobile numbers, site roles, dates, and todo payloads", async () => {
    const missingMobileReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "No Mobile",
        email: "nomobile@example.com",
        password: "password123",
        siteRole: "Operator",
      }),
    });
    assert.equal(missingMobileReg.status, 400);

    const invalidMobileReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Bad Mobile",
        email: "badmobile@example.com",
        mobile: "1234567890",
        password: "password123",
        siteRole: "Operator",
      }),
    });
    assert.equal(invalidMobileReg.status, 400);

    const badRoleReg = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Invalid Role User",
        email: "badrole@example.com",
        mobile: "9876501234",
        password: "password123",
        siteRole: "Accountant",
      }),
    });
    assert.equal(badRoleReg.status, 400);

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Charlie",
        email: "charlie@example.com",
        mobile: "9876501234",
        password: "password123",
        siteRole: "Electrician",
      }),
    });
    assert.equal(regRes.status, 201);
    const charlieBody = await regRes.json();
    assert.equal(charlieBody.user.siteRole, "Electrician");
    const cookie = extractCookie(regRes);

    const rolesRes = await fetch(`${baseUrl}/api/roles`);
    assert.equal(rolesRes.status, 200);
    const rolesBody = await rolesRes.json();
    assert.ok(rolesBody.roles.includes("Electrician"));

    const badProfileMobile = await fetch(`${baseUrl}/api/auth/me`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ mobile: "5551234567" }),
    });
    assert.equal(badProfileMobile.status, 400);

    const badDateCreate = await fetch(`${baseUrl}/api/todos`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ todo: "Test", todoDate: "invalid-date" }),
    });
    assert.equal(badDateCreate.status, 400);
  });
});
