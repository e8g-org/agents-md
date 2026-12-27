#!/usr/bin/env node
/**
 * Generates the agent instruction files (AGENTS.md, skills) from generic templates and the values
 * of one site.
 *
 *   agents-md regen|check [--config agents.toml] [--root <repository>]
 *
 * Paths of the configuration are relative to the root: the current directory by default.
 *
 * Template syntax, on purpose without conditions:
 *   {{key}}   required value: missing or empty is an error;
 *   {{?key}}  optional value: must be declared, may be empty. A line holding nothing else is
 *             dropped when the value is empty.
 * A value lives in [values] (inline) or in [fragments] (path of a Markdown file, for whole
 * paragraphs; its final newline is ignored). Every target shares them.
 *
 * The `guarded_sections` (the security rules), and every target marked `strict`, accepts required values only: no
 * configuration can blank a rule there.
 *
 * Exit code: 0 ok, 1 out of date or invalid, 2 usage error.
 */
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseToml } from "./toml.ts";

/** Error thrown when configuration, templates, or values are invalid. */
export class AgentsMdError extends Error {}

/** One template-to-output target declared in the configuration. */
export interface Target {
  /** Path to the template file, relative to the repository root. */
  template: string;
  /** Path to the generated output file, relative to the repository root. */
  output: string;
  /** Site terms this template may use: companion tools it documents. */
  allow: string[];
  /** No optional value at all (files made of prohibitions). */
  strict: boolean;
}

/** Parsed site configuration loaded from the TOML file. */
export interface SiteConfig {
  /** Anchors of the sections whose rules no configuration may blank. */
  guarded_sections: string[];
  /** Words that belong to the site and must never appear in a template. */
  site_terms: string[];
  /** Same, as regular expressions (task ids, dates). */
  site_patterns: string[];
  /** Template targets to render and check. */
  targets: Target[];
  /** Inline key-value pairs shared across all targets. */
  values: Record<string, string>;
  /** Map of value keys to Markdown fragment file paths. */
  fragments: Record<string, string>;
}

const PLACEHOLDER = /\{\{(\??)([a-z][a-z0-9_]*)\}\}/g;

function isTable(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === null || proto === Object.prototype;
}

function stringList(raw: Record<string, unknown>, key: string): string[] {
  const list = raw[key] ?? [];
  if (!Array.isArray(list) || !list.every((t) => typeof t === "string" && t !== "")) {
    throw new AgentsMdError(`config: "${key}" must be a list of non-empty strings`);
  }
  return list;
}

function stringTable(raw: Record<string, unknown>, key: string): Record<string, string> {
  const table = raw[key] ?? {};
  if (!isTable(table)) throw new AgentsMdError(`config: "${key}" must be a table`);
  const entries: [string, string][] = [];
  for (const [name, value] of Object.entries(table)) {
    if (typeof value !== "string")
      throw new AgentsMdError(`config: ${key}.${name} must be a string`);
    entries.push([name, value]);
  }
  return Object.fromEntries(entries);
}

/** Parse and validate a TOML configuration string into a SiteConfig. */
export function parseConfig(text: string, source?: string): SiteConfig {
  let raw: Record<string, unknown>;
  try {
    raw = parseToml(text, source);
  } catch (err) {
    throw new AgentsMdError(err instanceof Error ? err.message : String(err), { cause: err });
  }
  const site_terms = stringList(raw, "site_terms");
  if (site_terms.length === 0) throw new AgentsMdError('config: "site_terms" must not be empty');
  if (!Array.isArray(raw.target) || raw.target.length === 0)
    throw new AgentsMdError("config: no [[target]]");
  const targets = raw.target.map((t) => {
    if (!isTable(t) || typeof t.template !== "string" || typeof t.output !== "string") {
      throw new AgentsMdError("config: a target needs template and output");
    }
    return {
      template: t.template,
      output: t.output,
      allow: stringList(t, "allow"),
      strict: t.strict === true,
    };
  });
  const values = stringTable(raw, "values");
  const fragments = stringTable(raw, "fragments");
  const twice = Object.keys(fragments).filter((k) => Object.hasOwn(values, k));
  if (twice.length > 0)
    throw new AgentsMdError(`config: both a value and a fragment: ${twice.join(", ")}`);
  return {
    guarded_sections: stringList(raw, "guarded_sections"),
    site_terms,
    site_patterns: stringList(raw, "site_patterns"),
    targets,
    values,
    fragments,
  };
}

/** Extract all required and optional placeholders from a template string. */
export function placeholders(template: string): { key: string; optional: boolean }[] {
  return [...template.matchAll(PLACEHOLDER)].map((m) => ({ key: m[2], optional: m[1] === "?" }));
}

/** One section, from its anchor to the next one; empty when the text does not have it. */
export function section(text: string, anchor: string): string {
  const tag = `<a id="${anchor}"></a>`;
  const start = text.indexOf(tag);
  if (start < 0) return "";
  const end = text.indexOf("<a id=", start + tag.length);
  return text.slice(start, end < 0 ? undefined : end);
}

