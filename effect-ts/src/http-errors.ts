import { Data, Effect } from "effect";
import { HttpServerRespondable, HttpServerResponse } from "effect/http";

// Sentinels for the HTTP edge: the server branches on them to pick a response,
// and the router's logger records their cause.

const textResponse = (status: number, body: string) =>
  Effect.succeed(HttpServerResponse.text(body, { status }));

export class BadRequest extends Data.TaggedError("BadRequest")<{
  readonly message: string;
  readonly problems: Readonly<Record<string, string>>;
  readonly cause?: unknown;
}> {
  [HttpServerRespondable.symbol]() {
    const problems = Object.entries(this.problems).map(([field, problem]) => `${field}: ${problem}`);
    return textResponse(400, ["Bad Request", ...problems].join("\n"));
  }
}

export class NotFound extends Data.TaggedError("NotFound")<{
  readonly message: string;
  readonly cause?: unknown;
}> {
  [HttpServerRespondable.symbol]() {
    return textResponse(404, "Not Found");
  }
}
