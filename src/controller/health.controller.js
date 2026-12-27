import mongoose from "mongoose";

const DB_CONNECTED = 1;
const PING_TIMEOUT_MS = 2000;

// True only if the database answers a ping within 2 seconds.
const pingDatabase = async () => {
  if (mongoose.connection.readyState !== DB_CONNECTED) return false;

  let timer;
  try {
    await Promise.race([
      mongoose.connection.db.admin().ping(),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("ping timeout")),
          PING_TIMEOUT_MS,
        );
      }),
    ]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
};

export const healthCheck = async (req, res) => {
  if (req.app.locals.shuttingDown) {
    return res.status(503).json({ status: "shutting_down" });
  }

  const dbUp = await pingDatabase();

  return res.status(dbUp ? 200 : 503).json({
    status: dbUp ? "ok" : "unavailable",
    database: dbUp ? "connected" : "disconnected",
    uptime: Math.round(process.uptime()),
  });
};
