import { useState } from "react";
import { useTodo } from "../contexts";

function TodoForm() {
  const [todo, setTodo] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { addTodo } = useTodo();

  const add = async (ev) => {
    ev.preventDefault();
    const trimmed = todo.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    try {
      await addTodo({
        todo: trimmed,
        description: description.trim(),
        completed: false,
      });
      setTodo("");
      setDescription("");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="space-y-2.5" onSubmit={add}>
      <div className="flex items-center gap-2">
        <input
          type="text"
          placeholder="Task title (e.g., Deploy app to Render)"
          className="flex-1 rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.07] px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none transition focus:border-indigo-500 dark:focus:border-indigo-400/70 focus:ring-2 focus:ring-indigo-500/20"
          value={todo}
          onChange={(e) => setTodo(e.target.value)}
          disabled={submitting}
        />
        <button
          type="submit"
          disabled={submitting || !todo.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-emerald-500 hover:from-indigo-400 hover:to-emerald-400 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 transition shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>{submitting ? "Adding..." : "Add Task"}</span>
        </button>
      </div>

      <textarea
        rows={2}
        placeholder="Describe the task (optional notes, steps, or details...)"
        className="w-full resize-none rounded-xl border border-slate-300 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] px-4 py-2 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 outline-none transition focus:border-indigo-500 dark:focus:border-indigo-400/60 focus:ring-2 focus:ring-indigo-500/15"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        disabled={submitting}
      />
    </form>
  );
}

export default TodoForm;
