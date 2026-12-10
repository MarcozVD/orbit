//! `orbit` — the team CLI.
//!
//! Three commands matter during the hackathon:
//!
//! * `orbit gen-types` — regenerates `packages/shared/types` from `crates/core` (L2.3, L3.7).
//! * `orbit seed`       — writes the clearly fictitious sample data (L7.2).
//! * `orbit demo`       — the one-step demo: seed, then start the desktop app.

mod seed;

use std::process::{Command, ExitCode};

use anyhow::{bail, Context, Result};

const USAGE: &str = "\
orbit — Orbit team CLI

USAGE:
    orbit <command>

COMMANDS:
    seed        Write the sample data to data/seed.json (clearly fictitious, L7.2)
    gen-types   Regenerate packages/shared/types from crates/core (L2.3)
    demo        Seed and start the desktop app (one step)
    help        Show this message

OPTIONS (demo):
    --ui        Start the UI in the browser instead of the Tauri window
";

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let command = args.first().map(String::as_str).unwrap_or("help");

    let outcome = match command {
        "seed" => command_seed(),
        "gen-types" => command_gen_types(),
        "demo" => command_demo(&args[1..]),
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

fn command_seed() -> Result<()> {
    let path = seed::write_seed_file()?;
    println!("Sample data written to {}", path.display());
    println!("It is clearly fictitious and marked as sample data (L7.2, H3).");
    Ok(())
}

fn command_gen_types() -> Result<()> {
    orbit_core::export_bindings().context("could not export the TypeScript bindings")?;
    println!("TypeScript bindings regenerated in packages/shared/types");
    println!("Generated files must not be edited by hand (L3.7).");
    Ok(())
}

fn command_demo(args: &[String]) -> Result<()> {
    let path = seed::write_seed_file()?;
    println!("Sample data written to {}", path.display());

    let browser = args.iter().any(|arg| arg == "--ui");
    let script = if browser {
        vec!["--filter", "desktop", "dev"]
    } else {
        vec!["--filter", "desktop", "tauri", "dev"]
    };

    let root = seed::repo_root();
    let status = pnpm(&script)
        .current_dir(&root)
        .status()
        .context("could not start pnpm — is pnpm on PATH?")?;

    if !status.success() {
        bail!("pnpm exited with {status}");
    }

    Ok(())
}

/// `pnpm` is a `.cmd` shim on Windows, which `CreateProcess` will not resolve by itself.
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
