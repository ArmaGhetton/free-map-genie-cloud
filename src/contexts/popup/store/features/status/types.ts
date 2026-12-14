import backendService from "@/services/backend.service";
import backgroundService from "@/services/background.service";
import pageService from "@/services/page.service";

export interface Services {
  backend: backendService.Instance;
  background: backgroundService.Instance;
  page: pageService.Instance;
}

export const useServices = (): Services =>
  React.useMemo(
    () => ({
      backend: backendService.use(),
      background: backgroundService.use(),
      page: pageService.use(),
    }),
    []
  );
