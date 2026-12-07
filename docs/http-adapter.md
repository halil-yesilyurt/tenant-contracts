# M3-03 adapter candidate: local HTTP protocol

Status: private local adapter candidate. The PostgreSQL counterpart and combined runner are described in [candidate workflow](m3-adapters-cli.md). No production or remote access, publication, arbitrary URL, write operations, or credentials in output.

collectHttpObservations accepts validated explicit read cases and a trusted HttpAdapterConfig. It checks explicit local-disposable-synthetic authorization, exact literal http://127.0.0.1:PORT origin, opaque run marker, actor/tenant mappings with distinct bearer tokens, independent fixture inventory bound to the same origin and run, and integer per-case deadline (1–30000 ms). Configuration is checked before requests. No hostname resolution, redirects, unvalidated paths or methods. The candidate protocol is intentionally narrow:

- GET /identity: 200 and x-fixture-actor / x-fixture-run must match the actor and disposable run.
- GET /documents/{resource}: same actor/run headers are required. 200 with matching JSON id/tenant means allow; 403 with verified identity means deny. 401 is an unverified identity; other statuses are errors, not successful denials. Missing independent inventory is inconclusive before any read for that resource.
- A single abort deadline covers both requests and body consumption. JSON body is bounded to 16 KiB and raw response/token is never returned. No automatic retries.
- Actual same-layer own-tenant controls are computed after observations. The core rechecks them during evaluation. No report PASS is returned by this collector alone.

The caller must independently establish the synthetic fixture inventory, own the loopback service, ensure read-only endpoint behavior, and verify teardown. The collector cannot infer these from a response, authenticate a malicious local service, guarantee that GET handlers have no side effects, or establish that a caller-supplied inventory is truthful. Trusted in-process orchestration remains the security boundary. No target setup or teardown is performed by this collector; cleanup is still a separate input to evaluation.

Arbitrary application response contracts and nonlocal staging are not enabled. Tests use a disposable loopback server and cover verified denial/allow, identity failures, missing fixture/control, timeout, redirection, unexpected status/body and preflight rejection. Existing comparative experiments remain frozen.

Explicit endpoint mapping is required: endpoints.identityPath and endpoints.resources (id/path pairs). Only nonempty absolute paths of safe ASCII segments on the configured literal loopback origin are accepted; no query, fragment, escapes, dot segments, scheme, ambiguous mapping or redirect. Every declared resource needs a unique path distinct from identityPath. The sample paths above are examples, not hardcoded routing requirements.
