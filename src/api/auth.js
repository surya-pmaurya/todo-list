import { request } from "./request";

export async function fetchCurrentUser() {
  const data = await request("/api/auth/me");
  return data.user;
}

export async function registerUser({ name, email, password, mobile, siteRole }) {
  const data = await request("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password, mobile, siteRole }),
  });
  return data.user;
}

export async function updateMyProfile({ name, mobile, photoUrl }) {
  const data = await request("/api/auth/me", {
    method: "PATCH",
    body: JSON.stringify({ name, mobile, photoUrl }),
  });
  return data.user;
}

export async function loginUser({ email, password }) {
  const data = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return data.user;
}

export async function logoutUser() {
  return request("/api/auth/logout", {
    method: "POST",
  });
}

export async function deleteMyAccount() {
  return request("/api/auth/me", {
    method: "DELETE",
  });
}
