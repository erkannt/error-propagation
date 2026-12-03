import { UnavailableError, UpstreamError } from "./errors.ts";
import { renderHello } from "./renderer.ts";
import { buildHelloViewModel, type ViewModelDependencies } from "./viewmodel.ts";

export type HttpResponse = {
  status: number;
  body: string;
};

export class WeAreHavingProblemsError extends Error {
  override name = "WeAreHavingProblemsError";
}

export const handleHello = async (
  deps: ViewModelDependencies,
  userId: string,
): Promise<HttpResponse> => {
  try {
    const viewModel = await buildHelloViewModel(deps, userId);
    return { status: 200, body: renderHello(viewModel) };
  } catch (error) {
    if (error instanceof UpstreamError || error instanceof UnavailableError) {
      throw new WeAreHavingProblemsError(`cannot render hello page for user ${userId}`, {
        cause: error,
      });
    }
    throw error;
  }
};
