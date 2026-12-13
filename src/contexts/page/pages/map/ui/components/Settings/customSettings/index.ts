import { HideFoundLocationsSetting } from "./settings/hideFoundLocations";
import { MassMarkSetting } from "./settings/massMarkEnabled";
import { RememberMapTypeSetting } from "./settings/rememberMapLayout";
import { RememberToggleInteriorsOverlaySetting } from "./settings/rememberToggleInteriorsOverlay";
import { RememberTagFiltersSetting } from "./settings/rememberTagFilters";
import { SwapTileCoordinatesSetting } from "./settings/swapTileCoordinates";
import { RememberCategoryFiltersSetting } from "./settings/rememberCategoryFilters";
import { ShowNotesOnLoadSetting } from "./settings/showNotesOnLoad";

import type { CustomSetting } from "./customSetting";

export * from "./customSetting";

export class CustomSettings {
  public readonly hideFoundLocations = new HideFoundLocationsSetting();
  public readonly massMark = new MassMarkSetting();
  public readonly showNotesOnLoad = new ShowNotesOnLoadSetting();
  public readonly rememberMapType = new RememberMapTypeSetting();
  public readonly rememberToggleInteriorsOverlay =
    new RememberToggleInteriorsOverlaySetting();
  public readonly rememberTagFilters = new RememberTagFiltersSetting();
  public readonly swapTileCoordinates = new SwapTileCoordinatesSetting();
  public readonly rememberCategoryFilters =
    new RememberCategoryFiltersSetting();

  public get all(): CustomSetting[] {
    return Object.values(this);
  }
}
