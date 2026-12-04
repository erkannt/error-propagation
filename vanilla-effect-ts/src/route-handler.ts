import { Data, Effect, Schema } from "effect";
import {
  HttpRouter,
  HttpServerRespondable,
  HttpServerResponse,
  type HttpServerRequest,
} from "effect/http";
import { renderHello } from "./renderer.ts";
import type { GreetingService } from "./services/greeting-service.ts";
import type { UserService } from "./services/user-service.ts";
import { buildHelloViewModel } from "./viewmodel.ts";

// HTTP-facing errors. Each one decides its own response; the server uses it
// when the error reaches the edge, and the router's logger records the cause.

const textResponse = (status: number, body: string) =>
  Effect.succeed(HttpServerResponse.text(body, { status }));

export class BadRequestError extends Data.TaggedError("BadRequestError")<{
  readonly message: string;
  readonly problems: Readonly<Record<string, string>>;
  readonly cause?: unknown;
}> {
  [HttpServerRespondable.symbol]() {
    const problems = Object.entries(this.problems).map(([field, problem]) => `${field}: ${problem}`);
    return textResponse(400, ["Bad Request", ...problems].join("\n"));
  }
}

export class HelloNotFoundError extends Data.TaggedError("HelloNotFoundError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {
  [HttpServerRespondable.symbol]() {
    return textResponse(404, "Not Found");
  }
}

export class WeAreHavingProblemsError extends Data.TaggedError("WeAreHavingProblemsError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {
  [HttpServerRespondable.symbol]() {
    return textResponse(503, "Service Unavailable");
  }
}

const PathParams = Schema.Struct({
  userId: Schema.String.check(Schema.isPattern(/^[a-z0-9-]{1,64}$/)),
});

// The error channel only admits Respondable errors: a domain error that is not
// translated below is a type error, not a silent 500.
type RouteHandler = (
  request: HttpServerRequest.HttpServerRequest,
) => Effect.Effect<
  HttpServerResponse.HttpServerResponse,
  HttpServerRespondable.Respondable,
  GreetingService | UserService | HttpRouter.RouteContext
>;

export const handleHello: RouteHandler = Effect.fn("handleHello")(function*() {
  const { userId } = yield* HttpRouter.schemaPathParams(PathParams).pipe(
    Effect.mapError(
      (cause) =>
        new BadRequestError({
          message: "invalid hello request",
          problems: { userId: "must be 1-64 lowercase letters, digits or dashes" },
          cause,
        }),
    ),
  );

  const weAreHavingProblems = (cause: unknown) =>
    Effect.fail(
      new WeAreHavingProblemsError({ message: `cannot render hello page for user ${userId}`, cause }),
    );

  const viewModel = yield* buildHelloViewModel(userId).pipe(
    Effect.catchTags({
      NotFoundError: (cause) =>
        Effect.fail(new HelloNotFoundError({ message: `no hello page for user ${userId}`, cause })),
      UpstreamError: weAreHavingProblems,
      UnavailableError: weAreHavingProblems,
    }),
  );
  return HttpServerResponse.text(renderHello(viewModel));
});
