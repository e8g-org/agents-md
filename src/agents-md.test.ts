import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  AgentsMdError,
  generate,
  lintTemplate,
  parseConfig,
  placeholders,
  render,
  section,
} from "./agents-md.ts";

const REPO_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const CLI_PATH = join(REPO_ROOT, "src", "agents-md.ts");
const EXAMPLE_ROOT = join(REPO_ROOT, "example");

function runCli(args: string[], cwd = REPO_ROOT) {
  return spawnSync(process.execPath, [CLI_PATH, ...args], {
    cwd,
    encoding: "utf8",
  });
}

function withTempDir(fn: (dir: string) => void): void {
  const dir = mkdtempSync(join(tmpdir(), "agents-md-test-"));
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("example is in sync", () => {
  const files = generate(EXAMPLE_ROOT, "agents.toml");
  assert.equal(files.length, 2);
  for (const { path, content } of files) {
    assert.equal(readFileSync(join(EXAMPLE_ROOT, path), "utf8"), content);
  }
  const res = runCli(["check", "--root", EXAMPLE_ROOT, "--config", "agents.toml"]);
  assert.equal(res.status, 0);
  assert.match(res.stdout, /instruction files are in sync/);
});

test("render: missing, empty required, and undeclared values fail", () => {
  assert.throws(
    () => render("Hello {{name}}", {}),
    (err) => err instanceof AgentsMdError && /values\.name is missing/.test(err.message),
  );
  assert.throws(
    () => render("Hello {{?opt}}", {}),
    (err) => err instanceof AgentsMdError && /values\.opt is missing/.test(err.message),
  );
  assert.throws(
    () => render("Hello {{name}}", { name: "" }),
    (err) => err instanceof AgentsMdError && /values\.name is required and empty/.test(err.message),
  );
  assert.throws(
    () => render("Hello {{name}}", { name: "   \t" }),
    (err) => err instanceof AgentsMdError && /values\.name is required and empty/.test(err.message),
  );
});

test("render: empty optional value drops a line that holds only it", () => {
  assert.equal(render("before\n{{?note}}\nafter", { note: "" }), "before\nafter");
  assert.equal(render("before\n{{?note}}\nafter", { note: "keep" }), "before\nkeep\nafter");
  assert.equal(render("prefix {{?note}} suffix", { note: "" }), "prefix  suffix");
});

test("generate: undeclared and unused values fail, fragments strip trailing newline", () => {
  withTempDir((dir) => {
    mkdirSync(join(dir, "templates"), { recursive: true });
    mkdirSync(join(dir, "fragments"), { recursive: true });
    writeFileSync(join(dir, "templates", "doc.tmpl"), "Project: {{name}}\n{{body}}\n");
    writeFileSync(join(dir, "fragments", "body.md"), "Line one\nLine two\n");

    writeFileSync(
      join(dir, "unused.toml"),
      [
        'site_terms = ["Acme"]',
        "[[target]]",
        'template = "templates/doc.tmpl"',
        'output = "DOC.md"',
        "[values]",
        'name = "Acme"',
        'extra = "never used"',
        "[fragments]",
        'body = "fragments/body.md"',
      ].join("\n"),
    );
    assert.throws(
      () => generate(dir, "unused.toml"),
      (err) => err instanceof AgentsMdError && /unknown values: extra/.test(err.message),
    );

    writeFileSync(
      join(dir, "undeclared.toml"),
      [
        'site_terms = ["Acme"]',
        "[[target]]",
        'template = "templates/doc.tmpl"',
        'output = "DOC.md"',
        "[fragments]",
        'body = "fragments/body.md"',
      ].join("\n"),
    );
    assert.throws(
      () => generate(dir, "undeclared.toml"),
      (err) => err instanceof AgentsMdError && /values\.name is missing/.test(err.message),
    );

    writeFileSync(
      join(dir, "valid.toml"),
      [
        'site_terms = ["Acme"]',
        "[[target]]",
        'template = "templates/doc.tmpl"',
        'output = "DOC.md"',
        "[values]",
        'name = "Acme"',
        "[fragments]",
        'body = "fragments/body.md"',
      ].join("\n"),
    );
    const [file] = generate(dir, "valid.toml");
    assert.equal(file.path, "DOC.md");
    assert.equal(file.content, "Project: Acme\nLine one\nLine two\n");
  });
});

test("lintTemplate: whole-word site terms, patterns, and allow", () => {
  const termErrors = lintTemplate("Deploy to kestrel now.", { site_terms: ["Kestrel"] });
  assert.equal(termErrors.length, 1);
  assert.match(termErrors[0], /site term "Kestrel"/);

  // Substrings inside larger words and placeholder names are not flagged.
  assert.deepEqual(
    lintTemplate("Use kestrellike tooling and {{kestrel}}.", { site_terms: ["Kestrel"] }),
    [],
  );

  const patternErrors = lintTemplate("Track with KES-42.", {
    site_terms: ["Kestrel"],
    site_patterns: ["KES-[0-9]+"],
  });
  assert.equal(patternErrors.length, 1);
  assert.match(patternErrors[0], /site pattern KES-\[0-9\]\+/);
  assert.deepEqual(
    lintTemplate("Track with K-42.", {
      site_terms: ["Kestrel"],
      site_patterns: ["KES-[0-9]+"],
    }),
    [],
  );

  assert.deepEqual(
    lintTemplate(
      "Run kctl during setup.",
      { site_terms: ["Kestrel", "kctl"] },
      { allow: ["kctl"] },
    ),
    [],
  );
  const partialAllow = lintTemplate(
    "Run kctl against Kestrel.",
    { site_terms: ["Kestrel", "kctl"] },
    { allow: ["kctl"] },
  );
  assert.equal(partialAllow.length, 1);
  assert.match(partialAllow[0], /site term "Kestrel"/);
});

test("lintTemplate: optional value refused in guarded section and strict target", () => {
  const tmpl = [
    "{{?before}}",
    '<a id="security"></a>',
    "Always require {{auth}}.",
    "{{?bypass}}",
    '<a id="notes"></a>',
    "{{?after}}",
  ].join("\n");

  const guardedErrors = lintTemplate(tmpl, {
    site_terms: ["Kestrel"],
    guarded_sections: ["security"],
  });
  assert.equal(guardedErrors.length, 1);
  assert.match(guardedErrors[0], /optional value "bypass" in a guarded section/);

  assert.deepEqual(
    lintTemplate('<a id="security"></a>\nAlways require {{auth}}.', {
      site_terms: ["Kestrel"],
      guarded_sections: ["security"],
    }),
    [],
  );

  const strictErrors = lintTemplate(
    "Rule: {{?maybe}}",
    { site_terms: ["Kestrel"] },
    { strict: true },
  );
  assert.equal(strictErrors.length, 1);
  assert.match(strictErrors[0], /optional value "maybe" in a strict target/);

  assert.equal(section("no anchors here", "security"), "");
  assert.deepEqual(placeholders("{{req}} {{?opt}}"), [
    { key: "req", optional: false },
    { key: "opt", optional: true },
  ]);
});

test("parseConfig: refuses same key in values and fragments", () => {
  const toml = [
    'site_terms = ["Acme"]',
    "[[target]]",
    'template = "t.tmpl"',
    'output = "out.md"',
    "[values]",
    'shared = "inline"',
    "[fragments]",
    'shared = "frag.md"',
  ].join("\n");
  assert.throws(
    () => parseConfig(toml),
    (err) =>
      err instanceof AgentsMdError && /both a value and a fragment: shared/.test(err.message),
  );
});

test("parseConfig: refuses duplicate keys and tables with file name and line", () => {
  const dupKey = [
    'site_terms = ["Acme"]',
    "[[target]]",
    'template = "t.tmpl"',
    'output = "out.md"',
    "[values]",
    'name = "first"',
    'name = "second"',
  ].join("\n");
  assert.throws(
    () => parseConfig(dupKey, "agents.toml"),
    (err) => err instanceof AgentsMdError && /agents\.toml:7:/.test(err.message),
  );
  assert.throws(
    () => parseConfig(dupKey),
    (err) => err instanceof AgentsMdError && /:7:/.test(err.message),
  );

  const dupTable = [
    'site_terms = ["Acme"]',
    "[[target]]",
    'template = "t.tmpl"',
    'output = "out.md"',
    "[values]",
    'a = "1"',
    "[values]",
    'b = "2"',
  ].join("\n");
  assert.throws(
    () => parseConfig(dupTable, "custom.toml"),
    (err) => err instanceof AgentsMdError && /custom\.toml:7:/.test(err.message),
  );
});

test("parseConfig: reads multi-line literal values without stray quotes", () => {
  const toml = [
    'site_terms = ["Acme"]',
    "[[target]]",
    'template = "t.tmpl"',
    'output = "out.md"',
    "[values]",
    "single = '''hello world'''",
    "multi = '''",
    "line one",
    "line 'two'",
    "'''",
  ].join("\n");
  const config = parseConfig(toml, "agents.toml");
  assert.equal(config.values.single, "hello world");
  assert.equal(config.values.multi, "line one\nline 'two'\n");
});

test("parseConfig: rejects non-string TOML values like dates and numbers", () => {
  const base = ['site_terms = ["Acme"]', "[[target]]", 'template = "t.tmpl"', 'output = "out.md"'];

  assert.throws(
    () => parseConfig([...base, "[values]", "when = 2026-01-01"].join("\n")),
    (err) => err instanceof AgentsMdError && /values\.when must be a string/.test(err.message),
  );
  assert.throws(
    () => parseConfig([...base, "[values]", "count = 42"].join("\n")),
    (err) => err instanceof AgentsMdError && /values\.count must be a string/.test(err.message),
  );
  assert.throws(
    () => parseConfig([...base, "[fragments]", "when = 2026-01-01"].join("\n")),
    (err) => err instanceof AgentsMdError && /fragments\.when must be a string/.test(err.message),
  );
  assert.throws(
    () => parseConfig(["values = 2026-01-01", ...base].join("\n")),
    (err) => err instanceof AgentsMdError && /"values" must be a table/.test(err.message),
  );
  assert.throws(
    () => parseConfig(['values = ["a"]', ...base].join("\n")),
    (err) => err instanceof AgentsMdError && /"values" must be a table/.test(err.message),
  );
  assert.throws(
    () =>
      parseConfig(
        [
          "site_terms = [2026-01-01]",
          "[[target]]",
          'template = "t.tmpl"',
          'output = "out.md"',
        ].join("\n"),
      ),
    (err) =>
      err instanceof AgentsMdError &&
      /"site_terms" must be a list of non-empty strings/.test(err.message),
  );
  assert.throws(
    () =>
      parseConfig(
        ["site_terms = [42]", "[[target]]", 'template = "t.tmpl"', 'output = "out.md"'].join("\n"),
      ),
    (err) =>
      err instanceof AgentsMdError &&
      /"site_terms" must be a list of non-empty strings/.test(err.message),
  );
  assert.throws(
    () =>
      parseConfig(
        ['site_terms = ["Acme"]', "[[target]]", "template = 2026-01-01", 'output = "out.md"'].join(
          "\n",
        ),
      ),
    (err) => err instanceof AgentsMdError && /a target needs template and output/.test(err.message),
  );
});

test("CLI: exit codes 0, 1, 2 and check after manual edit", () => {
  const helpLong = runCli(["--help"]);
  assert.equal(helpLong.status, 0);
  assert.match(helpLong.stdout, /Usage:/);

  const helpShort = runCli(["-h"]);
  assert.equal(helpShort.status, 0);
  assert.match(helpShort.stdout, /Usage:/);

  for (const badArgs of [[], ["unknown"], ["check", "--config"], ["check", "--bogus", "x"]]) {
    const res = runCli(badArgs);
    assert.equal(res.status, 2);
    assert.match(res.stderr, /Usage:/);
  }

  withTempDir((dir) => {
    mkdirSync(join(dir, "templates"), { recursive: true });
    writeFileSync(join(dir, "templates", "AGENTS.md.tmpl"), "# {{project}}\n{{?note}}\n");
    writeFileSync(
      join(dir, "agents.toml"),
      [
        'site_terms = ["Acme"]',
        "[[target]]",
        'template = "templates/AGENTS.md.tmpl"',
        'output = "AGENTS.md"',
        "[values]",
        'project = "Acme"',
        'note = ""',
      ].join("\n"),
    );

    const regen = runCli(["regen", "--root", dir, "--config", "agents.toml"]);
    assert.equal(regen.status, 0);
    assert.match(regen.stdout, /generated: AGENTS\.md/);
    assert.equal(readFileSync(join(dir, "AGENTS.md"), "utf8"), "# Acme\n");

    const checkOk = runCli(["check", "--root", dir, "--config", "agents.toml"]);
    assert.equal(checkOk.status, 0);
    assert.match(checkOk.stdout, /instruction files are in sync/);

    writeFileSync(join(dir, "AGENTS.md"), "# Acme\nmanual edit\n");
    const checkDrift = runCli(["check", "--root", dir, "--config", "agents.toml"]);
    assert.equal(checkDrift.status, 1);
    assert.match(checkDrift.stderr, /AGENTS\.md differs from its template/);

    writeFileSync(join(dir, "agents.toml"), "site_terms = []\n");
    const checkInvalid = runCli(["check", "--root", dir, "--config", "agents.toml"]);
    assert.equal(checkInvalid.status, 1);
    assert.match(checkInvalid.stderr, /site_terms/);

    writeFileSync(
      join(dir, "dup.toml"),
      [
        'site_terms = ["Acme"]',
        "[[target]]",
        'template = "templates/AGENTS.md.tmpl"',
        'output = "AGENTS.md"',
        "[values]",
        'project = "Acme"',
        'project = "Duplicate"',
      ].join("\n"),
    );
    assert.throws(
      () => generate(dir, "dup.toml"),
      (err) => err instanceof AgentsMdError && /dup\.toml:7:/.test(err.message),
    );
    const checkDup = runCli(["check", "--root", dir, "--config", "dup.toml"]);
    assert.equal(checkDup.status, 1);
    assert.match(checkDup.stderr, /dup\.toml:7:/);
  });
});
