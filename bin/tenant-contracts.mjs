#!/usr/bin/env node
import { Buffer } from "node:buffer";
import { open } from "node:fs/promises";
import { constants, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import process from "node:process";
import {
  compileContract,
  ContractError,
  evaluateDeclaration,
  exitCode,
  formatReport,
  runDeclaration,
} from "../dist/index.js";

const help = `Tenant Contracts — experimental preview
Usage:
  tenant-contracts init
  tenant-contracts validate <contract.json>
  tenant-contracts evaluate <contract.json> <evidence.json> [--json | --junit]
  tenant-contracts run <contract.json> --trusted-fixture <local-fixture.mjs> [--jobs 1-8] [--json | --junit]
  tenant-contracts --help | --version

init prints a synthetic declaration. evaluate consumes trusted producer evidence.
run explicitly executes a trusted local fixture module, never an arbitrary target URL.
Exit codes: 0 pass/valid, 1 fail, 2 inconclusive, 3 error, 4 invalid usage/input.
`;

const example = {
  tenants: ["a", "b"],
  actors: [
    { id: "actor-a", tenant: "a", role: "member" },
    { id: "actor-b", tenant: "b", role: "member" },
  ],
  resources: [
    { id: "resource-a", tenant: "a" },
    { id: "resource-b", tenant: "b" },
  ],
  expectations: [
    { id: "own-a", actor: "actor-a", resource: "resource-a", expected: "allow" },
    { id: "own-b", actor: "actor-b", resource: "resource-b", expected: "allow" },
    { id: "cross-a-b", actor: "actor-a", resource: "resource-b", expected: "deny" },
    { id: "cross-b-a", actor: "actor-b", resource: "resource-a", expected: "deny" },
  ],
};

async function json(path) {
  const handle = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > 1024 * 1024) {
      throw new Error("Invalid input file.");
    }
    const buffer = Buffer.alloc(1024 * 1024 + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await handle.read(buffer, offset, buffer.length - offset, null);
      if (bytesRead === 0) {
        break;
      }
      offset += bytesRead;
    }
    if (offset === buffer.length) {
      throw new Error("Invalid input file.");
    }
    return JSON.parse(
      new globalThis.TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, offset)),
    );
  } finally {
    await handle.close();
  }
}

function output(value) {
  process.stdout.write(JSON.stringify(value, null, 2) + "\n");
}

function report(result, format) {
  process.stdout.write(formatReport(result, format));
  return exitCode(result);
}

async function main(args) {
  if (args.length === 0 || (args.length === 1 && ["--help", "help", "-h"].includes(args[0]))) {
    process.stdout.write(help);
    return 0;
  }
  if (args.length === 1 && args[0] === "--version") {
    const { version } = JSON.parse(
      readFileSync(new globalThis.URL("../package.json", import.meta.url), "utf8"),
    );
    process.stdout.write(version + "\n");
    return 0;
  }
  if (args.length === 1 && args[0] === "init") {
    output(example);
    return 0;
  }
  if (args.length === 2 && args[0] === "validate") {
    const { coverage } = compileContract(await json(args[1]));
    output(coverage);
    return 0;
  }
  if (
    args[0] === "evaluate" &&
    (args.length === 3 || (args.length === 4 && ["--json", "--junit"].includes(args[3])))
  ) {
    const declaration = await json(args[1]);
    const evidence = await json(args[2]);
    return report(
      evaluateDeclaration(declaration, evidence.observations, evidence.cleanup),
      args[3] === "--json" ? "json" : args[3] === "--junit" ? "junit" : "terminal",
    );
  }
  if (args[0] === "run" && args[2] === "--trusted-fixture" && args[3]?.endsWith(".mjs")) {
    let concurrency = 1;
    let format = "terminal";
    let jobsSeen = false;
    for (let index = 4; index < args.length; index += 1) {
      if (["--json", "--junit"].includes(args[index]) && format === "terminal") {
        format = args[index] === "--json" ? "json" : "junit";
      } else if (args[index] === "--jobs" && !jobsSeen && /^[1-8]$/.test(args[index + 1] ?? "")) {
        concurrency = Number(args[++index]);
        jobsSeen = true;
      } else {
        throw new Error("Invalid run options.");
      }
    }
    const declaration = await json(args[1]);
    compileContract(declaration);
    const controller = new globalThis.AbortController();
    const cancel = () => controller.abort();
    process.on("SIGINT", cancel);
    process.on("SIGTERM", cancel);
    try {
      const module = await import(pathToFileURL(resolve(args[3])).href);
      const provider = await module.createFixture();
      return report(
        await runDeclaration(declaration, provider, { signal: controller.signal, concurrency }),
        format,
      );
    } finally {
      process.off("SIGINT", cancel);
      process.off("SIGTERM", cancel);
    }
  }
  throw new Error("Invalid command.");
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  if (error instanceof ContractError) {
    // Only library-owned fixed codes, never error.message from arbitrary code.
    const codes = ["INVALID_CONTRACT", "INVALID_DECLARATION", "INVALID_MATRIX", "INVALID_CLEANUP"];
    const code = codes.includes(error.code) ? error.code : "INVALID_INPUT";
    process.stderr.write(code + ": input or evidence could not be validated.\n");
  } else {
    process.stderr.write("Invalid command, input or trusted fixture module. See --help.\n");
  }
  process.exitCode = 4;
}
