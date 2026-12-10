//! Orbit's one-step demo, sample data, and shared type generation.
mod seed;

use std::{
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
            .current_dir(&root)
            .status()
            .await
            .context("could not start pnpm")?;
        if !exit.success() {
            bail!("pnpm exited with {exit}");
        }
        return Ok(());
    }

    let server = api::Server::bind_with_bridge(
        store,
        &rules,
        api::configured_port()?,
        api::new_token(),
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
        api::write_private_file(&path, contents.as_bytes())
            .context("could not create apps/desktop/.env.local for this demo session")?;
        Ok(Self { path, contents })
    }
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
