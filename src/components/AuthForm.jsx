import { useState } from "react";
import { loginUser, registerUser } from "../api/auth";
import { CONSTRUCTION_SITE_ROLES } from "../constants/roles";
import { normalizeIndianMobile } from "../utils/phone";
import PasswordInput from "./PasswordInput";
import ThemeToggle from "./ThemeToggle";

function AuthForm({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [siteRole, setSiteRole] = useState("Site Engineer");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === "register";

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (submitting) return;

    setError("");
    let normalizedMobile = "";
    if (isRegister) {
      normalizedMobile = normalizeIndianMobile(mobile);
      if (!normalizedMobile) {
        setError("Please enter a valid 10-digit Indian mobile number (starting with 6-9).");
        return;
      }
    }

    setSubmitting(true);
    try {
      const user = isRegister
        ? await registerUser({
            name,
            email,
            password,
            mobile: normalizedMobile,
            siteRole,
          })
        : await loginUser({ email, password });
      onAuthenticated(user);
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-100 dark:bg-slate-950 flex items-center justify-center px-4 py-8 text-slate-900 dark:text-slate-100 transition-colors">
      <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-indigo-500/15 dark:bg-indigo-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl" />

      <div className="fixed top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      <div className="animate-fade-slide relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-white/90 dark:bg-slate-900/75 backdrop-blur-xl p-7 shadow-2xl">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 text-2xl text-white shadow-lg shadow-indigo-500/20">
          ✓
        </div>
        <h1 className="text-2xl font-bold text-center tracking-tight">
          Daily Todo Tracker
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center mt-1 mb-6">
          {isRegister
            ? "Create a site user account to log your daily tasks"
            : "Sign in to view your daily tasks & reports"}
        </p>

        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 p-1 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              !isRegister
                ? "bg-gradient-to-r from-indigo-500 to-emerald-500 text-white shadow"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => switchMode("register")}
            className={`py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
              isRegister
                ? "bg-gradient-to-r from-indigo-500 to-emerald-500 text-white shadow"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-400/30 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <>
              <div>
                <label
                  className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                  htmlFor="auth-name"
                >
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  minLength={2}
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.06] px-3.5 py-2.5 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none transition focus:border-indigo-500 dark:focus:border-indigo-400"
                />
              </div>

              <div>
                <label
                  className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                  htmlFor="auth-mobile"
                >
                  Indian Mobile Number
                </label>
                <div className="flex items-center rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.06] overflow-hidden focus-within:border-indigo-500 dark:focus-within:border-indigo-400">
                  <span className="px-3 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/[0.05] border-r border-slate-200 dark:border-white/10">
                    +91
                  </span>
                  <input
                    id="auth-mobile"
                    type="tel"
                    inputMode="numeric"
                    required
                    maxLength={14}
                    placeholder="9876543210"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    className="w-full bg-transparent px-3 py-2.5 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none"
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Required: 10-digit Indian mobile number starting with 6, 7, 8, or 9.
                </p>
              </div>

              <div>
                <label
                  className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                  htmlFor="auth-role"
                >
                  Site Role / Post
                </label>
                <select
                  id="auth-role"
                  value={siteRole}
                  onChange={(e) => setSiteRole(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-slate-900 dark:text-white outline-none transition dark:[color-scheme:dark] focus:border-indigo-500 dark:focus:border-indigo-400"
                >
                  {CONSTRUCTION_SITE_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label
              className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
              htmlFor="auth-email"
            >
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.06] px-3.5 py-2.5 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 outline-none transition focus:border-indigo-500 dark:focus:border-indigo-400"
            />
          </div>

          <div>
            <label
              className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
              htmlFor="auth-password"
            >
              Password
            </label>
            <PasswordInput
              key={mode}
              id="auth-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-indigo-500 to-emerald-500 hover:from-indigo-400 hover:to-emerald-400 py-2.5 font-semibold text-white shadow-lg shadow-indigo-500/20 transition disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? isRegister
                ? "Creating account..."
                : "Signing in..."
              : isRegister
              ? "Create Account"
              : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default AuthForm;
