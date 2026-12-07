import { useEffect, useState } from "react";
import { useTodo } from "../contexts";
import ConfirmWarningModal from "./ConfirmWarningModal";

function formatCreatedTime(createdAt) {
  if (!createdAt) return "";
  const iso = createdAt.includes("T") ? createdAt : `${createdAt.replace(" ", "T")}Z`;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(dt);
}

function TodoItem({ todo }) {
  const [isTodoEditable, setIsTodoEditable] = useState(false);
  const [todoMsg, setTodoMsg] = useState(todo.todo ?? "");
  const [todoDesc, setTodoDesc] = useState(todo.description ?? "");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { updateTodo, deleteTodo, markAsDone } = useTodo();

  useEffect(() => {
    setTodoMsg(todo.todo ?? "");
    setTodoDesc(todo.description ?? "");
  }, [todo.todo, todo.description]);

  const editTodo = async () => {
    const trimmedTitle = todoMsg.trim();
    const trimmedDesc = todoDesc.trim();
    if (!trimmedTitle) {
      setTodoMsg(todo.todo ?? "");
      setTodoDesc(todo.description ?? "");
      setIsTodoEditable(false);
      return;
    }

    if (trimmedTitle !== todo.todo || trimmedDesc !== (todo.description ?? "")) {
      await updateTodo(todo.id, {
        ...todo,
        todo: trimmedTitle,
        description: trimmedDesc,
      });
    }
    setIsTodoEditable(false);
  };

  const cancelEdit = () => {
    setTodoMsg(todo.todo ?? "");
    setTodoDesc(todo.description ?? "");
    setIsTodoEditable(false);
  };

  const isCompleted = Boolean(todo.completed);
  const timeLabel = formatCreatedTime(todo.createdAt);
  const hasDescription = Boolean((todo.description ?? "").trim());

  return (
    <div
      className={`animate-fade-slide group relative flex items-start gap-3 overflow-hidden rounded-xl border px-4 py-3.5 transition-all duration-200 ${
        isCompleted
          ? "border-emerald-300 bg-emerald-100/70 shadow-sm shadow-emerald-200/60 dark:border-emerald-400/25 dark:bg-emerald-500/[0.08] dark:shadow-none"
          : "border-indigo-200 bg-indigo-50/85 hover:border-indigo-400 hover:bg-indigo-100/70 shadow-sm shadow-indigo-200/60 dark:border-white/10 dark:bg-white/[0.05] dark:hover:border-indigo-400/35 dark:hover:bg-white/[0.08] dark:shadow-none"
      }`}
    >
      {/* Left accent strip */}
      <span
        className={`absolute left-0 top-2 bottom-2 w-1.5 rounded-r-full transition-colors ${
          isCompleted ? "bg-emerald-500 dark:bg-emerald-400" : "bg-indigo-500 dark:bg-indigo-400"
        }`}
      />

      {/* Custom circular checkbox */}
      <button
        type="button"
        onClick={() => markAsDone(todo.id)}
        aria-label={isCompleted ? "Mark as pending" : "Mark as completed"}
        className={`ml-1 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition cursor-pointer ${
          isCompleted
            ? "border-emerald-500 bg-emerald-500 text-white dark:text-slate-950 shadow-sm shadow-emerald-500/30"
            : "border-slate-300 bg-white hover:border-indigo-500 dark:border-slate-500 dark:bg-slate-900/60 dark:hover:border-indigo-400"
        }`}
      >
        {isCompleted && (
          <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </button>

      {/* Text + description + metadata */}
      <div className="min-w-0 flex-1">
        {isTodoEditable ? (
          <div className="space-y-2">
            <input
              type="text"
              autoFocus
              className="w-full rounded-lg border border-indigo-400 bg-white dark:bg-slate-950/60 px-2.5 py-1 text-sm text-slate-900 dark:text-white outline-none"
              value={todoMsg}
              onChange={(e) => setTodoMsg(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") editTodo();
                if (e.key === "Escape") cancelEdit();
              }}
            />
            <textarea
              rows={2}
              placeholder="Add or update task description..."
              className="w-full resize-none rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-slate-950/60 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-indigo-400"
              value={todoDesc}
              onChange={(e) => setTodoDesc(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") cancelEdit();
              }}
            />
          </div>
        ) : (
          <div
            onDoubleClick={() => {
              if (!isCompleted) setIsTodoEditable(true);
            }}
          >
            <p
              className={`break-words text-sm font-medium transition ${
                isCompleted
                  ? "text-slate-400 dark:text-slate-400 line-through"
                  : "text-slate-900 dark:text-slate-100"
              }`}
            >
              {todoMsg}
            </p>
            {hasDescription && (
              <p
                className={`mt-1 whitespace-pre-line break-words text-xs leading-relaxed ${
                  isCompleted
                    ? "text-slate-400 dark:text-slate-500 line-through"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {todo.description}
              </p>
            )}
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
              isCompleted
                ? "bg-emerald-200/80 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                : "bg-indigo-200/80 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isCompleted ? "bg-emerald-500 dark:bg-emerald-400" : "bg-indigo-500 dark:bg-indigo-400"
              }`}
            />
            {isCompleted ? "Completed" : "Pending"}
          </span>
          {todo.assignedByName && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 text-amber-800 dark:bg-amber-500/15 dark:border-amber-400/25 px-2 py-0.5 font-medium dark:text-amber-200">
              Assigned by {todo.assignedByName}
            </span>
          )}
          {timeLabel && (
            <span className="text-slate-500 dark:text-slate-400">{timeLabel}</span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        {isTodoEditable ? (
          <>
            <button
              type="button"
              onClick={editTodo}
              aria-label="Save changes"
              title="Save"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-400/40 bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 hover:bg-emerald-200 dark:hover:bg-emerald-500/30 transition cursor-pointer"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              aria-label="Cancel edit"
              title="Cancel"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/15 transition cursor-pointer"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (!isCompleted) setIsTodoEditable(true);
            }}
            disabled={isCompleted}
            aria-label="Edit todo"
            title={isCompleted ? "Completed tasks cannot be edited" : "Edit task"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/20 hover:text-indigo-700 dark:hover:text-indigo-200 transition disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
          </button>
        )}

        <button
          type="button"
          onClick={() => setConfirmDeleteOpen(true)}
          aria-label="Delete todo"
          title="Delete task"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:border-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/20 hover:text-rose-700 dark:hover:text-rose-200 transition cursor-pointer"
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
        </button>
      </div>

      <ConfirmWarningModal
        open={confirmDeleteOpen}
        title="Delete This Task?"
        message={`You are about to delete "${todo.todo}".`}
        confirmLabel="Yes, Delete Task"
        busy={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setDeleting(true);
          try {
            await deleteTodo(todo.id);
          } finally {
            setDeleting(false);
            setConfirmDeleteOpen(false);
          }
        }}
      />
    </div>
  );
}

export default TodoItem;
