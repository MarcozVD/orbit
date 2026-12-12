# agentd — Orbit's agent service.
#
# The build context is the repository root (the crate uses `crates/llm`):
#   docker build -f crates/agentd/Dockerfile -t orbit-agentd  .
# Building needs the network the first time (crates.io). The image is a single binary.

FROM rust:1.100.1-bookworm@sha256:e8e9a26557403bec5a37ba8b0c3f57ec0992f984ade7dee820071ab418a86b85 AS builder
# reqwest's default TLS uses openssl on Linux; keyring may use libdbus for the secret service.
RUN apt-get update \
 && apt-get install -y --no-install-recommends pkg-config libssl-dev libdbus-1-dev \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY . .
RUN cargo build --locked --release -p agentd

FROM debian:bookworm-slim@sha256:e67eeead736ff7bbe258ef088bff683635c561b1fcfefad0806c1df4ab49ce0e
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl libssl3 libdbus-1-3 \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --system --uid 10001 --home-dir /etc/agentd --shell /usr/sbin/nologin agentd \
 && mkdir -p /etc/agentd /var/lib/agentd \
 && chown -R agentd:agentd /etc/agentd /var/lib/agentd
COPY --from=builder /build/target/release/agentd /usr/local/bin/agentd
WORKDIR /etc/agentd
USER agentd
EXPOSE 8787
# The server logs in JSON; records go to /var/lib/agentd/records.jsonl.
ENTRYPOINT ["/usr/local/bin/agentd"]
CMD ["--config", "/etc/agentd/agentd.toml"]
