export function publicExperienceEnabled({ dev, flag }) {
  return dev === true && flag === "true";
}
