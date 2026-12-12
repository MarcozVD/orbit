//! Orbit's one-step demo, sample data, and shared type generation.
mod seed;

use std::{
    fs, io,
    path::{Path, PathBuf},
    process::ExitCode,
};

use anyhow::{bail, Context, Result};
use tokio::process::Command;

const USAGE: &str = "orbit — Orbit team CLI

USAGE:
    orbit <command>

COMMANDS:
    seed        Write sample data to the local SQLite database
    gen-types   Regenerate packages/shared/types from orbit-core
    demo        Seed and start the desktop app
    mcp         Serve Orbit tools over MCP stdio
    help        Show this message

OPTIONS (demo):
    --ui        Start the browser UI and its local API
";

#[tokio::main]
async fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let outcome = match args.first().map_or("help", String::as_str) {
        "seed" => command_seed().await,
        "gen-types" => command_gen_types(),
        "demo" => command_demo(&args[1..]).await,
        "mcp" if args.len() == 1 => mcp::serve_stdio().await,
        "mcp" => Err(anyhow::anyhow!("Expected `orbit mcp` without arguments")),
        "help" | "--help" | "-h" => {
            print!("{USAGE}");
            Ok(())
        }
        other => {
            eprintln!("orbit: unknown command `{other}`\n\n{USAGE}");
            return ExitCode::from(2);
        }
    };
    match outcome {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("orbit: {error:#}");
            ExitCode::FAILURE
        }
    }
}

async fn command_seed() -> Result<()> {
    let root = seed::repo_root();
    let database = seed::database_path(&root)?;
    let store = store::Store::open(&database).await?;
    seed::seed(&store, &root.join("rules")).await?;
    println!("Fictitious sample data stored in {}", database.display());
    Ok(())
}

fn command_gen_types() -> Result<()> {
    orbit_core::export_bindings().context("could not export the TypeScript bindings")?;
    println!("TypeScript bindings regenerated in packages/shared/types");
    println!("Generated files must not be edited by hand (L3.7).");
    Ok(())
}

async fn command_demo(args: &[String]) -> Result<()> {
    if !args.is_empty() && args != ["--ui"] {
        bail!("Expected `orbit demo` or `orbit demo --ui`");
    }
    let root = seed::repo_root();
    let database = seed::database_path(&root)?;
    let team_dir = demo_team_dir(&root)?;
    let rules = root.join("rules");
    let store = store::Store::open(&database).await?;
    seed::seed(&store, &rules).await?;
    println!("Fictitious sample data stored in {}", database.display());

    if args.is_empty() {
        let exit = pnpm(&["--filter", "desktop", "tauri", "dev"])
            .env("ORBIT_DB_PATH", database)
            .env("ORBIT_BRIDGE_DIR", team_dir)
            // H72: the same demo hook reaches an installed build started with this variable.
            .env("ORBIT_DEMO", "1")
            .current_dir(&root)
            .status()
            .await
            .context("could not start pnpm")?;
        if !exit.success() {
            bail!("pnpm exited with {exit}");
        }
        return Ok(());
    }

    let server = api::Server::bind_demo(
        store,
        &rules,
        api::configured_port()?,
        api::read_or_create_token(&database.with_file_name("api.token"))?,
        Some(team_dir),
    )
    .await?;
    let config = server.config();
    let _env = BrowserEnv::create(&root, config)?;
    println!("Orbit API listening at {}", config.base_url);
    let mut ui = pnpm(&["--filter", "desktop", "dev"])
        .current_dir(&root)
        .kill_on_drop(true)
        .spawn()
        .context("could not start pnpm")?;
    tokio::select! {
        exit = ui.wait() => {
            let exit = exit?;
            if !exit.success() { bail!("pnpm exited with {exit}"); }
        }
        result = server.serve() => result.context("local API stopped")?,
        signal = tokio::signal::ctrl_c() => signal?,
    }
    Ok(())
}

