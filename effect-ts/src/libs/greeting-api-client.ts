import { setTimeout } from "node:timers/promises";

export type GreetingApiScenario = "ok" | "timeout" | "server-error" | "malformed";

export type GreetingApiResponse = {
  status: number;
  body: unknown;
};

export type GreetingApiFailure = {
  code: "ETIMEDOUT" | "ECONNREFUSED";
  message: string;
};

export class GreetingApiClient {
  readonly #scenario: GreetingApiScenario;

  constructor(scenario: GreetingApiScenario) {
    this.#scenario = scenario;
  }

  async get(path: string): Promise<GreetingApiResponse> {
    await setTimeout(10);
    switch (this.#scenario) {
      case "timeout":
        return Promise.reject({
          code: "ETIMEDOUT",
          message: `request to ${path} timed out after 5000ms`,
        } satisfies GreetingApiFailure);
      case "server-error":
        return { status: 500, body: "Internal Server Error" };
      case "malformed":
        return { status: 200, body: { greting: 42 } };
      case "ok":
        return { status: 200, body: { greeting: "hello" } };
    }
  }
}
