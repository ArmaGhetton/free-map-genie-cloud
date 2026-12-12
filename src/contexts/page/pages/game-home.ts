import { Page } from "./page";

import { fixGameHomeLinks } from "@/common/mapgenie";

import mapgenieService from "@/services/mapgenie.service";

export class GameHomePage extends Page {
  private readonly mapgenie = mapgenieService.use();

  public async unlockProMaps() {
    await fixGameHomeLinks(this.mapgenie);
  }

  public async start() {
    await this.unlockProMaps();
  }

  public async info(): Promise<Record<string, any>> {
    return {
      pageType: "game-home",
      state: "running",
      userId: window.user?.id ?? "not logged in",
      game: window.game?.title ?? null,
      gameId: window.game?.id ?? null,
    };
  }
}
