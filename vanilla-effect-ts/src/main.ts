import { createServer } from "node:http";
import { NodeHttpServer, NodeRuntime } from "@effect/platform-node";
import { pipe, Context, Layer } from "effect";
import { HttpRouter } from "effect/http";
import { GreetingApiClient } from "./libs/greeting-api-client.ts";
import { UserStore } from "./libs/user-store.ts";
import { makeRoutes, type ViewModelDependencies } from "./router.ts";
import { parseScenarios } from "./scenarios.ts";
import { GreetingService, makeGreetingService } from "./services/greeting-service.ts";
import { UserService, makeUserService } from "./services/user-service.ts";

const resolveDependencies = (url: URL): ViewModelDependencies => {
  const scenarios = parseScenarios(url.searchParams.getAll("fail"));
  return pipe(
    Context.make(GreetingService, makeGreetingService(new GreetingApiClient(scenarios.greetingApi))),
    Context.add(UserService, makeUserService(new UserStore(scenarios.userStore))),
  );
};

pipe(
  makeRoutes(resolveDependencies),
  HttpRouter.serve,
  Layer.provide(NodeHttpServer.layer(createServer, { port: 8080 })),
  Layer.launch,
  NodeRuntime.runMain,
);
