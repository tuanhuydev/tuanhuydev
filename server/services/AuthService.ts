import { AUTH_URL, SALT_ROUNDS, isProductionEnv } from "@lib/commons/constants/base";
import BaseError from "@lib/commons/errors/BaseError";
import NotFoundError from "@lib/commons/errors/NotFoundError";
import { User } from "@lib/types/user";
import { userRepository } from "@server/repositories/MongoUserRepository";
import bcrypt from "bcrypt";
import { cookies } from "next/headers";
import { v4 as uuidv4 } from "uuid";

export type TokenPayload = {
  accessToken: string;
};

export type SessionTokens = {
  accessToken: string;
  refreshToken?: string;
};

const ACCESS_COOKIE = "jwt";
const REFRESH_COOKIE = "refresh_token";
// Matches the auth server's refresh token lifetime
const SESSION_MAX_AGE_SECONDS = 24 * 60 * 60;
const REFRESH_REUSE_MS = 10_000;

export class AuthService {
  static #instance: AuthService;
  #refreshing = new Map<string, Promise<SessionTokens | null>>();

  static makeInstance() {
    if (AuthService.#instance) {
      return AuthService.#instance;
    }
    return new AuthService();
  }

  issueID() {
    return uuidv4();
  }

  async hashPassword(plainPassword: string): Promise<string> {
    return new Promise((resolve, reject) => {
      bcrypt.hash(plainPassword, SALT_ROUNDS, function (error, hash) {
        if (error) reject(new BaseError(error.message));
        resolve(hash);
      });
    });
  }

  async validateSignIn(email: string, password: string): Promise<User> {
    const user = (await userRepository.findOneByEmail(email)) as User | null;
    if (!user) throw new NotFoundError("Invalid user");

    if (!bcrypt.compareSync(password, user.password)) throw new BaseError("Invalid credential");

    return user;
  }

  async getCurrentUserProfile(): Promise<User | null> {
    try {
      const jwt = (await cookies()).get(ACCESS_COOKIE)?.value;
      const user = jwt ? await this.#verify(jwt) : null;
      if (user) return user;

      // Access tokens are short-lived: trade the refresh token for a new pair and try once more
      const accessToken = await this.#refreshSession();
      return accessToken ? await this.#verify(accessToken) : null;
    } catch (error) {
      console.error(error);
      return null;
    }
  }

  /** Stores the tokens returned by the auth server's sign-in or refresh response. */
  async saveSession(tokens: SessionTokens) {
    const store = await cookies();
    const options = {
      sameSite: "strict",
      httpOnly: true,
      secure: isProductionEnv,
      maxAge: SESSION_MAX_AGE_SECONDS,
    } as const;

    store.set(ACCESS_COOKIE, tokens.accessToken, options);
    if (tokens.refreshToken) store.set(REFRESH_COOKIE, tokens.refreshToken, options);
  }

  async readSession(response: Response): Promise<SessionTokens> {
    const { accessToken } = (await response.json()) as { accessToken: string };
    const refreshToken = response.headers
      .getSetCookie()
      .find((cookie) => cookie.startsWith(`${REFRESH_COOKIE}=`))
      ?.split(";")[0]
      .slice(REFRESH_COOKIE.length + 1);

    return { accessToken, refreshToken };
  }

  async endSession() {
    const store = await cookies();
    const jwt = store.get(ACCESS_COOKIE)?.value;
    if (jwt) {
      // Revoke on the auth server too; signing out locally must work even if it is unreachable
      await fetch(`${AUTH_URL}/auth/sign-out`, {
        method: "POST",
        headers: { Authorization: `Bearer ${jwt}` },
      }).catch((error) => console.error(error));
    }
    store.delete(ACCESS_COOKIE);
    store.delete(REFRESH_COOKIE);
  }

  async #verify(accessToken: string): Promise<User | null> {
    const response = await fetch(`${AUTH_URL}/auth/verify`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!response.ok) return null;

    const { user } = (await response.json()) as { user: { sub: string; email: string } };
    return { id: user.sub, email: user.email } as User;
  }

  async #refreshSession(): Promise<string | null> {
    const refreshToken = (await cookies()).get(REFRESH_COOKIE)?.value;
    if (!refreshToken) return null;

    // Refresh tokens are single-use, so concurrent requests must share one refresh call
    let pending = this.#refreshing.get(refreshToken);
    if (!pending) {
      pending = fetch(`${AUTH_URL}/auth/refresh`, {
        method: "POST",
        headers: { Cookie: `${REFRESH_COOKIE}=${refreshToken}` },
        cache: "no-store",
      })
        .then((response) => (response.ok ? this.readSession(response) : null))
        .finally(() => {
          // Keep the result briefly for requests that were sent with the old cookie
          setTimeout(() => this.#refreshing.delete(refreshToken), REFRESH_REUSE_MS).unref?.();
        });
      this.#refreshing.set(refreshToken, pending);
    }

    const tokens = await pending;
    if (!tokens) return null;

    await this.saveSession(tokens);
    return tokens.accessToken;
  }
}

export const authService = AuthService.makeInstance();
