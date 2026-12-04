import { UnavailableError, UpstreamError } from "../errors.ts";
import type {
  GreetingApiClient,
  GreetingApiFailure,
  GreetingApiResponse,
} from "../libs/greeting-api-client.ts";

export type GreetingService = {
  getGreeting(language: string): Promise<string>;
};

const isGreetingApiFailure = (value: unknown): value is GreetingApiFailure =>
  typeof value === "object" &&
  value !== null &&
  "code" in value &&
  (value.code === "ETIMEDOUT" || value.code === "ECONNREFUSED");

const isGreetingBody = (body: unknown): body is { greeting: string } =>
  typeof body === "object" &&
  body !== null &&
  "greeting" in body &&
  typeof body.greeting === "string";

export const createGreetingService = (client: GreetingApiClient): GreetingService => ({
  async getGreeting(language) {
    let response: GreetingApiResponse;
    try {
      response = await client.get(`/greetings/${language}`);
    } catch (reason) {
      if (isGreetingApiFailure(reason)) {
        throw new UnavailableError("greeting api unreachable", { cause: reason });
      }
      throw reason;
    }

    if (response.status !== 200) {
      throw new UpstreamError(`greeting api responded with status ${response.status}`, {
        cause: response.body,
      });
    }
    if (!isGreetingBody(response.body)) {
      throw new UpstreamError("greeting api returned a malformed body", {
        cause: response.body,
      });
    }
    return response.body.greeting;
  },
});
