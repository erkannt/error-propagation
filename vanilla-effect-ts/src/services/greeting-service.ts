import { Context, Effect, Schema } from "effect";
import { UnavailableError, UpstreamError } from "../errors.ts";
import type { GreetingApiClient, GreetingApiFailure } from "../libs/greeting-api-client.ts";

export class GreetingService extends Context.Service<
  GreetingService,
  {
    readonly getGreeting: (
      language: string,
    ) => Effect.Effect<string, UnavailableError | UpstreamError>;
  }
>()("GreetingService") {}

const isGreetingApiFailure = (value: unknown): value is GreetingApiFailure =>
  typeof value === "object" &&
  value !== null &&
  "code" in value &&
  (value.code === "ETIMEDOUT" || value.code === "ECONNREFUSED");

const GreetingBody = Schema.Struct({ greeting: Schema.Trimmed.check(Schema.isNonEmpty()) });

export const makeGreetingService = (client: GreetingApiClient): GreetingService["Service"] => ({
  getGreeting: Effect.fn("GreetingService.getGreeting")(function* (language: string) {
    const response = yield* Effect.tryPromise({
      try: () => client.get(`/greetings/${language}`),
      catch: (reason) => reason,
    }).pipe(
      // Failures we expect become typed errors; anything else is a defect (bug).
      Effect.catch((reason) =>
        isGreetingApiFailure(reason)
          ? Effect.fail(new UnavailableError({ message: "greeting api unreachable", cause: reason }))
          : Effect.die(reason),
      ),
    );

    if (response.status !== 200) {
      return yield* new UpstreamError({
        message: `greeting api responded with status ${response.status}`,
        cause: response.body,
      });
    }

    const body = yield* Schema.decodeUnknownEffect(GreetingBody)(response.body).pipe(
      Effect.mapError(
        (cause) => new UpstreamError({ message: "greeting api returned an invalid body", cause }),
      ),
    );
    return body.greeting;
  }),
});
