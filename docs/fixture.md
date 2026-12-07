# Disposable fixture experiment

The first integration fixture is Linux-only and runs against the local Docker socket. It starts an official PostgreSQL 18.7 image with a unique run marker, no container network, no published ports, and no host bind mounts. It uses synthetic rows and separate ordinary login roles. The HTTP fixture binds only to loopback and uses generated in-memory credentials; its service role can read only the synthetic fixture tables. No external database URL, remote endpoint or production credential can be supplied.

Run `npm ci --ignore-scripts` and `npm run test:integration` on a Linux machine or CI runner with local Docker access. The test records the actual image ID; the versioned tag is not yet digest-pinned. This is a disposable fixture, not a supported production adapter.

The secure case and two deliberately incorrect fixture variants exercise read isolation across both layers. PostgreSQL verifies the effective/session role, ordinary privileges, ownership, forced RLS and fixture identity before reading a resource. HTTP verifies the authenticated synthetic identity and the response resource. The fixture verifies its seeded resource ownership separately. Container and HTTP teardown are mandatory.

The comparison baseline, absent-resource/timeout tests, independent positive controls for all mapped resources, timing methodology and cleanup fault injection are still required by the prototype acceptance criteria. No claim of product superiority or public release readiness follows from these tests.

Reference: [PostgreSQL 18.7 release](https://www.postgresql.org/about/news/postgresql-187-1712-1616-1520-1425-and-19-rc-2-released-3442/), [official Docker image](https://hub.docker.com/_/postgres).
