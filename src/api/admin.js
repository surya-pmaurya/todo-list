import { request } from "./request";

export async function fetchAdminUsers() {
  const data = await request("/api/admin/users");
  return data.users;
}

export async function createUserByAdmin({ name, email, password, mobile, siteRole }) {
  const data = await request("/api/admin/users", {
    method: "POST",
    body: JSON.stringify({ name, email, password, mobile, siteRole }),
  });
  return data.user;
}

export async function deleteUserByAdmin(userId) {
  return request(`/api/admin/users/${userId}`, {
    method: "DELETE",
  });
}

export async function fetchAdminDates() {
  const data = await request("/api/admin/dates");
  return data.dates;
}

export async function fetchAdminReports({ date, userId } = {}) {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (userId && userId !== "all") params.set("userId", String(userId));
  const qs = params.toString();
  const data = await request(`/api/admin/reports${qs ? `?${qs}` : ""}`);
  return data.reports;
}

export async function assignTaskToUser({ userId, todo, description = "", todoDate }) {
  const data = await request("/api/admin/tasks", {
    method: "POST",
    body: JSON.stringify({ userId, todo, description, todoDate }),
  });
  return data.todo;
}

export async function adminUpdateTodo(id, updates) {
  const data = await request(`/api/admin/todos/${id}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
  return data.todo;
}

export async function adminDeleteTodo(id) {
  return request(`/api/admin/todos/${id}`, {
    method: "DELETE",
  });
}
