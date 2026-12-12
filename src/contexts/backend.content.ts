import "@/common/messaging/contexts/port";

import backendService from "@/services/backend.service";
import { backgroundLoggerService } from "@/services/logger.service";

const setupLogger = () => {
  const loggerService = backgroundLoggerService.use();
  logger.setRemoteService(loggerService);

  window.onunhandledrejection = (event) => {
    logger.error("Unhandled promise rejection:", String(event.reason));
  };

  window.onerror = (message, source, lineno, colno, error) => {
    logger.error("Uncaught error:", {
      message,
      source,
      lineno,
      colno,
      error,
    });
  };
};

/**
 * This script provides the backend and storage manager services.
 * For the mapgenie.io domain.
 */

export default defineContentScript({
  matches: ["https://mapgenie.io/*"],
  runAt: "document_start",
  allFrames: true,
  async main() {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("fmgBackend")) return;

    setupLogger();

    // Provide the service before touching the DOM. This frame exists only to
    // host the backend, and the page inside it is the real mapgenie.io site,
    // so its <body> arrives only after the site's CSS, ads and trackers have
    // started loading. Waiting for it used to add seconds to every cold start:
    // the map page asks for its profile and saved progress immediately, and
    // that request had nothing to answer it yet.
    backendService.provide();

    logger.log("Backend content script started.");

    // Stop further loading of this frame
    // This frame is only used to provide backend and storage manager access
    window.stop();
  },
});
