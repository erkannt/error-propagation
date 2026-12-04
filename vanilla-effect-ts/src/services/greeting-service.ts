import { Context, Effect, pipe, Schema } from "effect";
import { AppError } from "../app-error.ts";
import type { GreetingApiClient, GreetingApiResponse } from "../libs/greeting-api-client.ts";

// No caller branches on how fetching a greeting fails, so there is no sentinel.
export class GreetingService extends Context.Service<
  GreetingService,
  { readonly getGreeting: (language: string) => Effect.Effect<string, AppError> }
>()("GreetingService") {}

export const makeGreetingService = (client: GreetingApiClient): GreetingService["Service"] => ({
  getGreeting: Effect.fn("GreetingService.getGreeting")(function* (language: string) {
    const path = `/greetings/${language}`;
    return yield* pipe(
      Effect.tryPromise({
        try: () => client.get(path),
        catch: AppError.wrap("greeting api request failed", { path }),
      }),
      Effect.filterOrFail(isOk, unexpectedStatus(path)),
      Effect.flatMap(decodeGreeting(path)),
    );
  }),
});

const isOk = (response: GreetingApiResponse) => response.status === 200;

const unexpectedStatus = (path: string) => (response: GreetingApiResponse) =>
  new AppError({
    message: "greeting api responded with unexpected status",
    data: { path, status: response.status, body: response.body },
  });

const GreetingBody = Schema.Struct({ greeting: Schema.Trimmed.check(Schema.isNonEmpty()) });

const decodeGreeting = (path: string) => (response: GreetingApiResponse) =>
  pipe(
    response.body,
    Schema.decodeUnknownEffect(GreetingBody),
    Effect.map(({ greeting }) => greeting),
    AppError.context("greeting api returned an invalid body", { path }),
  );
