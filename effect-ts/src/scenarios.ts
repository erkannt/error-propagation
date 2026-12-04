import type { GreetingApiScenario } from "./libs/greeting-api-client.ts";
import type { UserStoreScenario } from "./libs/user-store.ts";

export type Scenarios = {
  greetingApi: GreetingApiScenario;
  userStore: UserStoreScenario;
};

const failures: Record<string, Partial<Scenarios>> = {
  "external-timeout": { greetingApi: "timeout" },
  "external-server-error": { greetingApi: "server-error" },
  "external-malformed": { greetingApi: "malformed" },
  "internal-connection-lost": { userStore: "connection-lost" },
  "internal-corrupt": { userStore: "corrupt" },
};

export const parseScenarios = (names: string[]): Scenarios =>
  Object.assign({ greetingApi: "ok", userStore: "ok" }, ...names.map((name) => failures[name]));
