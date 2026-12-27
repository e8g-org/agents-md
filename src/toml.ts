/**
 * Thin adapter over smol-toml so TOML parsing and error formatting stay in one place.
 */
import { parse, TomlError } from "smol-toml";

export function parseToml(src: string, source = "config"): Record<string, unknown> {
  const label = source || "config";
  try {
    return parse(src);
  } catch (err) {
    if (err instanceof TomlError) {
      const detail = err.message.split("\n", 1)[0];
      throw new Error(`${label}:${err.line}: ${detail}`, { cause: err });
    }
    throw new Error(`${label}: ${err instanceof Error ? err.message : String(err)}`, {
      cause: err,
    });
  }
}
