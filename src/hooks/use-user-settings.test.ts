// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { DEFAULT_USER_SETTINGS, useUserSettings } from "./use-user-settings";

describe("useUserSettings", () => {
  beforeEach(() => useUserSettings.getState().reset());

  it("has tooltips off by default", () => {
    expect(DEFAULT_USER_SETTINGS.tooltipsEnabled).toBe(false);
    expect(useUserSettings.getState().tooltipsEnabled).toBe(false);
  });

  it("goes back to the defaults on reset", () => {
    useUserSettings.getState().set({ tooltipsEnabled: true });
    expect(useUserSettings.getState().tooltipsEnabled).toBe(true);

    useUserSettings.getState().reset();
    expect(useUserSettings.getState().tooltipsEnabled).toBe(false);
  });
});
