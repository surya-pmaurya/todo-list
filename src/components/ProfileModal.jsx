import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { updateMyProfile } from "../api/auth";
import { formatIndianMobile, normalizeIndianMobile } from "../utils/phone";
import UserAvatar from "./UserAvatar";

function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function ProfileModal({ open, user, onClose, onUserUpdated, onRequestDeleteAccount }) {
  const [name, setName] = useState(user?.name ?? "");
  const [mobile, setMobile] = useState(user?.mobile ?? "");
  const [photoUrl, setPhotoUrl] = useState(user?.photoUrl ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!open || !user) return;
    setName(user.name ?? "");
    setMobile(user.mobile ?? "");
    setPhotoUrl(user.photoUrl ?? "");
    setError("");
    setSuccess("");
  }, [open, user]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (ev) => {
      if (ev.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, saving, onClose]);

  if (!open || !user) return null;

  const isAdmin = user.accountType === "admin";
  const postLabel = isAdmin ? `Admin · ${user.siteRole}` : user.siteRole;

  const handlePhotoChange = async (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    setError("");
    setSuccess("");
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoUrl(compressed);
    } catch (err) {
      setError(err.message || "Failed to process selected image.");
    }
    ev.target.value = "";
  };

  const handleSave = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    setError("");
    setSuccess("");

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError("Name must be at least 2 characters.");
      return;
    }

    const payload = {
      name: trimmedName,
      photoUrl,
    };

    const trimmedMobile = mobile.trim();
    if (trimmedMobile) {
      const normalized = normalizeIndianMobile(trimmedMobile);
      if (!normalized) {
        setError("Please enter a valid 10-digit Indian mobile number (starting with 6-9).");
        return;
      }
      payload.mobile = normalized;
    } else if (user.mobile) {
      setError("Please enter a valid 10-digit Indian mobile number (starting with 6-9).");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateMyProfile(payload);
      onUserUpdated(updated);
      setSuccess("Profile updated successfully.");
    } catch (err) {
      setError(err.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={() => {
        if (!saving) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6 overflow-y-auto"
    >
      <div
        onClick={(ev) => ev.stopPropagation()}
        className="animate-fade-slide w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 p-6 text-slate-900 dark:text-slate-100 shadow-2xl"
      >
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-white/10">
          <h2 id="profile-modal-title" className="text-lg font-bold">
            My Profile
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Summary Header: Photo + Name + Post */}
        <div className="mt-4 flex items-center gap-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] p-4">
          <UserAvatar
            user={{ ...user, name, photoUrl }}
            sizeClass="h-16 w-16 text-lg"
          />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-base truncate">{user.name}</p>
            <span
              className={`mt-1 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                isAdmin
                  ? "bg-amber-100 border-amber-300 text-amber-800 dark:bg-amber-500/20 dark:border-amber-400/40 dark:text-amber-200"
                  : "bg-cyan-100 border-cyan-300 text-cyan-800 dark:bg-cyan-500/15 dark:border-cyan-400/30 dark:text-cyan-200"
              }`}
            >
              Post: {postLabel}
            </span>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
              {user.email}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Mobile: {formatIndianMobile(user.mobile)}
            </p>
          </div>
        </div>

        {/* Photo Upload / Remove Controls */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 px-3 py-1.5 text-xs font-medium cursor-pointer transition">
            <span>Change Photo</span>
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="hidden"
            />
          </label>
          {photoUrl && (
            <button
              type="button"
              onClick={() => setPhotoUrl("")}
              className="rounded-xl border border-rose-300 dark:border-rose-400/30 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-200 cursor-pointer transition"
            >
              Remove Photo
            </button>
          )}
        </div>

        {error && (
          <div className="mt-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-400/30 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}
        {success && (
          <div className="mt-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-400/30 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-200">
            {success}
          </div>
        )}

        {/* Edit Name & Mobile Form */}
        <form onSubmit={handleSave} className="mt-4 space-y-3.5">
          <div>
            <label
              htmlFor="profile-name"
              className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
            >
              Edit Name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={saving}
              className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.06] px-3.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label
              htmlFor="profile-mobile"
              className="block text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1"
            >
              Mobile Number (Indian)
            </label>
            <div className="flex items-center rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.06] overflow-hidden focus-within:border-indigo-500">
              <span className="px-3 py-2 text-sm font-medium text-slate-500 dark:text-slate-300 bg-slate-100 dark:bg-white/[0.05] border-r border-slate-200 dark:border-white/10">
                +91
              </span>
              <input
                id="profile-mobile"
                type="tel"
                inputMode="numeric"
                maxLength={14}
                placeholder="10-digit mobile (starts with 6-9)"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                disabled={saving}
                className="w-full bg-transparent px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-500 to-emerald-500 hover:from-indigo-400 hover:to-emerald-400 py-2.5 text-sm font-semibold text-white shadow transition disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Saving..." : "Save Profile Changes"}
            </button>
          </div>
        </form>

        {/* Danger Zone: Delete Account */}
        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-300">
              Danger Zone
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Permanently remove your account and todos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRequestDeleteAccount();
            }}
            className="rounded-xl border border-rose-300 dark:border-rose-400/35 bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-200 transition shrink-0 cursor-pointer"
          >
            Delete Account
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default ProfileModal;
