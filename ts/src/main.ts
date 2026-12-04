import { createServer } from "node:http";
import { GreetingApiClient } from "./libs/greeting-api-client.ts";
import { UserStore } from "./libs/user-store.ts";
import { createRouter } from "./router.ts";
import { parseScenarios } from "./scenarios.ts";
import { createGreetingService } from "./services/greeting-service.ts";
import { createUserService } from "./services/user-service.ts";
import type { ViewModelDependencies } from "./viewmodel.ts";

const resolveDependencies = (url: URL): ViewModelDependencies => {
  const scenarios = parseScenarios(url.searchParams.getAll("fail"));
  return {
    greetingService: createGreetingService(new GreetingApiClient(scenarios.greetingApi)),
    userService: createUserService(new UserStore(scenarios.userStore)),
  };
};

const route = createRouter(resolveDependencies);

createServer(async (request, response) => {
  const { status, body } = await route(request);
  response.writeHead(status, { "content-type": "text/plain; charset=utf-8" }).end(body);
}).listen(8080, () => {
  console.log("listening on http://localhost:8080");
});
