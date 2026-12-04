import { Effect, pipe, Schema } from "effect";
import {
  HttpRouter,
  HttpServerResponse,
  type HttpServerRequest,
  type HttpServerRespondable,
} from "effect/http";
import { BadRequest, NotFound } from "./http-errors.ts";
import { renderHello } from "./renderer.ts";
import type { GreetingService } from "./services/greeting-service.ts";
import type { UserService } from "./services/user-service.ts";
import { buildHelloViewModel } from "./viewmodel.ts";

// The error channel only admits Respondable errors. AppError is one (a 500), so
// it passes through untouched; a sentinel that is not handled is a type error.
type RouteHandler = (
  request: HttpServerRequest.HttpServerRequest,
) => Effect.Effect<
  HttpServerResponse.HttpServerResponse,
  HttpServerRespondable.Respondable,
  GreetingService | UserService | HttpRouter.RouteContext
>;

export const handleHello: RouteHandler = Effect.fn("handleHello")(function* () {
  const { userId } = yield* pipe(
    HttpRouter.schemaPathParams(PathParams),
    Effect.mapError(invalidUserId),
  );

  return yield* pipe(
    userId,
    buildHelloViewModel,
    Effect.catchTag("UserNotFound", noHelloPage(userId)),
    Effect.map(renderHello),
    Effect.map(HttpServerResponse.text),
  );
});

const PathParams = Schema.Struct({
  userId: Schema.String.check(Schema.isPattern(/^[a-z0-9-]{1,64}$/)),
});

const invalidUserId = (cause: unknown) =>
  new BadRequest({
    message: "invalid hello request",
    problems: { userId: "must be 1-64 lowercase letters, digits or dashes" },
    cause,
  });

const noHelloPage = (userId: string) => (cause: unknown) =>
  new NotFound({ message: `no hello page for user ${userId}`, cause });
