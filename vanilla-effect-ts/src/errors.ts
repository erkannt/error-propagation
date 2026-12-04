import { Data } from "effect";

export class NotFoundError extends Data.TaggedError("NotFoundError")<{
  readonly message: string;
}> { }

export class UpstreamError extends Data.TaggedError("UpstreamError")<{
  readonly message: string;
  readonly cause?: unknown;
}> { }

export class UnavailableError extends Data.TaggedError("UnavailableError")<{
  readonly message: string;
  readonly cause?: unknown;
}> { }