/** Problems of a template on its own: site words, optional values where a rule must stay. */
export function lintTemplate(
  template: string,
  config: Pick<SiteConfig, "site_terms"> &
    Partial<Pick<SiteConfig, "site_patterns" | "guarded_sections">>,
  target: Partial<Target> = {},
): string[] {
  const errors: string[] = [];
  const bare = template.replace(PLACEHOLDER, "");
  const allowed = new Set(target.allow ?? []);
  for (const term of config.site_terms) {
    if (allowed.has(term)) continue;
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "iu").exec(bare);
    if (m)
      errors.push(
        `site term "${term}": …${bare.slice(Math.max(0, m.index - 30), m.index + 30).replace(/\n/g, " ")}…`,
      );
  }
  for (const pattern of config.site_patterns ?? []) {
    const m = new RegExp(pattern, "u").exec(bare);
    if (m) errors.push(`site pattern ${pattern}: "${m[0]}"`);
  }
  const guarded = target.strict
    ? template
    : (config.guarded_sections ?? []).map((a) => section(template, a)).join("");
  for (const p of placeholders(guarded)) {
    if (p.optional)
      errors.push(
        `optional value "${p.key}" ${target.strict ? "in a strict target" : "in a guarded section"}`,
      );
  }
  return errors;
}

/** Substitute placeholders in a template using the provided values map. */
export function render(template: string, values: Record<string, string>): string {
  const lines: string[] = [];
  for (const line of template.split("\n")) {
    const alone = /^\{\{\?([a-z][a-z0-9_]*)\}\}$/.exec(line);
    const out = line.replace(PLACEHOLDER, (_m, optional: string, key: string) => {
      if (!Object.hasOwn(values, key)) throw new AgentsMdError(`values.${key} is missing`);
      const value = values[key];
      if (optional === "" && value.trim() === "")
        throw new AgentsMdError(`values.${key} is required and empty`);
      return value;
    });
    if (alone && out === "") continue;
    lines.push(out);
  }
  return lines.join("\n");
}

/** Load config, lint templates, and render every target without writing files. */
export function generate(root: string, configPath: string): { path: string; content: string }[] {
  const config = parseConfig(readFileSync(resolve(root, configPath), "utf8"), configPath);
  const values = { ...config.values };
  for (const [key, path] of Object.entries(config.fragments)) {
    values[key] = readFileSync(join(root, path), "utf8").replace(/\n$/, "");
  }
  const used = new Set<string>();
  const errors: string[] = [];
  const files = config.targets.map((target) => {
    const template = readFileSync(join(root, target.template), "utf8");
    errors.push(...lintTemplate(template, config, target).map((e) => `${target.template}: ${e}`));
    for (const p of placeholders(template)) used.add(p.key);
    try {
      return { path: target.output, content: render(template, values) };
    } catch (err) {
      errors.push(`${target.template}: ${err instanceof Error ? err.message : String(err)}`);
      return { path: target.output, content: "" };
    }
  });
  const unused = Object.keys(values).filter((k) => !used.has(k));
  if (unused.length > 0) errors.push(`unknown values: ${unused.join(", ")}`);
  if (errors.length > 0) throw new AgentsMdError(errors.join("\n"));
  return files;
}

const USAGE = [
  "Usage: agents-md regen|check [--config <file>] [--root <repository>]",
  "       agents-md --help|-h",
  "",
  "Commands:",
  "  regen   Generate instruction files from templates and config values",
  "  check   Verify instruction files match templates (exit 1 if stale)",
  "",
  "Options:",
  "  --config <file>      Path to TOML config (default: agents.toml)",
  "  --root <repository>  Repository root directory (default: current directory)",
  "  -h, --help           Show this help message and exit",
].join("\n");

function main(argv: string[]): number {
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(USAGE);
    return 0;
  }
  const [command, ...rest] = argv;
  const options: Record<string, string> = {
    "--config": "agents.toml",
    "--root": process.cwd(),
  };
  let valid = (command === "regen" || command === "check") && rest.length % 2 === 0;
  for (let i = 0; valid && i < rest.length; i += 2) {
    if (Object.hasOwn(options, rest[i])) options[rest[i]] = rest[i + 1];
    else valid = false;
  }
  if (!valid) {
    console.error("Usage: agents-md regen|check [--config <file>] [--root <repository>]");
    return 2;
  }
  const config = options["--config"];
  const root = resolve(options["--root"]);
  try {
    let stale = 0;
    for (const { path, content } of generate(root, config)) {
      const file = join(root, path);
      if (command === "regen") {
        writeFileSync(file, content);
        console.log(`generated: ${path}`);
      } else if (readFileSync(file, "utf8") !== content) {
        console.error(
          `${path} differs from its template: edit the template or the values of ${config}, then run "agents-md regen"`,
        );
        stale++;
      }
    }
    if (command === "check" && stale === 0) console.log("instruction files are in sync");
    return stale === 0 ? 0 : 1;
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return 1;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
