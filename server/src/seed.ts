import type { Prisma } from "./generated/prisma/client.js";

const inDays = (n: number) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

export async function seedDemo(tx: Prisma.TransactionClient, workspaceId: string, userId: string) {
  await tx.project.create({
    data: {
      workspaceId,
      name: "College Fest Website",
      description: "Event pages, registrations and schedule",
      status: "ACTIVE",
      startDate: inDays(-14),
      deadline: inDays(20),
      tasks: {
        create: [
          { title: "Design landing page", status: "COMPLETED", priority: "HIGH", dueDate: inDays(-6), completedAt: inDays(-7), assigneeId: userId },
          { title: "Build registration form", status: "IN_PROGRESS", priority: "URGENT", dueDate: inDays(2), assigneeId: userId,
            subtasks: { create: [{ title: "Form layout", done: true }, { title: "Input validation" }] } },
          { title: "Write event descriptions", status: "TODO", priority: "LOW", dueDate: inDays(9) },
          { title: "Test on mobile", status: "IN_REVIEW", priority: "MEDIUM", dueDate: inDays(-1), assigneeId: userId },
        ],
      },
    },
  });

  await tx.project.create({
    data: {
      workspaceId,
      name: "Library Management App",
      description: "Issue, return and fine tracking",
      status: "PLANNING",
      startDate: inDays(-3),
      deadline: inDays(45),
      tasks: {
        create: [
          { title: "Draw ER diagram", status: "COMPLETED", priority: "MEDIUM", completedAt: inDays(-2) },
          { title: "Set up database", status: "TODO", priority: "HIGH", dueDate: inDays(5), assigneeId: userId },
          { title: "Plan API endpoints", status: "TODO", priority: "MEDIUM", dueDate: inDays(12) },
        ],
      },
    },
  });
}