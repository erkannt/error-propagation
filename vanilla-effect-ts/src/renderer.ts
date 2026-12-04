import type { HelloViewModel } from "./viewmodel.ts";

export const renderHello = (viewModel: HelloViewModel): string =>
  `${viewModel.greeting} ${viewModel.name}`;
