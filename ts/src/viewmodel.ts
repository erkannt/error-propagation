import type { GreetingService } from "./services/greeting-service.ts";
import type { UserService } from "./services/user-service.ts";

export type ViewModelDependencies = {
  greetingService: GreetingService;
  userService: UserService;
};

export type HelloViewModel = {
  greeting: string;
  name: string;
};

export const buildHelloViewModel = async (
  deps: ViewModelDependencies,
  userId: string,
): Promise<HelloViewModel> => {
  const [greeting, name] = await Promise.all([
    deps.greetingService.getGreeting("en"),
    deps.userService.getDisplayName(userId),
  ]);
  return { greeting, name };
};
