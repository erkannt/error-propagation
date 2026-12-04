import { Context, Effect, Schema } from "effect";
import { NotFoundError, UnavailableError, UpstreamError } from "../errors.ts";
import { UserStoreError, type UserStore } from "../libs/user-store.ts";

export class UserService extends Context.Service<
  UserService,
  {
    readonly getDisplayName: (
      userId: string,
    ) => Effect.Effect<string, NotFoundError | UnavailableError | UpstreamError>;
  }
>()("UserService") {}

// The store's own type claims displayName is always a string. We don't trust it.
const UserRecord = Schema.Struct({
  id: Schema.String,
  displayName: Schema.Trimmed.check(Schema.isNonEmpty()),
});

export const makeUserService = (store: UserStore): UserService["Service"] => ({
  getDisplayName: Effect.fn("UserService.getDisplayName")(function* (userId: string) {
    const record = yield* Effect.try({
      try: () => store.findById(userId),
      catch: (error) => error,
    }).pipe(
      // Failures we expect become typed errors; anything else is a defect (bug).
      Effect.catch((error) =>
        error instanceof UserStoreError && error.code === "CONNECTION_LOST"
          ? Effect.fail(new UnavailableError({ message: "user store unavailable", cause: error }))
          : Effect.die(error),
      ),
    );

    if (record === null) {
      return yield* new NotFoundError({ message: `user ${userId} not found` });
    }

    const user = yield* Schema.decodeUnknownEffect(UserRecord)(record).pipe(
      Effect.mapError(
        (cause) => new UpstreamError({ message: "user store returned an invalid record", cause }),
      ),
    );
    return user.displayName;
  }),
});
