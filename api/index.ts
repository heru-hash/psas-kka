import type { Request, Response } from "express";
import { createApiApp } from "../serverApp.ts";

const app = createApiApp();

export default function handler(req: Request, res: Response) {
  const rawUrl = req.url || "/";
  const qIndex = rawUrl.indexOf("?");
  const pathname = qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl;
  const search = qIndex >= 0 ? rawUrl.slice(qIndex + 1) : "";
  const params = new URLSearchParams(search);
  const vpath = params.get("__vpath");

  if (vpath !== null) {
    params.delete("__vpath");
    const cleanQs = params.toString();
    const normalizedPath =
      pathname === "/api/index" || pathname === "/api" || pathname === "/"
        ? `/api/${vpath.replace(/^\/+/, "")}`
        : pathname;
    req.url = cleanQs ? `${normalizedPath}?${cleanQs}` : normalizedPath;
  }

  return app(req, res);
}
