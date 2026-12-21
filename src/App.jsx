import { useCallback, useEffect, useState } from "react";
import { deleteMyAccount, fetchCurrentUser, logoutUser } from "./api/auth";
import {
  createTodo,
  deleteTodoRequest,
  fetchTodoDates,
  fetchTodos,
  updateTodoRequest,
} from "./api/todos";
import AdminPanel from "./components/AdminPanel";
import AuthForm from "./components/AuthForm";
import ConfirmWarningModal from "./components/ConfirmWarningModal";
import ProfileModal from "./components/ProfileModal";
import ThemeToggle from "./components/ThemeToggle";
import TodoForm from "./components/TodoForm";
import TodoItem from "./components/TodoItem";
import UserAvatar from "./components/UserAvatar";
import { TodoProvider } from "./contexts";
import { useTheme } from "./contexts/ThemeContext";
import {
  formatDisplayDate,
  formatShortDate,
  getLocalTodayDate,
  shiftIsoDate,
} from "./utils/date";

function App() {
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeView, setActiveView] = useState("my-tasks");
  const [selectedDate, setSelectedDate] = useState(() => getLocalTodayDate());
  const [todos, setTodos] = useState([]);
  const [savedDates, setSavedDates] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loadingTodos, setLoadingTodos] = useState(false);
  const [error, setError] = useState("");

  // Navigation & Modals
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [confirmDeleteSelf, setConfirmDeleteSelf] = useState(false);
  const [deletingSelf, setDeletingSelf] = useState(false);

  const today = getLocalTodayDate();

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const currentUser = await fetchCurrentUser();
        if (!cancelled) {
          setUser(currentUser);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setAuthChecking(false);
        }
      }
    }

    checkSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleUnauthorized = useCallback(() => {
    setUser(null);
    setTodos([]);
    setSavedDates([]);
    setActiveView("my-tasks");
    setMobileMenuOpen(false);
    setProfileOpen(false);
  }, []);

  const handleApiError = useCallback(
    (err, fallbackMessage) => {
      if (err?.status === 401) {
        handleUnauthorized();
        return;
      }
      setError(err?.message || fallbackMessage);
    },
    [handleUnauthorized]
  );

  const refreshMyTodosAndDates = useCallback(async () => {
    if (!user) return;
    try {
      const [dateTodos, datesSummary] = await Promise.all([
        fetchTodos(selectedDate),
        fetchTodoDates(),
      ]);
      setTodos(dateTodos);
      setSavedDates(datesSummary);
    } catch (err) {
      handleApiError(err, "Failed to refresh tasks.");
    }
  }, [user, selectedDate, handleApiError]);

  const refreshSavedDates = useCallback(async () => {
    try {
      const dates = await fetchTodoDates();
      setSavedDates(dates);
    } catch (err) {
      handleApiError(err, "Failed to load date history.");
    }
  }, [handleApiError]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    async function loadDataForDate() {
      setLoadingTodos(true);
      setError("");
      try {
        const [dateTodos, datesSummary] = await Promise.all([
          fetchTodos(selectedDate),
          fetchTodoDates(),
        ]);
        if (!cancelled) {
          setTodos(dateTodos);
          setSavedDates(datesSummary);
        }
      } catch (err) {
        if (!cancelled) {
          handleApiError(err, "Failed to load todos.");
        }
      } finally {
        if (!cancelled) {
          setLoadingTodos(false);
        }
      }
    }

    loadDataForDate();
    return () => {
      cancelled = true;
    };
  }, [user, selectedDate, handleApiError]);

  const handleAuthenticated = (loggedInUser) => {
    setError("");
    setFilter("all");
    setActiveView("my-tasks");
    setSelectedDate(getLocalTodayDate());
    setMobileMenuOpen(false);
    setUser(loggedInUser);
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // Ignore logout network errors and clear local session state
    } finally {
      handleUnauthorized();
      setError("");
    }
  };

  const handleDeleteOwnAccount = async () => {
    if (deletingSelf) return;
    setDeletingSelf(true);
    setError("");
    try {
      await deleteMyAccount();
      setConfirmDeleteSelf(false);
      handleUnauthorized();
    } catch (err) {
      setConfirmDeleteSelf(false);
      handleApiError(err, "Failed to delete account.");
    } finally {
      setDeletingSelf(false);
    }
  };

  const addTodo = async (todo) => {
    try {
      setError("");
      const created = await createTodo({
        ...todo,
        todoDate: selectedDate,
      });
      setTodos((prev) => [created, ...prev]);
      await refreshSavedDates();
    } catch (err) {
      handleApiError(err, "Failed to add todo.");
      throw err;
    }
  };

  const updateTodo = async (id, todo) => {
    try {
      setError("");
      const updated = await updateTodoRequest(id, {
        todo: todo.todo,
        description: todo.description ?? "",
        completed: Boolean(todo.completed),
      });
      setTodos((prev) =>
        prev.map((prevTodo) => (prevTodo.id === id ? updated : prevTodo))
      );
      await refreshSavedDates();
    } catch (err) {
      handleApiError(err, "Failed to update todo.");
    }
  };

  const deleteTodo = async (id) => {
    try {
      setError("");
      await deleteTodoRequest(id);
      setTodos((prev) => prev.filter((todo) => todo.id !== id));
      await refreshSavedDates();
    } catch (err) {
      handleApiError(err, "Failed to delete todo.");
    }
  };

  const markAsDone = async (id) => {
    const target = todos.find((todo) => todo.id === id);
    if (!target) return;

    try {
      setError("");
      const updated = await updateTodoRequest(id, {
        completed: !target.completed,
      });
      setTodos((prev) =>
        prev.map((prevTodo) => (prevTodo.id === id ? updated : prevTodo))
      );
      await refreshSavedDates();
    } catch (err) {
      handleApiError(err, "Failed to update todo status.");
    }
  };

  if (authChecking) {
    return (
      <div className="bg-slate-100 dark:bg-slate-950 min-h-screen flex items-center justify-center text-slate-600 dark:text-slate-300">
        Checking session...
      </div>
    );
  }

  if (!user) {
    return <AuthForm onAuthenticated={handleAuthenticated} />;
  }

  const isAdmin = user.accountType === "admin";
  const completedCount = todos.filter((t) => t.completed).length;
  const pendingCount = todos.length - completedCount;
  const completionPct =
    todos.length > 0 ? Math.round((completedCount / todos.length) * 100) : 0;

  const filteredTodos = todos.filter((t) => {
    if (filter === "pending") return !t.completed;
    if (filter === "completed") return Boolean(t.completed);
    return true;
  });

  return (
    <TodoProvider value={{ todos, addTodo, updateTodo, deleteTodo, markAsDone }}>
      <div className="relative min-h-screen overflow-hidden bg-slate-200/80 dark:bg-slate-950 py-6 sm:py-8 px-4 text-slate-900 dark:text-slate-100 transition-colors">
        {/* Ambient background glows */}
        <div className="pointer-events-none fixed -top-32 left-1/4 h-96 w-96 rounded-full bg-indigo-500/15 dark:bg-indigo-600/20 blur-3xl" />
        <div className="pointer-events-none fixed bottom-0 right-1/4 h-96 w-96 rounded-full bg-emerald-500/15 blur-3xl" />

        <div className="relative w-full max-w-3xl mx-auto space-y-5">
          {/* Welcome Banner + Responsive Nav */}
          <div className="animate-fade-slide rounded-2xl border border-indigo-300 dark:border-indigo-400/20 bg-gradient-to-r from-indigo-100/90 via-white to-emerald-100/90 dark:from-indigo-500/20 dark:via-slate-900/80 dark:to-emerald-500/20 backdrop-blur-xl p-5 shadow-lg shadow-slate-300/60 dark:shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
              {/* Greeting & Role Badge (below top row on mobile, left side on desktop) */}
              <div className="order-2 sm:order-1 min-w-0 flex-1 text-left">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                      isAdmin
                        ? "bg-amber-100 border-amber-300 text-amber-800 dark:bg-amber-500/20 dark:border-amber-400/40 dark:text-amber-200"
                        : "bg-cyan-100 border-cyan-300 text-cyan-800 dark:bg-cyan-500/15 dark:border-cyan-400/30 dark:text-cyan-200"
                    }`}
                  >
                    {isAdmin ? `Admin · ${user.siteRole}` : user.siteRole}
                  </span>
                </div>
                <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white break-words">
                  Welcome, {user.name}!
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  {todos.length > 0 && completedCount === todos.length
                    ? "How is your day going? All tasks for this day are done! 🎉"
                    : "How is your day going? Let's organize your tasks step by step."}
                </p>
              </div>

              {/* Mobile: Menu (left) & Profile Image (right) | Desktop: Actions + Profile Image (right) */}
              <div className="order-1 sm:order-2 flex items-center justify-between sm:justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                  aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                  aria-expanded={mobileMenuOpen}
                  className="sm:hidden inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/10 text-slate-800 dark:text-white transition cursor-pointer"
                >
                  {mobileMenuOpen ? (
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  ) : (
                    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="3" y1="6" x2="21" y2="6" />
                      <line x1="3" y1="12" x2="21" y2="12" />
                      <line x1="3" y1="18" x2="21" y2="18" />
                    </svg>
                  )}
                </button>

                {/* Desktop Action Bar */}
                <div className="hidden sm:flex items-center gap-2">
                  <ThemeToggle />
                  <button
                    type="button"
                    onClick={() => setProfileOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/10 hover:bg-slate-100 dark:hover:bg-white/20 px-3 py-2 text-xs font-medium text-slate-800 dark:text-white transition cursor-pointer"
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    <span>Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/10 hover:bg-slate-100 dark:hover:bg-white/20 px-3 py-2 text-xs font-medium text-slate-800 dark:text-white transition cursor-pointer"
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    <span>Logout</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setProfileOpen(true)}
                  title="Open Profile"
                  className="cursor-pointer rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-400 shrink-0"
                >
                  <UserAvatar user={user} sizeClass="h-11 w-11 sm:h-12 sm:w-12 text-sm" />
                </button>
              </div>
            </div>

            {/* Small Screen Collapsible Menu Bar (Profile, Theme Switch, Logout) */}
            {mobileMenuOpen && (
              <div className="sm:hidden mt-3 pt-3 border-t border-slate-200 dark:border-white/10 grid grid-cols-3 gap-2 animate-fade-slide">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setProfileOpen(true);
                  }}
                  className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/10 px-2 py-2.5 text-xs font-medium text-slate-800 dark:text-white cursor-pointer"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <span>Profile</span>
                </button>

                <button
                  type="button"
                  onClick={toggleTheme}
                  className="flex flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/10 px-2 py-2.5 text-xs font-medium text-slate-800 dark:text-white cursor-pointer"
                >
                  {theme === "dark" ? (
                    <svg className="h-4 w-4 text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                    </svg>
                  ) : (
                    <svg className="h-4 w-4 text-indigo-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                    </svg>
                  )}
                  <span>{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex flex-col items-center justify-center gap-1 rounded-xl border border-rose-200 dark:border-rose-400/25 bg-rose-50 dark:bg-rose-500/15 px-2 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200 cursor-pointer"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  <span>Logout</span>
                </button>
              </div>
            )}

            {/* Daily progress bar */}
            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-white/10">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 mb-1.5">
                <span>
                  My Progress ·{" "}
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {formatDisplayDate(selectedDate, today)}
                  </span>
                </span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-300">
                  {completedCount}/{todos.length} ({completionPct}%)
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-950/60">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Admin Mode Switcher */}
          {isAdmin && (
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/75 p-1.5 backdrop-blur-xl shadow-md shadow-slate-300/50 dark:shadow">
              <button
                type="button"
                onClick={() => setActiveView("my-tasks")}
                className={`rounded-xl py-2.5 text-sm font-medium transition cursor-pointer ${
                  activeView === "my-tasks"
                    ? "bg-gradient-to-r from-indigo-500 to-emerald-500 text-white shadow"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                My Daily Tasks
              </button>
              <button
                type="button"
                onClick={() => setActiveView("admin")}
                className={`rounded-xl py-2.5 text-sm font-medium transition cursor-pointer ${
                  activeView === "admin"
                    ? "bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-semibold shadow"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                Team Daily Reports & Assign Tasks
              </button>
            </div>
          )}

          {isAdmin && activeView === "admin" ? (
            <AdminPanel
              onUnauthorized={handleUnauthorized}
              onOwnDataChanged={refreshMyTodosAndDates}
            />
          ) : (
            /* Main Workspace Card */
            <div className="rounded-2xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900/75 backdrop-blur-xl p-5 shadow-lg shadow-slate-300/60 dark:shadow-xl">
              {/* Daily Date Navigation */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100 dark:bg-slate-950/50 p-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDate((d) => shiftIsoDate(d, -1))}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-transparent hover:bg-slate-100 dark:hover:bg-white/20 text-sm transition cursor-pointer"
                    title="Previous day"
                  >
                    ←
                  </button>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDate(e.target.value);
                    }}
                    className="rounded-lg bg-white dark:bg-white/10 border border-slate-300 dark:border-white/15 px-3 py-1.5 text-sm text-slate-900 dark:text-white outline-none dark:[color-scheme:dark] focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedDate((d) => shiftIsoDate(d, 1))}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/10 border border-slate-200 dark:border-transparent hover:bg-slate-100 dark:hover:bg-white/20 text-sm transition cursor-pointer"
                    title="Next day"
                  >
                    →
                  </button>
                  {selectedDate !== today && (
                    <button
                      type="button"
                      onClick={() => setSelectedDate(today)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-xs font-semibold text-white transition cursor-pointer"
                    >
                      Today
                    </button>
                  )}
                </div>

                {/* Status Filter Pills */}
                <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-white/5 p-1 border border-slate-200 dark:border-white/10">
                  {[
                    { key: "all", label: `All (${todos.length})` },
                    { key: "pending", label: `Pending (${pendingCount})` },
                    { key: "completed", label: `Done (${completedCount})` },
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setFilter(tab.key)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                        filter === tab.key
                          ? "bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="mb-4 flex items-center justify-between rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-400/30 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-200">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={() => setError("")}
                    className="ml-3 text-xs underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <div className="mb-5">
                <TodoForm />
              </div>

              {/* Todo List */}
              <div className="space-y-3">
                {loadingTodos ? (
                  <p className="w-full text-center text-slate-500 dark:text-slate-400 py-8 text-sm">
                    Loading tasks...
                  </p>
                ) : filteredTodos.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] py-8 px-4 text-center">
                    <p className="text-sm text-slate-700 dark:text-slate-300 font-medium">
                      {todos.length === 0
                        ? `No tasks saved for ${formatShortDate(selectedDate)} yet.`
                        : `No ${filter} tasks for ${formatShortDate(selectedDate)}.`}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {todos.length === 0
                        ? "Add a task above to start tracking this day."
                        : "Switch the filter above to view your other tasks."}
                    </p>
                  </div>
                ) : (
                  filteredTodos.map((todo) => <TodoItem key={todo.id} todo={todo} />)
                )}
              </div>

              {/* Past & Saved Dates History */}
              {savedDates.length > 0 && (
                <div className="mt-7 pt-5 border-t border-slate-300 dark:border-white/10">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Saved Dates History
                    </h2>
                    <span className="text-xs text-slate-500">
                      Click any date to inspect
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {savedDates.map((entry) => {
                      const isActive = entry.date === selectedDate;
                      const allDone = entry.total > 0 && entry.completed === entry.total;
                      return (
                        <button
                          key={entry.date}
                          type="button"
                          onClick={() => setSelectedDate(entry.date)}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs border transition cursor-pointer ${
                            isActive
                              ? "bg-indigo-100 border-indigo-400 text-indigo-900 dark:bg-slate-900 dark:bg-gradient-to-r dark:from-indigo-500/30 dark:to-emerald-500/30 dark:border-indigo-400/60 dark:text-white font-semibold shadow-sm"
                              : allDone
                              ? "bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:border-emerald-400/30 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
                              : "bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.04] dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/[0.09]"
                          }`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              allDone ? "bg-emerald-500 dark:bg-emerald-400" : "bg-indigo-500 dark:bg-indigo-400"
                            }`}
                          />
                          <span>
                            {entry.date === today ? "Today" : formatShortDate(entry.date)}
                          </span>
                          <span className="rounded-md bg-black/10 dark:bg-black/25 px-1.5 py-0.5 text-[10px] text-slate-800 dark:text-slate-200">
                            {entry.completed}/{entry.total}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profile Modal */}
        <ProfileModal
          open={profileOpen}
          user={user}
          onClose={() => setProfileOpen(false)}
          onUserUpdated={(updatedUser) => setUser(updatedUser)}
          onRequestDeleteAccount={() => setConfirmDeleteSelf(true)}
        />

        {/* Delete Own Account Confirmation Modal */}
        <ConfirmWarningModal
          open={confirmDeleteSelf}
          title="Delete Your Account?"
          message={`This will permanently delete your account (${user.email}) and all of your saved daily todos.`}
          confirmLabel="Yes, Delete Account"
          busy={deletingSelf}
          onCancel={() => setConfirmDeleteSelf(false)}
          onConfirm={handleDeleteOwnAccount}
        />
      </div>
    </TodoProvider>
  );
}

export default App;
