use std::{
    fs::{self, OpenOptions},
    io::{self, Write},
    path::Path,
};

pub fn new_token() -> String {
    format!(
        "{}{}",
        uuid::Uuid::new_v4().simple(),
        uuid::Uuid::new_v4().simple()
    )
}

pub fn read_or_create_token(path: &Path) -> io::Result<String> {
    // The desktop puts this file inside its per-user application directory.
    match read_token(path) {
        Ok(token) => return Ok(token),
        Err(error) if error.kind() == io::ErrorKind::NotFound => {}
        Err(error) => return Err(error),
    }
    let token = new_token();
    match write_private_file(path, token.as_bytes()) {
        Ok(()) => Ok(token),
        Err(error) if error.kind() == io::ErrorKind::AlreadyExists => read_token(path),
        Err(error) => Err(error),
    }
}

/// Reads a token from an existing private file without creating one.
pub fn read_token(path: &Path) -> io::Result<String> {
    if !fs::symlink_metadata(path)?.is_file() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "Token file must be a regular file",
        ));
    }
    restrict_file(path)?;
    fs::read_to_string(path)
}

/// Creates a user-only file and leaves any existing path untouched.
pub fn write_private_file(path: &Path, contents: &[u8]) -> io::Result<()> {
    let mut options = OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        options.mode(0o600);
    }
    let temporary = path.with_file_name(format!(".orbit-{}.tmp", uuid::Uuid::new_v4()));
    let mut file = options.open(&temporary)?;
    let written = restrict_file(&temporary)
        .and_then(|()| file.write_all(contents))
        .and_then(|()| file.sync_all());
    drop(file);
    // Publish a completed private file atomically and preserve any existing destination.
    let published = written.and_then(|()| fs::hard_link(&temporary, path));
    if fs::remove_file(temporary).is_err() {
        tracing::warn!("Could not remove a temporary private file");
    }
    published
}

#[cfg(unix)]
fn restrict_file(path: &Path) -> io::Result<()> {
    use std::os::unix::fs::PermissionsExt;
    fs::set_permissions(path, fs::Permissions::from_mode(0o600))
}

#[cfg(windows)]
fn restrict_file(path: &Path) -> io::Result<()> {
    use std::{os::windows::process::CommandExt, process::Command};

    const CREATE_NO_WINDOW: u32 = 0x08000000;
    let system = std::env::var_os("SystemRoot")
        .map(std::path::PathBuf::from)
        .ok_or_else(|| io::Error::other("Could not locate Windows system utilities"))?
        .join("System32");
    let account = Command::new(system.join("whoami.exe"))
        .args(["/user", "/fo", "csv", "/nh"])
        .creation_flags(CREATE_NO_WINDOW)
        .output()?;
    let output = String::from_utf8_lossy(&account.stdout);
    let sid = output
        .trim()
        .trim_end_matches('"')
        .rsplit('"')
        .next()
        .filter(|sid| {
            account.status.success()
                && sid.starts_with("S-1-")
                && sid[4..]
                    .bytes()
                    .all(|byte| byte.is_ascii_digit() || byte == b'-')
        })
        .ok_or_else(|| io::Error::other("Could not identify Windows user for token permissions"))?;
    let result = Command::new(system.join("icacls.exe"))
        .arg(path)
        .args(["/grant:r", &format!("*{sid}:(F)"), "/inheritance:r"])
        .creation_flags(CREATE_NO_WINDOW)
        .output()?;
    if !result.status.success() {
        return Err(io::Error::other(
            "Could not restrict local token file permissions",
        ));
    }
    Ok(())
}
