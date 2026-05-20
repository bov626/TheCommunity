import type { Express } from "express";
import type { Server } from "http";
import { isUiPreviewMode } from "./config";

export async function registerRoutes(
  httpServer: Server,
  app: Express,
): Promise<Server> {
  if (isUiPreviewMode()) {
    const { registerUiPreviewRoutes } = await import("./uiPreviewRoutes");
    registerUiPreviewRoutes(app);
    return httpServer;
  }

  const { registerProductionRoutes } = await import("./routesProduction");
  return registerProductionRoutes(httpServer, app);
}
