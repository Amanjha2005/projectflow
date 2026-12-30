import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { visibleTo } from "./projects.js";

const router = Router();

const commentSchema = z.object({ body: z.string().trim().min(1).max(1000) });

const author = { select: { id: true, name: true } };

const findTask = (id: string, userId: string) =>
  prisma.task.findFirst({
    where: { id, deletedAt: null, project: visibleTo(userId) },
  });

router.get("/tasks/:id/comments", requireAuth, async (req, res) => {
  const task = await findTask(String(req.params.id), res.locals.userId);
  if (!task) return res.status(404).json({ error: "Task not found" });

  const comments = await prisma.comment.findMany({
    where: { taskId: task.id },
    include: { author },
    orderBy: { createdAt: "asc" },
  });
  res.json(comments);
});

router.post("/tasks/:id/comments", requireAuth, async (req, res) => {
  const data = commentSchema.safeParse(req.body);
  if (!data.success) return res.status(400).json({ error: data.error.issues[0].message });

  const userId: string = res.locals.userId;
  const task = await findTask(String(req.params.id), userId);
  if (!task) return res.status(404).json({ error: "Task not found" });

  const comment = await prisma.comment.create({
    data: { body: data.data.body, taskId: task.id, authorId: userId },
    include: { author },
  });
  await prisma.activity.create({
    data: {
      userId,
      projectId: task.projectId,
      taskId: task.id,
      message: `commented on "${task.title}"`,
    },
  });
  res.status(201).json(comment);
});

// users can delete only their own comments
router.delete("/comments/:id", requireAuth, async (req, res) => {
  const { count } = await prisma.comment.deleteMany({
    where: { id: String(req.params.id), authorId: res.locals.userId },
  });
  if (!count) return res.status(404).json({ error: "Comment not found" });
  res.status(204).end();
});

router.get("/activity", requireAuth, async (req, res) => {
  const { projectId, taskId } = req.query;
  const activities = await prisma.activity.findMany({
    where: {
      project: visibleTo(res.locals.userId),
      projectId: typeof projectId === "string" ? projectId : undefined,
      taskId: typeof taskId === "string" ? taskId : undefined,
    },
    include: { user: author, project: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  res.json(activities);
});

export default router;
