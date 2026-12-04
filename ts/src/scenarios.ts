import type { GreetingApiScenario } from "./libs/greeting-api-client.ts";
import type { UserStoreScenario } from "./libs/user-store.ts";

export type Scenarios = {
  greetingApi: GreetingApiScenario;
  userStore: UserStoreScenario;
};

export const parseScenarios = (failures: string[]): Scenarios => {
  const scenarios: Scenarios = { greetingApi: "ok", userStore: "ok" };
  for (const failure of failures) {
    switch (failure) {
      case "external-timeout":
        scenarios.greetingApi = "timeout";
        break;
      case "external-server-error":
        scenarios.greetingApi = "server-error";
        break;
      case "external-malformed":
        scenarios.greetingApi = "malformed";
        break;
      case "internal-connection-lost":
        scenarios.userStore = "connection-lost";
        break;
      case "internal-corrupt":
        scenarios.userStore = "corrupt";
        break;
    }
  }
  return scenarios;
};
