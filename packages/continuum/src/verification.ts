import { spawn } from "node:child_process";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { redactText } from "./redaction.js";
import type { CommandResult, VerificationReceipt } from "./types.js";

interface FixedCommand {
  label: string;
  executable: string;
  arguments: string[];
}

function minimalEnvironment(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    NODE_ENV: "test",
    NO_COLOR: "1"
  };
  for (const key of ["SYSTEMROOT", "WINDIR", "TEMP", "TMP"]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  return env;
}

async function runFixedCommand(
  command: FixedCommand,
  cwd: string,
  timeoutMs: number
): Promise<CommandResult> {
  const started = performance.now();
  return new Promise((resolve, reject) => {
    const child = spawn(command.executable, command.arguments, {
      cwd,
      env: minimalEnvironment(),
      shell: false,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let output = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    child.stdout.on("data", (chunk: Buffer) => {
      output += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk: Buffer) => {
      output += chunk.toString("utf8");
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (exitCode) => {
      clearTimeout(timer);
      resolve({
        command: command.label,
        exitCode,
        durationMs: Math.round(performance.now() - started),
        timedOut,
        output: redactText(output.trim())
      });
    });
  });
}

export async function verifyDirectShop(
  repositoryRoot: string,
  workspaceRoot: string
): Promise<VerificationReceipt> {
  const typescriptCli = path.join(
    workspaceRoot,
    "node_modules",
    "typescript",
    "bin",
    "tsc"
  );
  const commands: FixedCommand[] = [
    {
      label: "typecheck: tsc -p tsconfig.json --noEmit",
      executable: process.execPath,
      arguments: [typescriptCli, "-p", "tsconfig.json", "--noEmit"]
    },
    {
      label: "build-for-test: tsc -p tsconfig.json",
      executable: process.execPath,
      arguments: [typescriptCli, "-p", "tsconfig.json"]
    },
    {
      label: "test: node --test test/checkout.test.mjs",
      executable: process.execPath,
      arguments: ["--test", "test/checkout.test.mjs"]
    }
  ];
  const results: CommandResult[] = [];
  for (const command of commands) {
    const result = await runFixedCommand(command, repositoryRoot, 20_000);
    results.push(result);
    if (result.exitCode !== 0 || result.timedOut) break;
  }
  return {
    passed:
      results.length === commands.length &&
      results.every((result) => result.exitCode === 0 && !result.timedOut),
    commands: results
  };
}
