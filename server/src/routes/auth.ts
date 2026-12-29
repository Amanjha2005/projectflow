import { Router } from "express";
import bcrypt from "bcrypt";
import { z } from "zod";
import { prisma } from "../db.js";
import { requireAuth, signToken } from "../middleware/requireAuth.js";

const router = Router();

const email = z.string().trim().toLowerCase().pipe(z.email());

const registerSchema = z.object({
  name: z.string().trim().min(2).max(50),
  email,
  password: z.string().min(8).max(72),
});

const loginSchema = z.object({ email, password: z.string().min(1) });

const userFields = { id: true, name: true, email: true, isDemo: true } as const;

router.post("/register", async (req, res) => {
  const data = registerSchema.safeParse(req.body);
  if (!data.success) {
    return res.status(400).json({ error: data.error.issues[0].message });
  }

  const { name, email, password } = data.data;
  if (await prisma.user.findUnique({ where: { email } })) {
    return res.status(409).json({ error: "Email already registered" });
  }

  const user = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name, email, passwordHash: await bcrypt.hash(password, 10) },
      select: userFields,
    });
    await tx.workspace.create({
      data: {
        name: `${name}'s workspace`,
        ownerId: user.id,
        members: { create: { userId: user.id, role: "OWNER" } },
      },
    });
    return user;
  });

  res.status(201).json({ token: signToken(user.id), user });
});

router.post("/login", async (req, res) => {
  const data = loginSchema.safeParse(req.body);
  if (!data.success) {
    return res.status(400).json({ error: "Invalid email or password" });
  }

  const user = await prisma.user.findUnique({ where: { email: data.data.email } });
  const valid =
    user?.passwordHash && (await bcrypt.compare(data.data.password, user.passwordHash));
  if (!user || !valid) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const { id, name, email, isDemo } = user;
  res.json({ token: signToken(id), user: { id, name, email, isDemo } });
});

router.get("/me", requireAuth, async (_req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: res.locals.userId },
    select: userFields,
  });
  if (!user) return res.status(401).json({ error: "Not logged in" });
  res.json({ user });
});

export default router;