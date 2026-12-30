import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { visibleTo } from "./projects.js";

const router = Router();
router.use(requireAuth);

const status = z.enum(["TODO", "IN_PROGRESS", "IN_REVIEW", "COMPLETED"]);
const priority = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

const taskSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional(),
  status: status.optional(),
  priority: priority.optional(),
  dueDate: z.coerce.date().nullable().optional(),
  position: z.number().int().min(0).optional(),
});

const querySchema = z.object({
  projectId: z.string().optional(),
  status: status.optional(),
  priority: priority.optional(),
  q: z.string().optional(),
  sort: z.enum(["createdAt", "dueDate"]).default("createdAt"),
});

const titleSchema = z.object({ title: z.string().trim().min(1).max(120) });
const subtaskSchema = titleSchema.partial().extend({ done: z.boolean().optional() });

const visibleTask = (userId: string) => ({
  deletedAt: null,
  project: visibleTo(userId),
});

const findTask = (id: string, userId: string) =>
  prisma.task.findFirst({ where: { id, ...visibleTask(userId) } });

router.get("/", async (req, res) => {
  const query = querySchema.safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: query.error.issues[0].message });

  const { projectId, status, priority, q, sort } = query.data;
  const tasks = await prisma.task.findMany({
    where: {
      ...visibleTask(res.locals.userId),
      projectId,
      status,
      priority,
      title: q ? { contains: q, mode: "insensitive" } : undefined,
    },
    include: { subtasks: true },
    orderBy: { [sort]: "asc" },
  });
  res.json(tasks);
});

router.get("/:id", async (req, res) => {
  const task = await prisma.task.findFirst({
    where: { id: req.params.id, ...visibleTask(res.locals.userId) },
    include: { subtasks: true },
  });
  if (!task) return res.status(404).json({ error: "Task not found" });
  res.json(task);
});

router.post("/", async (req, res) => {
  const data = taskSchema.extend({ projectId: z.string() }).safeParse(req.body);
  if (!data.success) return res.status(400).json({ error: data.error.issues[0].message });

  const userId: string = res.locals.userId;
  const { projectId, ...fields } = data.data;
  const project = await prisma.project.findFirst({
    where: { id: projectId, ...visibleTo(userId) },
  });
  if (!project) return res.status(404).json({ error: "Project not found" });

  const task = await prisma.task.create({
    data: {
      ...fields,
      projectId,
      completedAt: fields.status === "COMPLETED" ? new Date() : null,
    },
  });
  await prisma.activity.create({
    data: { userId, projectId, taskId: task.id, message: `created "${task.title}"` },
  });
  res.status(201).json(task);
});

router.patch("/:id", async (req, res) => {
  const data = taskSchema.partial().safeParse(req.body);
  if (!data.success) return res.status(400).json({ error: data.error.issues[0].message });

  const userId: string = res.locals.userId;
  const current = await findTask(req.params.id, userId);
  if (!current) return res.status(404).json({ error: "Task not found" });

  const fields = data.data;
  const statusChanged = !!fields.status && fields.status !== current.status;
  const dueChanged =
    fields.dueDate !== undefined && fields.dueDate?.getTime() !== current.dueDate?.getTime();

  const task = await prisma.task.update({
    where: { id: current.id },
    data: {
      ...fields,
      completedAt: statusChanged
        ? fields.status === "COMPLETED" ? new Date() : null
        : undefined,
    },
  });

  const messages: string[] = [];
  if (statusChanged) messages.push(`moved "${task.title}" to ${task.status}`);
  if (dueChanged) messages.push(`changed the deadline of "${task.title}"`);
  if (messages.length) {
    await prisma.activity.createMany({
      data: messages.map((message) => ({
        userId, message, projectId: task.projectId, taskId: task.id,
      })),
    });
  }
  res.json(task);
});

router.delete("/:id", async (req, res) => {
  const task = await findTask(req.params.id, res.locals.userId);
  if (!task) return res.status(404).json({ error: "Task not found" });
  await prisma.task.update({ where: { id: task.id }, data: { deletedAt: new Date() } });
  res.status(204).end();
});

router.post("/:id/subtasks", async (req, res) => {
  const data = titleSchema.safeParse(req.body);
  if (!data.success) return res.status(400).json({ error: data.error.issues[0].message });
  const task = await findTask(req.params.id, res.locals.userId);
  if (!task) return res.status(404).json({ error: "Task not found" });
  const subtask = await prisma.subtask.create({ data: { ...data.data, taskId: task.id } });
  res.status(201).json(subtask);
});

router.patch("/:id/subtasks/:subtaskId", async (req, res) => {
  const data = subtaskSchema.safeParse(req.body);
  if (!data.success) return res.status(400).json({ error: data.error.issues[0].message });
  const task = await findTask(req.params.id, res.locals.userId);
  if (!task) return res.status(404).json({ error: "Task not found" });
  const { count } = await prisma.subtask.updateMany({
    where: { id: req.params.subtaskId, taskId: task.id },
    data: data.data,
  });
  if (!count) return res.status(404).json({ error: "Subtask not found" });
  res.status(204).end();
});

router.delete("/:id/subtasks/:subtaskId", async (req, res) => {
  const task = await findTask(req.params.id, res.locals.userId);
  if (!task) return res.status(404).json({ error: "Task not found" });
  const { count } = await prisma.subtask.deleteMany({
    where: { id: req.params.subtaskId, taskId: task.id },
  });
  if (!count) return res.status(404).json({ error: "Subtask not found" });
  res.status(204).end();
});

export default router;
