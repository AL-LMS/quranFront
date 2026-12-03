import {
  getRealMvpAdminPreviewState,
  isRealMvpAdminPreviewPath,
  realMvpAdminPreviewEnabled,
} from "./realMvpAdminPreviewGate";

describe("real MVP administration preview route gate", () => {
  it("requires both development mode and the explicit feature flag", () => {
    expect(realMvpAdminPreviewEnabled({ dev: true, flag: "true" })).toBe(true);
    expect(realMvpAdminPreviewEnabled({ dev: false, flag: "true" })).toBe(false);
    expect(realMvpAdminPreviewEnabled({ dev: true, flag: "false" })).toBe(false);
    expect(realMvpAdminPreviewEnabled({ dev: true, flag: undefined })).toBe(false);
  });

  it("suppresses the navbar only on the enabled preview route", () => {
    expect(
      isRealMvpAdminPreviewPath({
        routeEnabled: true,
        pathname: "/__preview/real-mvp-admin",
      })
    ).toBe(true);
    expect(
      isRealMvpAdminPreviewPath({
        routeEnabled: false,
        pathname: "/__preview/real-mvp-admin",
      })
    ).toBe(false);
    expect(
      isRealMvpAdminPreviewPath({ routeEnabled: true, pathname: "/login" })
    ).toBe(false);
  });

  it.each(["loading", "empty", "error", "denied"])(
    "allows the synthetic %s state without enabling other values",
    (state) => {
      expect(getRealMvpAdminPreviewState(`?state=${state}`)).toBe(state);
    }
  );

  it("defaults unknown preview state values to ready", () => {
    expect(getRealMvpAdminPreviewState("?state=anything-else")).toBe("ready");
    expect(getRealMvpAdminPreviewState("")).toBe("ready");
  });
});
