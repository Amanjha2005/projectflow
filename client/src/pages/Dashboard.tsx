import { useQuery } from "@tanstack/react-query";
import { Navigate, useNavigate } from "react-router";
import { api } from "../api.ts";

type Project = {
  id: string;
  name: string;
  description: string;
  status: string;
  taskCount: number;
  progress: number;
};

export default function Dashboard() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  const projects = useQuery({
    queryKey: ["projects"],
    queryFn: () => api<Project[]>("/projects"),
    enabled: !!token,
  });

  if (!token) return <Navigate to="/" replace />;

  function exit() {
    localStorage.removeItem("token");
    navigate("/");
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 text-slate-900">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Projects</h1>
          <button onClick={exit} className="text-sm text-slate-500 hover:text-slate-900">
            Exit
          </button>
        </header>

        {projects.isPending && <p className="mt-6">Loading...</p>}
        {projects.isError && <p className="mt-6 text-red-600">{projects.error.message}</p>}
        {projects.data?.length === 0 && <p className="mt-6">No projects yet.</p>}

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {projects.data?.map((p) => (
            <article key={p.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold">{p.name}</h2>
                <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs text-teal-700">
                  {p.status}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">{p.description}</p>
              <div className="mt-4 h-2 rounded-full bg-slate-100">
                <div className="h-2 rounded-full bg-teal-500" style={{ width: `${p.progress}%` }} />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {p.taskCount} tasks · {p.progress}% done
              </p>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
