import express from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { openApiSpec } from "../docs/openapi.js";

const router = express.Router();

router.use(helmet({ contentSecurityPolicy: false }));

router.get("/openapi.json", (req, res) => res.json(openApiSpec));

router.use(
  "/",
  swaggerUi.serve,
  swaggerUi.setup(openApiSpec, {
    customSiteTitle: "Task Manager API Docs",
    swaggerOptions: { persistAuthorization: true },
  }),
);

export default router;
