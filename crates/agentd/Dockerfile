# agentd — Orbit's agent service.
#
# The build context is the repository root (the crate uses `crates/llm`):
#   docker build -f crates/agentd/Dockerfile -t orbit-agentd  .
# Building needs the network the first time (crates.io). The image is a single binary.

FROM rust:1-bookworm AS builder
# reqwest's default TLS uses openssl on Linux; keyring may use libdbus for the secret service.
RUN apt-get update \
 && apt-get install -y --no-install-recommends pkg-config libssl-dev libdbus-1-dev \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /build
COPY . .
RUN cargo build --release -p agentd

FROM debian:bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates libssl3 \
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
