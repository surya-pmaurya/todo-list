import { useCallback, useEffect, useState } from "react";
import {
  adminDeleteTodo,
  adminUpdateTodo,
  assignTaskToUser,
  createUserByAdmin,
  deleteUserByAdmin,
  fetchAdminDates,
  fetchAdminReports,
  fetchAdminUsers,
} from "../api/admin";
import { CONSTRUCTION_SITE_ROLES } from "../constants/roles";
import {
  formatDisplayDate,
  formatShortDate,
  getLocalTodayDate,
  shiftIsoDate,
} from "../utils/date";
import { formatIndianMobile, normalizeIndianMobile } from "../utils/phone";
import ConfirmWarningModal from "./ConfirmWarningModal";
import PasswordInput from "./PasswordInput";
import UserAvatar from "./UserAvatar";

function AdminPanel({ onUnauthorized, onOwnDataChanged }) {
  const today = getLocalTodayDate();
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [allDates, setAllDates] = useState([]);
  const [reportDate, setReportDate] = useState(today);
  const [filterUserId, setFilterUserId] = useState("all");
  const [filterRole, setFilterRole] = useState("all");
  const [filterTaskStatus, setFilterTaskStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Add User Form State
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserMobile, setNewUserMobile] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState("Site Engineer");
  const [creatingUser, setCreatingUser] = useState(false);

  // Pending warning confirmation targets
  const [userToDelete, setUserToDelete] = useState(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const [todoToDelete, setTodoToDelete] = useState(null);
  const [deletingTodo, setDeletingTodo] = useState(false);

  // Assign Task Form State
  const [targetUserId, setTargetUserId] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [assignDate, setAssignDate] = useState(today);
  const [assigning, setAssigning] = useState(false);

  const handleErr = useCallback(
    (err, fallback) => {
      if (err?.status === 401) {
        onUnauthorized();
        return;
      }
      setError(err?.message || fallback);
    },
    [onUnauthorized]
  );

  const loadReportsAndDates = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [usersData, reportsData, datesData] = await Promise.all([
        fetchAdminUsers(),
        fetchAdminReports({ date: reportDate, userId: filterUserId }),
        fetchAdminDates(),
      ]);
      setUsers(usersData);
      setReports(reportsData);
      setAllDates(datesData);
      setTargetUserId((prev) => {
        if (prev && usersData.some((u) => String(u.id) === String(prev))) {
          return prev;
        }
        return usersData[0] ? String(usersData[0].id) : "";
      });
    } catch (err) {
      handleErr(err, "Failed to load admin reports.");
    } finally {
      setLoading(false);
    }
  }, [reportDate, filterUserId, handleErr]);

  useEffect(() => {
    loadReportsAndDates();
  }, [loadReportsAndDates]);

  const handleCreateUserSubmit = async (ev) => {
    ev.preventDefault();
    if (creatingUser) return;

    setError("");
    setSuccessMsg("");
    const normalizedMobile = normalizeIndianMobile(newUserMobile);
    if (!normalizedMobile) {
      setError("Please enter a valid 10-digit Indian mobile number (starting with 6-9).");
      return;
    }

    setCreatingUser(true);
    try {
      const created = await createUserByAdmin({
        name: newUserName,
        email: newUserEmail,
        mobile: normalizedMobile,
        password: newUserPassword,
        siteRole: newUserRole,
      });
      setNewUserName("");
      setNewUserEmail("");
      setNewUserMobile("");
      setNewUserPassword("");
      setNewUserRole("Site Engineer");
      setShowAddUser(false);
      setSuccessMsg(`Created user account for ${created.name} (${created.siteRole}).`);
      await loadReportsAndDates();
    } catch (err) {
      handleErr(err, "Failed to create user account.");
    } finally {
      setCreatingUser(false);
    }
  };

  const handleDeleteUser = async (userObj) => {
    if (!userObj || deletingUser) return;
    setDeletingUser(true);
    setError("");
    setSuccessMsg("");
    try {
      await deleteUserByAdmin(userObj.id);
      setUserToDelete(null);
      if (String(filterUserId) === String(userObj.id)) {
        setFilterUserId("all");
      }
      setSuccessMsg(`Deleted user account ${userObj.name} (${userObj.email}).`);
      await loadReportsAndDates();
    } catch (err) {
      setUserToDelete(null);
      handleErr(err, "Failed to delete user account.");
    } finally {
      setDeletingUser(false);
    }
  };

  const handleAssignSubmit = async (ev) => {
    ev.preventDefault();
    const trimmed = taskTitle.trim();
    if (!targetUserId || !trimmed || assigning) return;

    setAssigning(true);
    setError("");
    setSuccessMsg("");
    try {
      await assignTaskToUser({
        userId: Number(targetUserId),
        todo: trimmed,
        description: taskDescription.trim(),
        todoDate: assignDate,
      });
      const assignedUser = users.find((u) => String(u.id) === String(targetUserId));
      setTaskTitle("");
      setTaskDescription("");
      setSuccessMsg(
        `Task assigned to ${assignedUser ? assignedUser.name : "user"} for ${formatShortDate(assignDate)}.`
      );
      if (assignDate !== reportDate) {
        setReportDate(assignDate);
      } else {
        await loadReportsAndDates();
      }
      onOwnDataChanged?.();
    } catch (err) {
      handleErr(err, "Failed to assign task.");
    } finally {
      setAssigning(false);
    }
  };

  const handleToggleTodo = async (todo) => {
    try {
      setError("");
      await adminUpdateTodo(todo.id, { completed: !todo.completed });
      await loadReportsAndDates();
      onOwnDataChanged?.();
    } catch (err) {
      handleErr(err, "Failed to update task.");
    }
  };

  const handleDeleteTodo = async (todoObj) => {
    if (!todoObj || deletingTodo) return;
    setDeletingTodo(true);
    try {
      setError("");
      await adminDeleteTodo(todoObj.id);
      setTodoToDelete(null);
      await loadReportsAndDates();
      onOwnDataChanged?.();
    } catch (err) {
      setTodoToDelete(null);
      handleErr(err, "Failed to delete task.");
    } finally {
      setDeletingTodo(false);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredReports = reports
    .filter((report) => {
      if (filterRole !== "all" && report.user.siteRole !== filterRole) {
        return false;
      }
      return true;
    })
    .map((report) => {
      const statusMatchedTodos = report.todos.filter((item) => {
        if (filterTaskStatus === "completed") return Boolean(item.completed);
        if (filterTaskStatus === "pending") return !item.completed;
        if (filterTaskStatus === "assigned") return Boolean(item.assignedByName);
        return true;
      });

      if (!normalizedQuery) {
        return {
          ...report,
          filteredTodos: statusMatchedTodos,
        };
      }

      const userMatches =
        report.user.name.toLowerCase().includes(normalizedQuery) ||
        report.user.siteRole.toLowerCase().includes(normalizedQuery);

      const taskMatchedTodos = statusMatchedTodos.filter(
        (item) =>
          item.todo.toLowerCase().includes(normalizedQuery) ||
          (item.description || "").toLowerCase().includes(normalizedQuery)
      );

      return {
        ...report,
        filteredTodos: userMatches ? statusMatchedTodos : taskMatchedTodos,
        _hasMatch: userMatches || taskMatchedTodos.length > 0,
      };
    })
    .filter((report) => {
      if (normalizedQuery && !report._hasMatch) return false;
      if (filterTaskStatus !== "all" && report.filteredTodos.length === 0) return false;
      return true;
    });

  const usersForFilterDropdown =
    filterRole === "all"
      ? users
      : users.filter((u) => u.siteRole === filterRole);

  const hasActiveFilters =
    Boolean(normalizedQuery) ||
    filterRole !== "all" ||
    filterUserId !== "all" ||
    filterTaskStatus !== "all";

  const totalTeamTasks = filteredReports.reduce((acc, r) => acc + r.filteredTodos.length, 0);
  const totalCompleted = filteredReports.reduce(
    (acc, r) => acc + r.filteredTodos.filter((t) => t.completed).length,
    0
  );
  const totalPending = totalTeamTasks - totalCompleted;

  return (
    <div className="space-y-5">
      {successMsg && (
        <div className="flex items-center justify-between rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-400/30 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-200">
          <span>{successMsg}</span>
          <button
            type="button"
            onClick={() => setSuccessMsg("")}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-center justify-between rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-400/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-200">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Manage Site Users Card (Add User Account) */}
      <div className="rounded-2xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/75 backdrop-blur-xl p-5 shadow-lg shadow-slate-300/50 dark:shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Site Users ({users.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Add new site user accounts or delete existing user accounts below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddUser((prev) => !prev)}
            className="rounded-xl bg-gradient-to-r from-indigo-500 to-emerald-500 hover:from-indigo-400 hover:to-emerald-400 px-3.5 py-2 text-xs font-semibold text-white shadow transition cursor-pointer"
          >
            {showAddUser ? "Close Add User" : "+ Add User Account"}
          </button>
        </div>

        {showAddUser && (
          <form
            onSubmit={handleCreateUserSubmit}
            className="mt-4 pt-4 border-t border-slate-200 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <input
              type="text"
              required
              minLength={2}
              placeholder="Full Name"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              disabled={creatingUser}
              className="rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.06] px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-indigo-500"
            />
            <select
              value={newUserRole}
              onChange={(e) => setNewUserRole(e.target.value)}
              disabled={creatingUser}
              className="rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-950/70 px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none dark:[color-scheme:dark] focus:border-indigo-500"
            >
              {CONSTRUCTION_SITE_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
            <input
              type="email"
              required
              placeholder="Email address"
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
              disabled={creatingUser}
              className="rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.06] px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-indigo-500"
            />
            <div className="flex items-center rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.06] overflow-hidden focus-within:border-indigo-500">
              <span className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/[0.05] border-r border-slate-200 dark:border-white/10">
                +91
              </span>
              <input
                type="tel"
                inputMode="numeric"
                required
                maxLength={14}
                placeholder="Indian mobile (10 digits)"
                value={newUserMobile}
                onChange={(e) => setNewUserMobile(e.target.value)}
                disabled={creatingUser}
                className="w-full bg-transparent px-3 py-2 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none"
              />
            </div>
            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <PasswordInput
                id="admin-create-user-password"
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
                disabled={creatingUser}
                placeholder="Password (min 6 chars)"
                className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.06] px-3.5 py-2 pr-11 text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-indigo-500"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={creatingUser}
                  className="w-full sm:w-auto rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-white transition disabled:opacity-50 cursor-pointer"
                >
                  {creatingUser ? "Creating..." : "Create User Account"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Assign Task Card */}
      <div className="rounded-2xl border border-amber-300 dark:border-amber-400/20 bg-white dark:bg-slate-900/75 backdrop-blur-xl p-5 shadow-lg shadow-slate-300/50 dark:shadow-xl">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Assign Task to Site User
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Assigned tasks appear immediately in that user&apos;s daily todo list.
            </p>
          </div>
          <span className="rounded-full bg-amber-100 border border-amber-300 text-amber-800 dark:bg-amber-500/15 dark:border-amber-400/30 px-2.5 py-0.5 text-[11px] font-medium dark:text-amber-200">
            Admin Action
          </span>
        </div>

        {users.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No site users registered yet. Add a user above to assign tasks.
          </p>
        ) : (
          <form onSubmit={handleAssignSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Select User
                </label>
                <select
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-950/70 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none dark:[color-scheme:dark] focus:border-amber-500"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} · {u.siteRole}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Task Date
                </label>
                <input
                  type="date"
                  value={assignDate}
                  onChange={(e) => {
                    if (e.target.value) setAssignDate(e.target.value);
                  }}
                  required
                  className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-950/70 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none dark:[color-scheme:dark] focus:border-amber-500"
                />
              </div>
            </div>

            <input
              type="text"
              placeholder="Task title to assign (e.g., Inspect foundation reinforcement)"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              disabled={assigning}
              required
              className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.06] px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-amber-500"
            />

            <div className="flex flex-col sm:flex-row gap-2.5">
              <textarea
                rows={2}
                placeholder="Task description / site instructions (optional)"
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                disabled={assigning}
                className="flex-1 resize-none rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] px-4 py-2 text-xs text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                disabled={assigning || !taskTitle.trim() || !targetUserId}
                className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-md transition shrink-0 disabled:opacity-40 cursor-pointer"
              >
                {assigning ? "Assigning..." : "Assign Task"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Team Daily Reports */}
      <div className="rounded-2xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/75 backdrop-blur-xl p-5 shadow-lg shadow-slate-300/50 dark:shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Site Users Daily Reports
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {formatDisplayDate(reportDate, today)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300">
              Users: <strong className="text-slate-900 dark:text-white">{filteredReports.length}</strong>
            </span>
            <span className="rounded-lg bg-emerald-100 dark:bg-emerald-500/10 border border-emerald-300 dark:border-emerald-400/25 px-2.5 py-1 text-xs text-emerald-700 dark:text-emerald-300">
              Done: <strong>{totalCompleted}</strong>
            </span>
            <span className="rounded-lg bg-indigo-100 dark:bg-indigo-500/10 border border-indigo-300 dark:border-indigo-400/25 px-2.5 py-1 text-xs text-indigo-700 dark:text-indigo-300">
              Pending: <strong>{totalPending}</strong>
            </span>
          </div>
        </div>

        {/* Report Date, Search & Filters (Post-wise, User-wise, Task-wise) */}
        <div className="mb-4 space-y-3 rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100 dark:bg-slate-950/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReportDate((d) => shiftIsoDate(d, -1))}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-transparent hover:bg-slate-100 dark:hover:bg-white/20 text-sm transition cursor-pointer"
                title="Previous day"
              >
                ←
              </button>
              <input
                type="date"
                value={reportDate}
                onChange={(e) => {
                  if (e.target.value) setReportDate(e.target.value);
                }}
                className="rounded-lg bg-white dark:bg-white/10 border border-slate-300 dark:border-white/15 px-3 py-1.5 text-sm text-slate-900 dark:text-white outline-none dark:[color-scheme:dark]"
              />
              <button
                type="button"
                onClick={() => setReportDate((d) => shiftIsoDate(d, 1))}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-transparent hover:bg-slate-100 dark:hover:bg-white/20 text-sm transition cursor-pointer"
                title="Next day"
              >
                →
              </button>
              {reportDate !== today && (
                <button
                  type="button"
                  onClick={() => setReportDate(today)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-xs font-semibold text-white transition cursor-pointer"
                >
                  Today
                </button>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setFilterRole("all");
                  setFilterUserId("all");
                  setFilterTaskStatus("all");
                }}
                className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>

          {/* Search + Post / User / Task Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="relative">
              <svg
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="search"
                placeholder="Search user, post, or task..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/15 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:border-indigo-500"
              />
            </div>

            <select
              aria-label="Filter by post"
              value={filterRole}
              onChange={(e) => {
                const nextRole = e.target.value;
                setFilterRole(nextRole);
                if (
                  nextRole !== "all" &&
                  filterUserId !== "all" &&
                  !users.some(
                    (u) =>
                      String(u.id) === String(filterUserId) &&
                      u.siteRole === nextRole
                  )
                ) {
                  setFilterUserId("all");
                }
              }}
              className="rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/15 px-3 py-1.5 text-xs text-slate-900 dark:text-white outline-none dark:[color-scheme:dark]"
            >
              <option value="all">All Posts</option>
              {CONSTRUCTION_SITE_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by user"
              value={filterUserId}
              onChange={(e) => setFilterUserId(e.target.value)}
              className="rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/15 px-3 py-1.5 text-xs text-slate-900 dark:text-white outline-none dark:[color-scheme:dark]"
            >
              <option value="all">
                All Users ({usersForFilterDropdown.length})
              </option>
              {usersForFilterDropdown.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.siteRole})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by task status"
              value={filterTaskStatus}
              onChange={(e) => setFilterTaskStatus(e.target.value)}
              className="rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-white/15 px-3 py-1.5 text-xs text-slate-900 dark:text-white outline-none dark:[color-scheme:dark]"
            >
              <option value="all">All Tasks</option>
              <option value="completed">Completed Tasks</option>
              <option value="pending">Pending Tasks</option>
              <option value="assigned">Assigned by Admin</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="text-center text-slate-500 dark:text-slate-400 py-8 text-sm">
            Loading site users daily reports...
          </p>
        ) : filteredReports.length === 0 ? (
          <p className="text-center text-slate-500 dark:text-slate-400 py-8 text-sm">
            {reports.length === 0
              ? "No site user accounts yet."
              : "No matching reports found for the selected filters."}
          </p>
        ) : (
          <div className="space-y-4">
            {filteredReports.map((report) => {
              const visibleTodos = report.filteredTodos;
              const visibleCompleted = visibleTodos.filter((t) => t.completed).length;
              const pct =
                visibleTodos.length > 0
                  ? Math.round((visibleCompleted / visibleTodos.length) * 100)
                  : 0;
              return (
                <div
                  key={report.user.id}
                  className="rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/90 dark:bg-white/[0.03] p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-300 dark:border-white/10">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar user={report.user} sizeClass="h-10 w-10 text-xs" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-slate-900 dark:text-white">
                            {report.user.name}
                          </span>
                          <span className="rounded-full bg-cyan-100 border border-cyan-300 text-cyan-800 dark:bg-cyan-500/15 dark:border-cyan-400/30 px-2 py-0.5 text-[11px] font-medium dark:text-cyan-200">
                            {report.user.siteRole}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {report.user.email} · {formatIndianMobile(report.user.mobile)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                          {visibleCompleted}/{visibleTodos.length} done ({pct}%)
                        </span>
                        <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-950/70">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setUserToDelete(report.user)}
                        className="rounded-lg border border-rose-300 dark:border-rose-400/30 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 px-2.5 py-1 text-[11px] font-medium text-rose-700 dark:text-rose-200 transition cursor-pointer"
                      >
                        Delete User
                      </button>
                    </div>
                  </div>

                  {visibleTodos.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">
                      No tasks recorded for {formatShortDate(reportDate)}.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {visibleTodos.map((item) => (
                        <div
                          key={item.id}
                          className={`flex items-start justify-between gap-3 rounded-lg border border-l-4 px-3 py-2.5 text-xs shadow-xs ${
                            item.completed
                              ? "border-emerald-300 border-l-emerald-500 bg-emerald-50 dark:border-emerald-400/20 dark:border-l-emerald-400 dark:bg-emerald-500/[0.07]"
                              : "border-indigo-200 border-l-indigo-500 bg-white dark:border-white/10 dark:border-l-indigo-400 dark:bg-white/[0.04]"
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => handleToggleTodo(item)}
                              title="Toggle completion"
                              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border cursor-pointer ${
                                item.completed
                                  ? "border-emerald-500 bg-emerald-500 text-white dark:text-slate-950"
                                  : "border-slate-400 bg-white dark:border-slate-500 dark:bg-slate-900"
                              }`}
                            >
                              {item.completed && "✓"}
                            </button>
                            <div className="min-w-0 flex-1">
                              <p
                                className={`font-medium break-words ${
                                  item.completed
                                    ? "line-through text-slate-400"
                                    : "text-slate-900 dark:text-slate-100"
                                }`}
                              >
                                {item.todo}
                              </p>
                              {item.description && (
                                <p
                                  className={`mt-0.5 whitespace-pre-line break-words ${
                                    item.completed
                                      ? "text-slate-400 dark:text-slate-500"
                                      : "text-slate-600 dark:text-slate-300"
                                  }`}
                                >
                                  {item.description}
                                </p>
                              )}
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                                <span
                                  className={`rounded-full px-2 py-0.5 ${
                                    item.completed
                                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                      : "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                                  }`}
                                >
                                  {item.completed ? "Completed" : "Pending"}
                                </span>
                                {item.assignedByName && (
                                  <span className="rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200 px-2 py-0.5">
                                    Assigned by {item.assignedByName}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setTodoToDelete(item)}
                            title="Delete task"
                            className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 px-1.5 py-0.5 rounded cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Team Active Dates */}
        {allDates.length > 0 && (
          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-white/10">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              Site Users Saved Report Dates
            </h3>
            <div className="flex flex-wrap gap-2">
              {allDates.map((entry) => {
                const isActive = entry.date === reportDate;
                return (
                  <button
                    key={entry.date}
                    type="button"
                    onClick={() => setReportDate(entry.date)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs border transition cursor-pointer ${
                      isActive
                        ? "bg-amber-100 border-amber-400 text-amber-900 dark:bg-amber-500/20 dark:border-amber-400/50 dark:text-amber-100 font-semibold"
                        : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.04] dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/[0.09]"
                    }`}
                  >
                    <span>
                      {entry.date === today ? "Today" : formatShortDate(entry.date)}
                    </span>
                    <span className="rounded bg-black/10 dark:bg-black/30 px-1.5 py-0.5 text-[10px]">
                      {entry.completed}/{entry.total}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <ConfirmWarningModal
        open={Boolean(userToDelete)}
        title="Delete User Account?"
        message={
          userToDelete
            ? `This will permanently delete ${userToDelete.name} (${userToDelete.email}) and all of their saved daily tasks.`
            : ""
        }
        confirmLabel="Yes, Delete User"
        busy={deletingUser}
        onCancel={() => setUserToDelete(null)}
        onConfirm={() => handleDeleteUser(userToDelete)}
      />

      <ConfirmWarningModal
        open={Boolean(todoToDelete)}
        title="Delete This Task?"
        message={
          todoToDelete
            ? `You are about to permanently delete "${todoToDelete.todo}".`
            : ""
        }
        confirmLabel="Yes, Delete Task"
        busy={deletingTodo}
        onCancel={() => setTodoToDelete(null)}
        onConfirm={() => handleDeleteTodo(todoToDelete)}
      />
    </div>
  );
}

export default AdminPanel;
