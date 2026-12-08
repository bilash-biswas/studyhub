import { describe, it, expect } from "vitest";
import {
  isElectronDesktop,
  validateDesktopAuthParams,
} from "../lib/desktop/bridge";
import { DESKTOP_RELEASE_META } from "../lib/constants/site";

describe("desktop bridge helpers", () => {
  it("reports non-desktop in standard test/browser environments", () => {
    expect(isElectronDesktop()).toBe(false);
  });

  it("validates legitimate localhost port and hex CSRF state", () => {
    const validState = "a".repeat(64);
    const res = validateDesktopAuthParams("54321", validState);
    expect(res).toEqual({
      valid: true,
      port: 54321,
      state: validState,
    });
  });

  it("rejects privileged ports, malformed ports, and weak/non-hex states", () => {
    const validState = "b".repeat(64);
    expect(validateDesktopAuthParams("80", validState).valid).toBe(false);
    expect(validateDesktopAuthParams("70000", validState).valid).toBe(false);
    expect(validateDesktopAuthParams("abc", validState).valid).toBe(false);
    expect(validateDesktopAuthParams("54321", "short").valid).toBe(false);
    expect(validateDesktopAuthParams("54321", "z".repeat(64)).valid).toBe(false);
  });

  it("publishes valid HTTPS GitHub Releases metadata for desktop installers", () => {
    expect(DESKTOP_RELEASE_META.latestVersion).toMatch(/^\d+\.\d+\.\d+$/);
    expect(DESKTOP_RELEASE_META.windowsInstallerUrl).toMatch(/^https:\/\/github\.com\//);
    expect(DESKTOP_RELEASE_META.windowsPortableUrl).toMatch(/^https:\/\/github\.com\//);
    expect(DESKTOP_RELEASE_META.macosDmgUrl).toMatch(/^https:\/\/github\.com\//);
    expect(DESKTOP_RELEASE_META.linuxAppImageUrl).toMatch(/^https:\/\/github\.com\//);
  });
});
