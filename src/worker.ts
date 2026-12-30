import { type AppEnv, createApp } from "./app";

export { DropRoom } from "./drop-room";

const app = createApp();

export default {
  fetch(request: Request, env: AppEnv, ctx: ExecutionContext): Promise<Response> | Response {
    return app.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<AppEnv>;
