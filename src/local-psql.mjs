import { execFile } from "node:child_process";

const socket = "unix:///var/run/docker.sock";
const image =
  "postgres:18.7-trixie@sha256:64c8b0d31e4ab6ea665e8426ea406a94bf52de3c05b3a4a8bf713704eefa9328";
const label = "tenant-contracts.fixture";

function execute(args, signal, input, maxBuffer) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("Local PostgreSQL transport aborted."));
      return;
    }
    const child = execFile(
      "docker",
      ["--host", socket, ...args],
      { signal, maxBuffer, timeout: 30000, encoding: "utf8" },
      (error, stdout) => {
        if (error || signal.aborted) {
          reject(new Error("Local PostgreSQL transport failed."));
        } else {
          resolve(stdout.trim());
        }
      },
    );
    child.stdin?.on("error", () => {});
    child.stdin?.end(input);
  });
}

// Validate both independent Docker objects from one bounded inspection. The
// full container ID and pinned image reference are requested on every session.
export function verifyLocalInspection(records, request) {
  if (!Array.isArray(records) || records.length !== 2) {
    throw new Error("Local PostgreSQL fixture identity was not verified.");
  }
  const [record, inspectedImage] = records;
  if (
    !record ||
    record.Id !== request.container ||
    record.Config?.Labels?.[label] !== request.run ||
    record.Config?.Image !== image ||
    record.State?.Running !== true ||
    record.HostConfig?.NetworkMode !== "none" ||
    record.HostConfig?.Privileged !== false ||
    record.HostConfig?.Memory !== 536870912 ||
    record.HostConfig?.MemorySwap !== 536870912 ||
    record.HostConfig?.NanoCpus !== 1000000000 ||
    record.HostConfig?.PidsLimit !== 128 ||
    Object.keys(record.HostConfig?.PortBindings ?? {}).length !== 0 ||
    !Array.isArray(record.Mounts) ||
    record.Mounts.some((mount) => mount.Type === "bind") ||
    typeof record.Image !== "string" ||
    !/^sha256:[a-f0-9]{64}$/.test(record.Image) ||
    inspectedImage?.Id !== record.Image ||
    !Array.isArray(inspectedImage.RepoDigests) ||
    !inspectedImage.RepoDigests.some(
      (digest) => typeof digest === "string" && digest.endsWith(image.slice(image.indexOf("@"))),
    )
  ) {
    throw new Error("Local PostgreSQL fixture identity was not verified.");
  }
}

async function verify(request) {
  const raw = await execute(["inspect", request.container, image], request.signal, "", 1024 * 1024);
  verifyLocalInspection(JSON.parse(raw), request);
}

/** Trusted transport for the candidate's fixed scripts, not a public SQL execution API. */
export async function localDockerPsql(request) {
  try {
    if (
      !/^[a-f0-9]{64}$/.test(request.container) ||
      !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(request.run) ||
      !/^[a-z][a-z0-9_]{0,62}$/.test(request.database) ||
      !/^[a-z][a-z0-9_]{0,62}$/.test(request.role) ||
      request.role === "postgres" ||
      request.role.startsWith("pg_") ||
      typeof request.script !== "string" ||
      request.script.length > 8192 ||
      !(request.signal instanceof globalThis.AbortSignal)
    ) {
      throw new Error("Invalid local PostgreSQL transport request.");
    }
    await verify(request);
    const output = await execute(
      [
        "exec",
        "-i",
        "-e",
        "PGOPTIONS=-c statement_timeout=30000 -c lock_timeout=1000",
        request.container,
        "psql",
        "-X",
        "-qAt",
        "-v",
        "ON_ERROR_STOP=1",
        "-U",
        request.role,
        "-d",
        request.database,
        "-f",
        "-",
      ],
      request.signal,
      request.script,
      16384,
    );
    return { output, cleanupVerified: true };
  } catch {
    throw new Error("Local PostgreSQL transport failed.");
  }
}
