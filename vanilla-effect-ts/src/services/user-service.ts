import { Context, Data, Effect, pipe, Predicate, Schema } from "effect";
import { AppError, withData } from "../app-error.ts";
import type { UserStore } from "../libs/user-store.ts";

// Sentinel: callers branch on a missing user (the hello page answers 404).
export class UserNotFound extends Data.TaggedError("UserNotFound")<{
  readonly userId: string;
}> {
  override readonly message = withData("user not found", { userId: this.userId });
}

// Every other failure is an AppError, so UserStoreError (an implementation
// detail) never becomes part of this interface.
export class UserService extends Context.Service<
  UserService,
  { readonly getDisplayName: (userId: string) => Effect.Effect<string, UserNotFound | AppError> }
>()("UserService") {}

export const makeUserService = (store: UserStore): UserService["Service"] => ({
  getDisplayName: Effect.fn("UserService.getDisplayName")(function* (userId: string) {
    return yield* pipe(
      Effect.try({
        try: () => store.findById(userId),
        catch: AppError.wrap("user store lookup failed", { userId }),
      }),
      Effect.filterOrFail(Predicate.isNotNull, () => new UserNotFound({ userId })),
      Effect.flatMap(decodeDisplayName(userId)),
    );
  }),
});

// The store's own type claims displayName is always a string. We don't trust it.
const UserRecord = Schema.Struct({
  id: Schema.String,
  displayName: Schema.Trimmed.check(Schema.isNonEmpty()),
});

const decodeDisplayName = (userId: string) => (record: unknown) =>
  pipe(
    record,
    Schema.decodeUnknownEffect(UserRecord),
    Effect.map(({ displayName }) => displayName),
    AppError.context("user store returned an invalid record", { userId }),
  );
