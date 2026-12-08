// One-shot bootstrap for a new Mac (or a fresh clone): check out the extensions listed in
// setup/extensions.yaml, add the upstream remote, then install dependencies and
// register each extension into Raycast. Safe to re-run.
//
// Requires: deno (runs this script) and node/npm (install & register).
// Lives in setup/: a cone-mode sparse clone only checks out root files, so a fresh clone
// needs `git sparse-checkout add setup` once before this script can run. Every run keeps
// `setup` and `.vscode` in the sparse-checkout list so the script and the shared VS Code
// settings stay visible.
//
// Usage:
//   git clone --sparse -b my-mods-v2 https://github.com/Caffeine19/extensions ExtensionsMods
//   cd ExtensionsMods
//   git sparse-checkout add setup
//   deno run --allow-read --allow-run setup/setup.ts             # full bootstrap
//   deno run --allow-read --allow-run setup/setup.ts --dry-run   # preview, no side effects
// deno-lint-ignore no-unversioned-import
import { parse } from "jsr:@std/yaml";

const MANIFEST = "setup/extensions.yaml";
const BRANCH = "my-mods-v2";
const UPSTREAM_URL = "https://github.com/raycast/extensions";
const DEV_TIMEOUT_MS = 15_000;
const dryRun = Deno.args.includes("--dry-run");

function fail(message: string): never {
  console.error(`Error: ${message}`);
  Deno.exit(1);
}

async function run(cmd: string[], opts: { cwd?: string } = {}): Promise<void> {
  if (dryRun) {
    console.log(
      `[dry-run] ${cmd.join(" ")}${opts.cwd ? `  (in ${opts.cwd})` : ""}`,
    );
    return;
  }
  let code: number;
  try {
    ({ code } = await new Deno.Command(cmd[0], {
      args: cmd.slice(1),
      cwd: opts.cwd,
      stdout: "inherit",
      stderr: "inherit",
    }).spawn().status);
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      fail(`command not found: ${cmd[0]}`);
    }
    throw error;
  }
  if (code !== 0) fail(`command failed (exit ${code}): ${cmd.join(" ")}`);
}

async function commandExists(cmd: string): Promise<boolean> {
  try {
    await new Deno.Command(cmd, {
      args: ["--version"],
      stdout: "null",
      stderr: "null",
    }).output();
    return true;
  } catch {
    return false;
  }
}

// npm run dev keeps running after the import into Raycast; kill it after the timeout.
// The process group (detached spawn) is signalled so Raycast's dev server stops too.
async function runDev(cwd: string): Promise<void> {
  if (dryRun) {
    console.log(
      `[dry-run] npm run dev  (in ${cwd}, timeout ${DEV_TIMEOUT_MS / 1000}s)`,
    );
    return;
  }
  const child = new Deno.Command("npm", {
    args: ["run", "dev"],
    cwd,
    stdout: "inherit",
    stderr: "inherit",
    detached: true,
  }).spawn();
  let timer: ReturnType<typeof setTimeout> | undefined;
  type Result = { kind: "exit"; code: number } | { kind: "timeout" };
  const result = await Promise.race<Result>([
    child.status.then((s) => ({ kind: "exit", code: s.code })),
    new Promise<Result>((resolve) => {
      timer = setTimeout(() => resolve({ kind: "timeout" }), DEV_TIMEOUT_MS);
    }),
  ]);
  clearTimeout(timer);
  if (result.kind === "timeout") {
    try {
      Deno.kill(-child.pid, "SIGTERM");
    } catch {
      try {
        Deno.kill(child.pid, "SIGTERM");
      } catch {
        // already exited
      }
    }
    await child.status;
    return;
  }
  if (result.code !== 0) {
    console.warn(`warning: npm run dev exited with ${result.code} in ${cwd}`);
  }
}

function readManifest(): string {
  try {
    return Deno.readTextFileSync(MANIFEST);
  } catch {
    return fail(`${MANIFEST} not found`);
  }
}

async function main(): Promise<void> {
  const scriptDir = import.meta.dirname ??
    fail("cannot determine the script directory");
  Deno.chdir(`${scriptDir}/..`); // repo root: git and extensions/ paths are relative to it

  const doc = parse(readManifest()) as { extensions?: unknown } | null;
  const list = doc?.extensions;
  if (
    !Array.isArray(list) ||
    list.length === 0 ||
    list.some((n) => typeof n !== "string")
  ) {
    fail(`${MANIFEST} must contain a non-empty "extensions" list`);
  }
  const extensions = (list as string[]).map((name) => `extensions/${name}`);
  console.log(`Manifest: ${extensions.length} extensions from ${MANIFEST}`);

  if (!dryRun && !(await commandExists("npm"))) {
    fail("npm (Node.js) is required but was not found in PATH");
  }

  // 1. Switch to the working branch (the clone may have landed on main)
  await run(["git", "checkout", BRANCH]);

  // 2. Apply the manifest to sparse-checkout: keep setup/ and .vscode visible (they hold
  //    this script and the shared VS Code settings) + the listed extension directories;
  //    root files are always included
  await run([
    "git",
    "sparse-checkout",
    "set",
    "setup",
    ".vscode",
    ...extensions,
  ]);

  // 3. Add the upstream remote (used to sync from raycast/extensions)
  const hasUpstream = await new Deno.Command("git", {
    args: ["remote", "get-url", "upstream"],
    stdout: "null",
    stderr: "null",
  })
    .output()
    .then((o) => o.code === 0)
    .catch(() => false);
  if (!hasUpstream) {
    await run(["git", "remote", "add", "upstream", UPSTREAM_URL]);
  }

  console.log(
    "Note: the engines field in each package.json may require a specific Node version; check it before installing.",
  );
  console.log();

  // 4. Install dependencies and register each extension into Raycast
  for (const dir of extensions) {
    console.log(`==> ${dir}`);
    await run(["npm", "install", "--no-audit", "--no-fund"], { cwd: dir });
    await runDev(dir);
  }

  console.log(`
Bootstrap complete. Remaining manual steps:
  1. gh auth login (if GitHub is not authenticated yet)
  2. Remove dev extensions in Raycast that point to the old ForkedExtensions path to avoid duplicates`);
}

await main();
