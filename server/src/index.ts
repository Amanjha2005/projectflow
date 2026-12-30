import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import demoRoutes from "./routes/demo.js";
import projectRoutes from "./routes/projects.js";
import taskRoutes from "./routes/tasks.js";
import activityRoutes from "./routes/activity.js";

if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is missing in .env");
const app = express();
const port = process.env.PORT ?? 4000;

app.use(cors({ origin: process.env.CLIENT_URL ?? "http://localhost:5173" }));
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});
app.use("/api/auth", authRoutes);
app.use("/api/demo", demoRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api", activityRoutes);
app.listen(port, () => console.log(`API on http://localhost:${port}`));