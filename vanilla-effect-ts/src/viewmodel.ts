import { Effect } from "effect";
import { GreetingService } from "./services/greeting-service.ts";
import { UserService } from "./services/user-service.ts";

export type HelloViewModel = {
  greeting: string;
  name: string;
};

export const buildHelloViewModel = Effect.fn("buildHelloViewModel")(function* (userId: string) {
  const greetingService = yield* GreetingService;
  const userService = yield* UserService;
  const viewModel: HelloViewModel = yield* Effect.all(
    { greeting: greetingService.getGreeting("en"), name: userService.getDisplayName(userId) },
    { concurrency: "unbounded" },
  );
  return viewModel;
});
