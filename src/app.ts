import { Hono } from "hono";
import { CLIENT_JS } from "./client-js";
import { createDropSchema, generateDropId, isValidDropId } from "./lib/protocol";
import { renderCreatePage, renderDropPage } from "./ui";

export type AppEnv = Env;

const PAGE_CSP =
  "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self' wss: ws:; base-uri 'none'; frame-ancestors 'none'";

export function createApp() {
  const app = new Hono<{ Bindings: AppEnv }>();

  app.use("*", async (c, next) => {
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "no-referrer");
    c.header("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
    c.header("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  });

  app.get("/api/health", (c) => {
    return c.json(
      {
        status: "ok",
        service: "drop",
        host: c.env.PUBLIC_HOST,
      },
      200,
      { "Cache-Control": "no-store" },
    );
  });

  app.get("/app.js", (c) => {
    return c.text(CLIENT_JS, 200, {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    });
  });

  app.get("/", (c) => {
    return c.html(renderCreatePage(), 200, {
      "Content-Security-Policy": PAGE_CSP,
      "Cache-Control": "no-store",
    });
  });

  app.get("/d/:id", (c) => {
    const id = c.req.param("id");
    if (!isValidDropId(id)) {
      return c.text("Invalid drop ID", 400);
    }
    return c.html(renderDropPage(id), 200, {
      "Content-Security-Policy": PAGE_CSP,
      "Cache-Control": "no-store",
    });
  });

  app.post("/api/drops", async (c) => {
    const clientIp = c.req.header("CF-Connecting-IP") ?? "unknown";
    if (c.env.DROP_LIMITER) {
      const { success } = await c.env.DROP_LIMITER.limit({ key: `create:${clientIp}` });
      if (!success) {
        return c.json({ error: "Too many drops created. Wait a minute and try again." }, 429);
      }
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: "Invalid JSON body" }, 400);
    }

    const parsed = createDropSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json({ error: "Invalid encrypted drop payload", issues: parsed.error.issues }, 400);
    }

    const id = generateDropId();
    const stub = c.env.DROP_ROOM.getByName(id);
    const created = await stub.createDrop(parsed.data);

    return c.json(
      {
        id,
        ...created,
      },
      201,
      { "Cache-Control": "no-store" },
    );
  });

  app.get("/api/drops/:id/meta", async (c) => {
    const id = c.req.param("id");
    if (!isValidDropId(id)) return c.json({ error: "Invalid drop ID" }, 400);

    const stub = c.env.DROP_ROOM.getByName(id);
    const meta = await stub.getMetadata();
    return c.json(meta, 200, { "Cache-Control": "no-store" });
  });

  app.post("/api/drops/:id/read", async (c) => {
    const id = c.req.param("id");
    if (!isValidDropId(id)) return c.json({ error: "Invalid drop ID" }, 400);

    const stub = c.env.DROP_ROOM.getByName(id);
    const payload = await stub.readDrop();
    if (!payload) {
      return c.json({ error: "Drop not found or expired" }, 404);
    }
    return c.json(payload, 200, { "Cache-Control": "no-store" });
  });

  app.delete("/api/drops/:id", async (c) => {
    const id = c.req.param("id");
    if (!isValidDropId(id)) return c.json({ error: "Invalid drop ID" }, 400);

    const stub = c.env.DROP_ROOM.getByName(id);
    const deleted = await stub.deleteDrop();
    return c.json({ deleted }, 200, { "Cache-Control": "no-store" });
  });

  app.get("/api/drops/:id/ws", async (c) => {
    const id = c.req.param("id");
    if (!isValidDropId(id)) return c.json({ error: "Invalid drop ID" }, 400);
    if (c.req.header("Upgrade")?.toLowerCase() !== "websocket") {
      return c.json({ error: "Expected WebSocket upgrade" }, 426);
    }

    const stub = c.env.DROP_ROOM.getByName(id);
    return stub.fetch(c.req.raw);
  });

  app.all("/api/*", (c) => c.json({ error: "API route not found" }, 404));
  app.all("*", (c) => c.text("Not found", 404));

  app.onError((err, c) => {
    console.error(
      JSON.stringify({
        message: "unhandled drop worker error",
        path: new URL(c.req.url).pathname,
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return c.json({ error: "Internal server error" }, 500);
  });

  return app;
}
