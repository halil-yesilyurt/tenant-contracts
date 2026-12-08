import assert from "node:assert/strict";
import test from "node:test";
import { verifyLocalInspection } from "../src/local-psql.mjs";

const image =
  "postgres:18.7-trixie@sha256:64c8b0d31e4ab6ea665e8426ea406a94bf52de3c05b3a4a8bf713704eefa9328";
const request = { container: "a".repeat(64), run: "owned-run" };
const imageId = "sha256:" + "b".repeat(64);

function inspection() {
  return [
    {
      Id: request.container,
      Image: imageId,
      Config: { Image: image, Labels: { "tenant-contracts.fixture": request.run } },
      State: { Running: true },
      HostConfig: {
        NetworkMode: "none",
        Privileged: false,
        Memory: 536870912,
        MemorySwap: 536870912,
        NanoCpus: 1000000000,
        PidsLimit: 128,
        PortBindings: {},
      },
      Mounts: [{ Type: "volume" }],
    },
    { Id: imageId, RepoDigests: ["postgres@" + image.split("@")[1]] },
  ];
}

test("combined Docker inspection verifies both objects without cached state", () => {
  assert.doesNotThrow(() => verifyLocalInspection(inspection(), request));
  const changed = inspection();
  changed[1].Id = "sha256:" + "c".repeat(64);
  assert.throws(() => verifyLocalInspection(changed, request));
  assert.doesNotThrow(() => verifyLocalInspection(inspection(), request));
});

const mutations = [
  ["missing image", (rows) => rows.pop()],
  ["extra object", (rows) => rows.push({})],
  ["reordered objects", (rows) => rows.reverse()],
  ["wrong container", (rows) => (rows[0].Id = "c".repeat(64))],
  ["wrong run", (rows) => (rows[0].Config.Labels["tenant-contracts.fixture"] = "other")],
  ["wrong configured image", (rows) => (rows[0].Config.Image = "postgres:latest")],
  ["stopped", (rows) => (rows[0].State.Running = false)],
  ["network", (rows) => (rows[0].HostConfig.NetworkMode = "bridge")],
  ["privileged", (rows) => (rows[0].HostConfig.Privileged = true)],
  ["memory", (rows) => (rows[0].HostConfig.Memory = 0)],
  ["swap", (rows) => (rows[0].HostConfig.MemorySwap = -1)],
  ["cpu", (rows) => (rows[0].HostConfig.NanoCpus = 0)],
  ["pids", (rows) => (rows[0].HostConfig.PidsLimit = 0)],
  ["published port", (rows) => (rows[0].HostConfig.PortBindings = { "5432/tcp": [{}] })],
  ["bind mount", (rows) => rows[0].Mounts.push({ Type: "bind" })],
  ["missing mounts", (rows) => delete rows[0].Mounts],
  ["wrong image ID", (rows) => (rows[1].Id = "sha256:" + "c".repeat(64))],
  ["wrong digest", (rows) => (rows[1].RepoDigests = ["postgres@sha256:" + "d".repeat(64)])],
  ["missing digest", (rows) => delete rows[1].RepoDigests],
];

test("combined inspection rejects incomplete, mismatched or unsafe Docker objects", () => {
  for (const [name, mutate] of mutations) {
    const rows = inspection();
    mutate(rows);
    assert.throws(() => verifyLocalInspection(rows, request), undefined, name);
  }
  assert.throws(() => verifyLocalInspection(null, request));
});