fn demo_team_dir(root: &Path) -> Result<PathBuf> {
    if let Some(path) = std::env::var_os("ORBIT_BRIDGE_DIR") {
        if path.is_empty() {
            bail!("ORBIT_BRIDGE_DIR is empty");
        }
        return Ok(std::env::current_dir()?.join(path));
    }
    // In a Git worktree, the main checkout owns the team's live files.
    let git = std::process::Command::new("git")
        .args(["rev-parse", "--path-format=absolute", "--git-common-dir"])
        .current_dir(root)
        .output();
    if let Ok(output) = git {
        if output.status.success() {
            let common = PathBuf::from(std::str::from_utf8(&output.stdout)?.trim());
            if common.file_name().is_some_and(|name| name == ".git") {
                if let Some(main_checkout) = common.parent() {
                    return Ok(main_checkout.join(".team"));
                }
            }
        }
    }
    Ok(root.canonicalize()?.join(".team"))
}

struct BrowserEnv {
    path: PathBuf,
    contents: String,
}

impl BrowserEnv {
    fn create(root: &Path, config: &api::ApiConfig) -> Result<Self> {
        let path = root.join("apps/desktop/.env.local");
        let contents = format!(
            "VITE_ORBIT_API={}\nVITE_ORBIT_TOKEN={}\n",
            config.base_url, config.token
        );
        write_browser_env(&path, contents.as_bytes())
            .context("could not write apps/desktop/.env.local for this demo session")?;
        Ok(Self { path, contents })
    }
}

fn write_browser_env(path: &Path, contents: &[u8]) -> io::Result<()> {
    match api::write_private_file(path, contents) {
        Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {
            if !fs::symlink_metadata(path)?.is_file() || !is_demo_env(&fs::read_to_string(path)?) {
                return Err(error);
            }
        }
        result => return result,
    }

    let temporary = path.with_file_name(format!(".orbit-demo-{}.tmp", api::new_token()));
    api::write_private_file(&temporary, contents)?;
    let replaced = fs::rename(&temporary, path);
    if replaced.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    replaced
}

fn is_demo_env(contents: &str) -> bool {
    let mut lines = contents.lines();
    let port = lines
        .next()
        .and_then(|line| line.strip_prefix("VITE_ORBIT_API=http://127.0.0.1:"));
    let token = lines
        .next()
        .and_then(|line| line.strip_prefix("VITE_ORBIT_TOKEN="));
    port.is_some_and(|port| port.parse::<u16>().is_ok())
        && token.is_some_and(|token| {
            token.len() == 64 && token.bytes().all(|byte| byte.is_ascii_hexdigit())
        })
        && lines.next().is_none()
}

impl Drop for BrowserEnv {
    fn drop(&mut self) {
        if std::fs::read(&self.path).is_ok_and(|contents| contents == self.contents.as_bytes()) {
            if let Err(error) = std::fs::remove_file(&self.path) {
                eprintln!("orbit: could not clean up the demo environment: {error}");
            }
        }
    }
}

/// On Windows pnpm is a .cmd shim, so CreateProcess needs cmd to resolve it.
fn pnpm(args: &[&str]) -> Command {
    if cfg!(windows) {
        let mut command = Command::new("cmd");
        command.arg("/C").arg("pnpm").args(args);
        command
    } else {
        let mut command = Command::new("pnpm");
        command.args(args);
        command
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn replaces_an_orphaned_demo_env_and_preserves_user_configuration() {
        let root = std::env::temp_dir().join(format!("orbit-demo-test-{}", api::new_token()));
        let desktop = root.join("apps/desktop");
        fs::create_dir_all(&desktop).unwrap();
        let path = desktop.join(".env.local");
        let config = api::ApiConfig {
            base_url: "http://127.0.0.1:49390".into(),
            token: "b".repeat(64),
        };
        fs::write(
            &path,
            format!(
                "VITE_ORBIT_API=http://127.0.0.1:49391\nVITE_ORBIT_TOKEN={}\n",
                "a".repeat(64)
            ),
        )
        .unwrap();
        let env = BrowserEnv::create(&root, &config).unwrap();
        assert!(fs::read_to_string(&path).unwrap() == env.contents);
        drop(env);
        assert!(!path.exists());

        fs::write(&path, "CUSTOM_SETTING=1\n").unwrap();
        assert!(BrowserEnv::create(&root, &config).is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), "CUSTOM_SETTING=1\n");
        fs::remove_file(&path).unwrap();
        fs::remove_dir(&desktop).unwrap();
        fs::remove_dir(root.join("apps")).unwrap();
        fs::remove_dir(root).unwrap();
    }
}
