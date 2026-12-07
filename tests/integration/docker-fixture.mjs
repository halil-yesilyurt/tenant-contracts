import { execFile } from "node:child_process";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";

const execute = promisify(execFile);
const pinnedDigest = "sha256:64c8b0d31e4ab6ea665e8426ea406a94bf52de3c05b3a4a8bf713704eefa9328";
const image = "postgres:18.7-trixie@" + pinnedDigest;
const label = "tenant-contracts.fixture";
const socket = "unix:///var/run/docker.sock";
async function docker(args, timeout = 10000, env = process.env) {
  try {
    const { stdout } = await execute("docker", ["--host", socket, ...args], {
      timeout,
      maxBuffer: 1024 * 1024,
      env,
    });
    return stdout.trim();
  } catch {
    throw new Error("Docker fixture command failed: " + args[0]);
  }
}

async function waitForDatabase(container) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      await docker(["exec", container, "pg_isready", "-h", "127.0.0.1", "-U", "postgres"]);
      return;
    } catch {
      await delay(500);
    }
  }
  throw new Error("Disposable database did not become ready.");
}

async function verifyContainer(container, run) {
  const [record] = JSON.parse(await docker(["inspect", container]));
  if (!record || record.Id !== container || record.Config.Labels[label] !== run) {
    throw new Error("Unexpected fixture container identity.");
  }
  if (record.HostConfig.NetworkMode !== "none" || record.HostConfig.Privileged) {
    throw new Error("Unsafe fixture container configuration.");
  }
  if (
    record.HostConfig.Memory !== 536870912 ||
    record.HostConfig.MemorySwap !== 536870912 ||
    record.HostConfig.NanoCpus !== 1000000000 ||
    record.HostConfig.PidsLimit !== 128 ||
    Object.keys(record.HostConfig.PortBindings ?? {}).length !== 0
  ) {
    throw new Error("Unexpected fixture resource limits or published ports.");
  }
  if (record.Mounts.some((mount) => mount.Type === "bind")) {
    throw new Error("Unexpected host mount in fixture.");
  }
  const digests = JSON.parse(
    await docker(["image", "inspect", "--format", "{{json .RepoDigests}}", record.Image]),
  );
  const imageDigest = digests?.find((digest) =>
    /^(?:docker\.io\/library\/|library\/)?postgres@sha256:[a-f0-9]{64}$/.test(digest),
  );
  if (!imageDigest || !imageDigest.endsWith("@" + pinnedDigest)) {
    throw new Error("Pinned fixture image registry digest was not established.");
  }
  return { imageId: record.Image, imageDigest };
}

export { docker, waitForDatabase, verifyContainer, image, label };
