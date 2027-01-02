import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { api } from "../api.ts";

const features = [
  ["Plan", "Projects with deadlines, priorities and progress."],
  ["Track", "Tasks, subtasks, comments and activity history."],
  ["Try freely", "A private demo workspace, no account needed."],
];

export default function Landing() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const demo = useMutation({
    mutationFn: () => api<{ token: string }>("/demo", { method: "POST" }),
    onSuccess: ({ token }) => {
      localStorage.setItem("token", token);
      queryClient.clear();
      navigate("/dashboard");
    },
  });

  return (
    <main className="min-h-screen bg-slate-950 px-6 py-24 text-slate-100">
      <div className="mx-auto max-w-3xl text-center">
        <p className="font-semibold text-teal-400">ProjectFlow</p>
        <h1 className="mt-4 text-4xl font-bold sm:text-5xl">Keep every project moving</h1>
        <p className="mt-4 text-slate-400">
          Organise work, follow deadlines and see progress in one place.
        </p>
        <button
          onClick={() => demo.mutate()}
          disabled={demo.isPending}
          className="mt-8 rounded-lg bg-teal-500 px-6 py-3 font-semibold text-slate-950 hover:bg-teal-400 disabled:opacity-60"
        >
          {demo.isPending ? "Preparing demo..." : "Explore Demo"}
        </button>
        {demo.isError && <p className="mt-3 text-red-400">{demo.error.message}</p>}

        <div className="mt-16 grid gap-4 text-left sm:grid-cols-3">
          {features.map(([title, text]) => (
            <div key={title} className="rounded-xl border border-slate-800 p-5">
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-2 text-sm text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
