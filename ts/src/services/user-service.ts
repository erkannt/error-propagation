import { NotFoundError, UnavailableError } from "../errors.ts";
import { UserStoreError, type UserRecord, type UserStore } from "../libs/user-store.ts";

export type UserService = {
  getDisplayName(userId: string): Promise<string>;
};

export const createUserService = (store: UserStore): UserService => ({
  async getDisplayName(userId) {
    let record: UserRecord | null;
    try {
      record = store.findById(userId);
    } catch (error) {
      if (error instanceof UserStoreError && error.code === "CONNECTION_LOST") {
        throw new UnavailableError("user store unavailable", { cause: error });
      }
      throw error;
    }

    if (record === null) {
      throw new NotFoundError(`user ${userId} not found`);
    }
    return record.displayName.trim();
  },
});
