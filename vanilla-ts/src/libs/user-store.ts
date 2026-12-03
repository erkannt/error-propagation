export type UserStoreScenario = "ok" | "connection-lost" | "corrupt";

export type UserRecord = {
  id: string;
  displayName: string;
};

export class UserStoreError extends Error {
  override name = "UserStoreError";
  readonly code: "CONNECTION_LOST" | "READ_ONLY";

  constructor(code: UserStoreError["code"], message: string) {
    super(message);
    this.code = code;
  }
}

const rows: Record<string, string> = {
  world: JSON.stringify({ id: "world", displayName: "world" }),
};

export class UserStore {
  readonly #scenario: UserStoreScenario;

  constructor(scenario: UserStoreScenario) {
    this.#scenario = scenario;
  }

  findById(id: string): UserRecord | null {
    if (this.#scenario === "connection-lost") {
      throw new UserStoreError("CONNECTION_LOST", "connection to user store lost");
    }
    const row = this.#scenario === "corrupt" ? JSON.stringify({ id }) : rows[id];
    return row === undefined ? null : (JSON.parse(row) as UserRecord);
  }
}
