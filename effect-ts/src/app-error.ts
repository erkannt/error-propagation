import { Data, Effect } from "effect";
import { HttpServerRespondable, HttpServerResponse } from "effect/http";

type ErrorData = Record<string, unknown>;

// Effect's logger prints only the message of each error in the cause chain, so
// structured data goes into it as logfmt: grep-able, and still a field on the error.
export const withData = (message: string, data: ErrorData | undefined) =>
  data === undefined
    ? message
    : [message, ...Object.entries(data).map(([key, value]) => `${key}=${JSON.stringify(value)}`)].join(" ");

// The one error type for failures no code branches on. It carries context for
// humans (message), structured data for log queries (data) and the upstream
// error (cause). Branching code gets a sentinel instead, e.g. UserNotFound.
export class AppError extends Data.TaggedError("AppError")<{
  readonly message: string;
  readonly data?: ErrorData;
  readonly cause?: unknown;
}> {
  constructor(props: { message: string; data?: ErrorData; cause?: unknown }) {
    super({ ...props, message: withData(props.message, props.data) });
  }

  // Turn any upstream failure into an AppError, e.g. as the `catch` of Effect.try.
  static wrap =
    (message: string, data?: ErrorData) =>
    (cause: unknown): AppError =>
      new AppError({ message, data, cause });

  // Like anyhow's .context(): wrap whatever failed, hiding its type from callers.
  static context =
    (message: string, data?: ErrorData) =>
    <A, E, R>(self: Effect.Effect<A, E, R>): Effect.Effect<A, AppError, R> =>
      Effect.mapError(self, AppError.wrap(message, data));

  // Like anyhow's bail!(): raise a new failure without defining a type for it.
  static fail = (message: string, data?: ErrorData) =>
    Effect.fail(new AppError({ message, data }));

  // Nothing branched on it, so at the HTTP edge it can only be a 500.
  [HttpServerRespondable.symbol]() {
    return Effect.succeed(HttpServerResponse.text("Internal Server Error", { status: 500 }));
  }
}
