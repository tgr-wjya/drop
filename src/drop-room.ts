import { DurableObject } from "cloudflare:workers";
import {
  type CreateDropInput,
  type DropMetadata,
  type DropPayload,
  wsUpdateSchema,
} from "./lib/protocol";

type DropRow = {
  ciphertext: string;
  iv: string;
  burn_after_read: number;
  live_sync: number;
  rev: number;
  created_at: number;
  expires_at: number;
};

export class DropRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS drop_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          ciphertext TEXT NOT NULL,
          iv TEXT NOT NULL,
          burn_after_read INTEGER NOT NULL,
          live_sync INTEGER NOT NULL,
          rev INTEGER NOT NULL DEFAULT 1,
          created_at INTEGER NOT NULL,
          expires_at INTEGER NOT NULL
        )
      `);
    });
  }

  private loadActiveRow(): DropRow | null {
    const rows = this.ctx.storage.sql
      .exec<DropRow>(
        "SELECT ciphertext, iv, burn_after_read, live_sync, rev, created_at, expires_at FROM drop_state WHERE id = 1",
      )
      .toArray();
    const row = rows[0];
    if (!row) return null;
    if (Date.now() >= row.expires_at) {
      this.wipeState("expired");
      return null;
    }
    return row;
  }

  private wipeState(reason: "expired" | "deleted"): void {
    this.ctx.storage.sql.exec("DELETE FROM drop_state");
    const msg = JSON.stringify({ type: reason });
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(msg);
        ws.close(1000, reason);
      } catch {
        // Ignore already-closed sockets
      }
    }
  }

  private broadcastPeers(): void {
    const sockets = this.ctx.getWebSockets();
    const msg = JSON.stringify({ type: "peers", peers: sockets.length });
    for (const ws of sockets) {
      try {
        ws.send(msg);
      } catch {
        // Ignore broken sockets
      }
    }
  }

  async createDrop(
    input: CreateDropInput,
  ): Promise<{ expiresAt: number; burnAfterRead: boolean; liveSync: boolean }> {
    const now = Date.now();
    const expiresAt = now + input.ttlSeconds * 1000;
    // Live scratchpads cannot burn on first read because multiple devices connect to them
    const liveSync = input.liveSync;
    const burnAfterRead = liveSync ? false : input.burnAfterRead;

    this.ctx.storage.sql.exec(
      `INSERT OR REPLACE INTO drop_state
        (id, ciphertext, iv, burn_after_read, live_sync, rev, created_at, expires_at)
       VALUES (1, ?, ?, ?, ?, 1, ?, ?)`,
      input.ciphertext,
      input.iv,
      burnAfterRead ? 1 : 0,
      liveSync ? 1 : 0,
      now,
      expiresAt,
    );

    await this.ctx.storage.setAlarm(expiresAt);

    return { expiresAt, burnAfterRead, liveSync };
  }

  async getMetadata(): Promise<DropMetadata> {
    const row = this.loadActiveRow();
    if (!row) {
      return {
        exists: false,
        burnAfterRead: false,
        liveSync: false,
        expiresAt: 0,
        rev: 0,
        peers: 0,
      };
    }

    return {
      exists: true,
      burnAfterRead: row.burn_after_read === 1,
      liveSync: row.live_sync === 1,
      expiresAt: row.expires_at,
      rev: row.rev,
      peers: this.ctx.getWebSockets().length,
    };
  }

  async readDrop(): Promise<DropPayload | null> {
    const row = this.loadActiveRow();
    if (!row) return null;

    const burnAfterRead = row.burn_after_read === 1;
    const payload: DropPayload = {
      ciphertext: row.ciphertext,
      iv: row.iv,
      burnAfterRead,
      liveSync: row.live_sync === 1,
      expiresAt: row.expires_at,
      rev: row.rev,
      peers: this.ctx.getWebSockets().length,
      burned: burnAfterRead,
    };

    if (burnAfterRead) {
      this.ctx.storage.sql.exec("DELETE FROM drop_state");
      await this.ctx.storage.deleteAlarm();
    }

    return payload;
  }

  async deleteDrop(): Promise<boolean> {
    const existed = this.loadActiveRow() !== null;
    this.wipeState("deleted");
    await this.ctx.storage.deleteAlarm();
    return existed;
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected WebSocket upgrade", { status: 426 });
    }

    const row = this.loadActiveRow();
    if (!row) {
      return new Response("Drop not found or expired", { status: 404 });
    }
    if (row.live_sync !== 1) {
      return new Response("Live sync is not enabled for this drop", { status: 400 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server);

    const peers = this.ctx.getWebSockets().length;
    server.send(
      JSON.stringify({
        type: "snapshot",
        ciphertext: row.ciphertext,
        iv: row.iv,
        rev: row.rev,
        expiresAt: row.expires_at,
        peers,
      }),
    );

    // Notify existing peers about the new device count
    const peerMsg = JSON.stringify({ type: "peers", peers });
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === server) continue;
      try {
        ws.send(peerMsg);
      } catch {
        // Ignore broken sockets
      }
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== "string" || message.length > 102_400) {
      ws.send(JSON.stringify({ type: "error", message: "Message too large or invalid" }));
      return;
    }

    const row = this.loadActiveRow();
    if (row?.live_sync !== 1) {
      ws.send(JSON.stringify({ type: "expired" }));
      ws.close(1000, "expired");
      return;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(message);
    } catch {
      ws.send(JSON.stringify({ type: "error", message: "Malformed JSON" }));
      return;
    }

    const parsed = wsUpdateSchema.safeParse(parsedJson);
    if (!parsed.success) {
      ws.send(JSON.stringify({ type: "error", message: "Invalid encrypted payload" }));
      return;
    }

    const nextRev = row.rev + 1;
    // Persist to SQLite before broadcasting
    this.ctx.storage.sql.exec(
      "UPDATE drop_state SET ciphertext = ?, iv = ?, rev = ? WHERE id = 1",
      parsed.data.ciphertext,
      parsed.data.iv,
      nextRev,
    );

    const sockets = this.ctx.getWebSockets();
    const peers = sockets.length;
    const updateMsg = JSON.stringify({
      type: "update",
      ciphertext: parsed.data.ciphertext,
      iv: parsed.data.iv,
      rev: nextRev,
      peers,
    });
    const ackMsg = JSON.stringify({ type: "ack", rev: nextRev, peers });

    for (const sock of sockets) {
      try {
        sock.send(sock === ws ? ackMsg : updateMsg);
      } catch {
        // Ignore broken sockets
      }
    }
  }

  override async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    try {
      ws.close(code, reason);
    } catch {
      // Already closed
    }
    this.broadcastPeers();
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    try {
      ws.close(1011, "socket error");
    } catch {
      // Already closed
    }
    this.broadcastPeers();
  }

  override async alarm(): Promise<void> {
    this.wipeState("expired");
    await this.ctx.storage.deleteAll();
  }
}
