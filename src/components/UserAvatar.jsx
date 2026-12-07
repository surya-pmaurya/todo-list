function getInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function UserAvatar({ user, sizeClass = "h-9 w-9 text-xs" }) {
  if (user?.photoUrl) {
    return (
      <img
        src={user.photoUrl}
        alt={user.name || "User"}
        className={`${sizeClass} rounded-full object-cover border border-slate-300 dark:border-white/20 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br from-indigo-500 to-emerald-500 text-white font-bold flex items-center justify-center shrink-0 shadow-sm`}
    >
      {getInitials(user?.name)}
    </div>
  );
}

export default UserAvatar;
