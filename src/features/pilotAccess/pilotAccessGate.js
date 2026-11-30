export function pilotAccessPreviewEnabled({ dev, accessFlag, catalogFlag, apiFlag }) {
  return dev === true && accessFlag === "true" && catalogFlag === "true" && apiFlag === "true";
}

export function pilotAccessPreviewEnabledForBuild() {
  return pilotAccessPreviewEnabled({
    dev: import.meta.env.DEV,
    accessFlag: import.meta.env.VITE_ENABLE_PILOT_ACCESS_PREVIEW,
    catalogFlag: import.meta.env.VITE_ENABLE_M5_UUID_CATALOG_PREVIEW,
    apiFlag: import.meta.env.VITE_ALLOW_M5_UUID_LOCAL_API,
  });
}
