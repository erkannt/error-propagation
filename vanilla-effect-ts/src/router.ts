import { type Context, Data, Effect, Layer } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerRespondable, HttpServerResponse } from "effect/http";
import { handleHello } from "./route-handler.ts";
import type { GreetingService } from "./services/greeting-service.ts";
import type { UserService } from "./services/user-service.ts";

export type ViewModelDependencies = Context.Context<GreetingService | UserService>;

export class NoRouteError extends Data.TaggedError("NoRouteError")<{
  readonly message: string;
}> {
  [HttpServerRespondable.symbol]() {
    return Effect.succeed(HttpServerResponse.text("Not Found", { status: 404 }));
  }
}

export const makeRoutes = (resolveDependencies: (url: URL) => ViewModelDependencies) => {
  const ProvideDependencies = HttpRouter.middleware<{
    provides: GreetingService | UserService;
  }>()((httpEffect) =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const url = new URL(request.url, "http://localhost");
      return yield* Effect.provideContext(httpEffect, resolveDependencies(url));
    }),
  );

  const HelloRoute = HttpRouter.add("GET", "/hello/:userId", handleHello).pipe(
    Layer.provide(ProvideDependencies.layer),
  );

  // More specific routes win, so this only matches what nothing else does.
  const CatchAllRoute = HttpRouter.add("*", "*", (request) =>
    Effect.fail(new NoRouteError({ message: `no route for ${request.method} ${request.url}` })),
  );

  return Layer.mergeAll(HelloRoute, CatchAllRoute);
};
