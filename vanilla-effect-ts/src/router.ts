import { type Context, Effect, Layer, pipe } from "effect";
import { HttpRouter, HttpServerRequest } from "effect/http";
import { NotFound } from "./http-errors.ts";
import { handleHello } from "./route-handler.ts";
import type { GreetingService } from "./services/greeting-service.ts";
import type { UserService } from "./services/user-service.ts";

export type ViewModelDependencies = Context.Context<GreetingService | UserService>;

export const makeRoutes = (resolveDependencies: (url: URL) => ViewModelDependencies) => {
  const ProvideDependencies = HttpRouter.middleware<{
    provides: GreetingService | UserService;
  }>()((httpEffect) =>
    pipe(
      HttpServerRequest.HttpServerRequest,
      Effect.map((request) => resolveDependencies(new URL(request.url, "http://localhost"))),
      Effect.flatMap((dependencies) => Effect.provideContext(httpEffect, dependencies)),
    ),
  );

  return Layer.mergeAll(
    pipe(
      HttpRouter.add("GET", "/hello/:userId", handleHello),
      Layer.provide(ProvideDependencies.layer),
    ),
    // More specific routes win, so this only matches what nothing else does.
    HttpRouter.add("*", "*", noRoute),
  );
};

const noRoute = (request: HttpServerRequest.HttpServerRequest) =>
  Effect.fail(new NotFound({ message: `no route for ${request.method} ${request.url}` }));
