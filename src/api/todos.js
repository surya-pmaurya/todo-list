import { request } from "./request";

export async function fetchTodos(date) {
  const query = date ? `?date=${encodeURIComponent(date)}` : "";
  const data = await request(`/api/todos${query}`);
  return data.todos;
}

export async function fetchTodoDates() {
  const data = await request("/api/todos/dates");
  return data.dates;
}

export async function createTodo({ todo, description = "", completed = false, todoDate }) {
  const data = await request("/api/todos", {
    method: "POST",
    body: JSON.stringify({ todo, description, completed, todoDate }),
  });
  return data.todo;
}

export async function updateTodoRequest(id, updates) {
  const data = await request(`/api/todos/${id}`, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });
  return data.todo;
}

export async function deleteTodoRequest(id) {
  return request(`/api/todos/${id}`, {
    method: "DELETE",
  });
}
