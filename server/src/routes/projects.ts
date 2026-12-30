import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = Router();
router.use(requireAuth);

const date = z.coerce.date().nullable().optional();

const projectSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(1000).optional(),
  status: z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"]).optional(),
  startDate: date,
  deadline: date,
});

const updateSchema = projectSchema.partial().extend({ archived: z.boolean().optional() });

// only projects in a workspace this user belongs to
const visibleTo = (userId: string) => ({
  deletedAt: null,
  workspace: { members: { some: { userId } } },
});

const badDates = (start?: Date | null, end?: Date | null) => !!start && !!end && end < start;

const liveTasks = { where: { deletedAt: null }, select: { status: true } };

function withProgress<T extends { tasks: { status: string }[] }>(project: T) {
  const { tasks, ...rest } = project;
  const done = tasks.filter((t) => t.status === "COMPLETED").length;
  const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  return { ...rest, taskCount: tasks.length, progress };
}

router.get("/", async (req, res) => {
  const projects = await prisma.project.findMany({
    where: {
      ...visibleTo(res.locals.userId),
      archivedAt: req.query.archived === "true" ? { not: null } : null,
    },
    include: { tasks: liveTasks },
    orderBy: { createdAt: "desc" },
  });
  res.json(projects.map(withProgress));
});

router.get("/:id", async (req, res) => {
  const project = await prisma.project.findFirst({
    where: { id: req.params.id, ...visibleTo(res.locals.userId) },
    include: { tasks: liveTasks },
  });
  if (!project) return res.status(404).json({ error: "Project not found" });
  res.json(withProgress(project));
});

router.post("/", async (req, res) => {
  const data = projectSchema.safeParse(req.body);
  if (!data.success) return res.status(400).json({ error: data.error.issues[0].message });
  if (badDates(data.data.startDate, data.data.deadline)) {
    return res.status(400).json({ error: "Deadline cannot be before start date" });
  }

  const userId: string = res.locals.userId;
  const workspace = await prisma.workspace.findUnique({ where: { ownerId: userId } });
  if (!workspace) return res.status(404).json({ error: "Workspace not found" });

  const project = await prisma.project.create({
    data: {
      ...data.data,
      workspaceId: workspace.id,
      activities: { create: { userId, message: "created the project" } },
    },
  });
  res.status(201).json(project);
});

router.patch("/:id", async (req, res) => {
  const data = updateSchema.safeParse(req.body);
  if (!data.success) return res.status(400).json({ error: data.error.issues[0].message });

  const userId: string = res.locals.userId;
  const current = await prisma.project.findFirst({
    where: { id: req.params.id, ...visibleTo(userId) },
  });
  if (!current) return res.status(404).json({ error: "Project not found" });

  const { archived, ...fields } = data.data;
  const start = fields.startDate === undefined ? current.startDate : fields.startDate;
  const end = fields.deadline === undefined ? current.deadline : fields.deadline;
  if (badDates(start, end)) {
    return res.status(400).json({ error: "Deadline cannot be before start date" });
  }

  const project = await prisma.project.update({
    where: { id: current.id },
    data: {
      ...fields,
      archivedAt: archived === undefined ? undefined : archived ? new Date() : null,
      activities: { create: { userId, message: "updated the project" } },
    },
  });
  res.json(project);
});

// soft delete, workspace owner only
router.delete("/:id", async (req, res) => {
  const { count } = await prisma.project.updateMany({
    where: { id: req.params.id, deletedAt: null, workspace: { ownerId: res.locals.userId } },
    data: { deletedAt: new Date() },
  });
  if (!count) return res.status(404).json({ error: "Project not found" });
  res.status(204).end();
});

export default router;