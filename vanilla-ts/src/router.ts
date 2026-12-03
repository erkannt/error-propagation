import { STATUS_CODES, type IncomingMessage } from "node:http";
import { NotFoundError } from "./errors.ts";
import { WeAreHavingProblemsError, handleHello, type HttpResponse } from "./route-handler.ts";
import type { ViewModelDependencies } from "./viewmodel.ts";

const helloRoute = /^\/hello\/([^/]+)$/;

const statusFor = (error: unknown): number => {
  if (error instanceof NotFoundError) return 404;
  if (error instanceof WeAreHavingProblemsError) return 503;
  return 500;
};

const dispatch = async (
  request: IncomingMessage,
  url: URL,
  resolveDependencies: (url: URL) => ViewModelDependencies,
): Promise<HttpResponse> => {
  const userId = helloRoute.exec(url.pathname)?.[1];
  if (request.method !== "GET" || userId === undefined) {
    throw new NotFoundError(`no route for ${request.method} ${url.pathname}`);
  }
  return handleHello(resolveDependencies(url), userId);
};

export const createRouter =
  (resolveDependencies: (url: URL) => ViewModelDependencies) =>
  async (request: IncomingMessage): Promise<HttpResponse> => {
    const url = new URL(request.url ?? "/", "http://localhost");
    try {
      return await dispatch(request, url, resolveDependencies);
    } catch (error) {
      const status = statusFor(error);
      console.error(`${request.method} ${url.pathname}${url.search} -> ${status}`, error);
      return { status, body: STATUS_CODES[status] ?? "Error" };
    }
  };
