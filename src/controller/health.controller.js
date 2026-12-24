import mongoose from "mongoose";

const DB_CONNECTED = 1;

export const healthCkeck = (req, res) => {
  if (req.app.locals.shuttingDown) {
    return res.status(503).json({ status: "shutting_down" });
  }
  const dbUp = mongoose.connection.readyState === DB_CONNECTED;

  return res.status(dbUp ? 200 : 503).json({
    status: dbUp ? "ok" : "unavailable",
    database: dbUp ? "connected" : "disconnected",
    uptime: Math.round(process.uptime()),
  });
};
