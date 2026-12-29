import { randomUUID } from "node:crypto";
import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth, signToken } from "../middleware/requireAuth.js";
import { seedDemo } from "../seed.js";

const router = Router();

router.post("/", async (_req, res) => {
  // remove demo accounts older than 7 days
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  await prisma.user.deleteMany({ where: { isDemo: true, createdAt: { lt: cutoff } } });

  const user = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: "Demo User", email: `demo-${randomUUID()}@demo.local`, isDemo: true },
      select: { id: true, name: true, email: true, isDemo: true },
    });
    const workspace = await tx.workspace.create({
      data: {
        name: "Demo Workspace",
        ownerId: user.id,
        members: { create: { userId: user.id, role: "OWNER" } },
      },
    });
    await seedDemo(tx, workspace.id, user.id);
    return user;
  });

  res.status(201).json({ token: signToken(user.id), user });
});

router.post("/reset", requireAuth, async (_req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: res.locals.userId },
    include: { workspace: true },
  });
  if (!user?.isDemo || !user.workspace) {
    return res.status(403).json({ error: "Only demo workspaces can be reset" });
  }

  const workspaceId = user.workspace.id;
  await prisma.$transaction(async (tx) => {
    await tx.project.deleteMany({ where: { workspaceId } });
    await seedDemo(tx, workspaceId, user.id);
  });

  res.json({ message: "Demo reset" });
});

export default router;