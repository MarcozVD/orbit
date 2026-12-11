use std::{
    ffi::OsStr,
    fs::{self, File, OpenOptions},
    io::{self, Read, Write},
    path::{Component, Path, PathBuf},
    sync::Arc,
};

use chrono::{DateTime, Local, SecondsFormat};
use orbit_core::Question;

const MAX_FILE: u64 = 2 * 1024 * 1024;
const MAX_ANSWERS: u64 = 32 * 1024 * 1024;

#[derive(Clone)]
pub(super) struct TeamFolder(Arc<Directory>);

struct Directory {
    path: PathBuf,
    handle: File,
}

impl TeamFolder {
    pub(super) fn open(path: &Path) -> io::Result<Self> {
        if path.components().any(|part| part == Component::ParentDir) {
            return Err(unsafe_path());
        }
        let metadata = fs::symlink_metadata(path)?;
        if is_link(&metadata) || !metadata.is_dir() {
            return Err(unsafe_path());
        }
        let path = fs::canonicalize(path)?;
        let handle = open_directory(&path)?;
        Ok(Self(Arc::new(Directory { path, handle })))
    }

    pub(super) fn path(&self) -> &Path {
        &self.0.path
    }

    pub(super) fn read(&self, name: &str) -> io::Result<Option<String>> {
        self.0.read(OsStr::new(name))
    }

    pub(super) fn read_handoffs(&self) -> io::Result<Vec<(String, String)>> {
        let name = OsStr::new("handoffs");
        let directory = match self.0.child(name) {
            Ok(directory) => directory,
            Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
            Err(error) => return Err(error),
        };
        let mut names = directory.names()?;
        names.sort_unstable();
        let mut files = Vec::new();
        for name in names {
            if Path::new(&name).extension() != Some(OsStr::new("md")) {
                continue;
            }
            let Some(label) = name.to_str() else {
                continue;
            };
            if let Some(document) = directory.read(&name)? {
                files.push((label.to_owned(), document));
            }
        }
        Ok(files)
    }

    pub(super) fn append(&self, question: &Question, answer: &str, at: &str) -> io::Result<()> {
        let answered_at = DateTime::parse_from_rfc3339(at)
            .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error))?;
        let local = answered_at
            .with_timezone(&Local)
            .to_rfc3339_opts(SecondsFormat::Secs, false);
        let body = format!(
            " · {}\n- **Pregunta:** {}\n- **De:** {}\n- **Respuesta:** {answer}\n- **Actor:** person\n",
            question.id, question.text, question.from.name,
        );
        let mut file = self.0.open(OsStr::new("respuestas.md"), true)?;
        let previous = read_bounded(&mut file, MAX_ANSWERS)?;
        // The original UTC heading and a local heading identify the same pending write.
        let already_appended = previous
            .windows(body.len())
            .enumerate()
            .any(|(offset, bytes)| {
                bytes == body.as_bytes()
                    && previous[..offset]
                        .rsplit(|byte| *byte == b'\n')
                        .next()
                        .and_then(|line| line.strip_prefix(b"### "))
                        .and_then(|stamp| std::str::from_utf8(stamp).ok())
                        .and_then(|stamp| DateTime::parse_from_rfc3339(stamp).ok())
                        .is_some_and(|stamp| stamp.timestamp() == answered_at.timestamp())
            });
        if !already_appended {
            let block = format!("\n\n### {local}{body}");
            if previous.len() as u64 + block.len() as u64 > MAX_ANSWERS {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidData,
                    "Respuesta fuera del tamaño admitido",
                ));
            }
            file.write_all(block.as_bytes())?;
        }
        file.sync_all()
    }
}

impl Directory {
    fn child(&self, name: &OsStr) -> io::Result<Self> {
        validate_leaf(name)?;
        check_directory(&self.handle)?;
        let path = self.path.join(name);
        #[cfg(unix)]
        let handle = unix::open_child(&self.handle, name, false)?;
        #[cfg(windows)]
        let handle = open_directory(&path)?;
        check_directory(&handle)?;
        Ok(Self { path, handle })
    }

    fn names(&self) -> io::Result<Vec<std::ffi::OsString>> {
        #[cfg(target_os = "linux")]
        let path = {
            use std::os::fd::AsRawFd;
            PathBuf::from(format!("/proc/self/fd/{}", self.handle.as_raw_fd()))
        };
        #[cfg(not(target_os = "linux"))]
        let path = &self.path;

        #[cfg(target_os = "macos")]
        check_directory_identity(&self.handle, path)?;

        let mut names = Vec::new();
        for entry in fs::read_dir(path)? {
            if names.len() >= 2_000 {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidData,
                    "Demasiados archivos de entrega",
                ));
            }
            names.push(entry?.file_name());
        }

        #[cfg(target_os = "macos")]
        check_directory_identity(&self.handle, path)?;

        Ok(names)
    }

    fn open(&self, name: &OsStr, append: bool) -> io::Result<File> {
        validate_leaf(name)?;
        #[cfg(unix)]
        let file = unix::open_child(&self.handle, name, append)?;
        #[cfg(windows)]
        let file = windows_open(&self.path.join(name), false, append)?;
        let metadata = file.metadata()?;
        if !metadata.is_file() || is_link(&metadata) || link_count(&file)? != 1 {
            return Err(unsafe_path());
        }
        Ok(file)
    }

    fn read(&self, name: &OsStr) -> io::Result<Option<String>> {
        let mut file = match self.open(name, false) {
            Ok(file) => file,
            Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(None),
            Err(error) => return Err(error),
        };
        let bytes = read_bounded(&mut file, MAX_FILE)?;
        String::from_utf8(bytes)
            .map(|text| Some(text.trim_start_matches('\u{feff}').to_owned()))
            .map_err(|error| io::Error::new(io::ErrorKind::InvalidData, error))
    }
}

fn read_bounded(file: &mut File, max: u64) -> io::Result<Vec<u8>> {
    let mut bytes = Vec::new();
    file.take(max + 1).read_to_end(&mut bytes)?;
    if bytes.len() as u64 > max {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "Archivo del puente demasiado grande",
        ));
    }
    Ok(bytes)
}

fn validate_leaf(name: &OsStr) -> io::Result<()> {
    let mut parts = Path::new(name).components();
    if matches!(parts.next(), Some(Component::Normal(part)) if part == name)
        && parts.next().is_none()
    {
        Ok(())
    } else {
        Err(unsafe_path())
    }
}

fn unsafe_path() -> io::Error {
    io::Error::new(
        io::ErrorKind::PermissionDenied,
        "Ruta no permitida en la carpeta del puente",
    )
}

fn check_directory(handle: &File) -> io::Result<()> {
    let metadata = handle.metadata()?;
    if !metadata.is_dir() || is_link(&metadata) {
        return Err(unsafe_path());
    }
    Ok(())
}

#[cfg(unix)]
fn open_directory(path: &Path) -> io::Result<File> {
    use std::os::unix::fs::OpenOptionsExt;
    let file = OpenOptions::new()
        .read(true)
        .custom_flags(unix::NOFOLLOW | unix::NONBLOCK)
        .open(path)?;
    check_directory(&file)?;
    Ok(file)
}

#[cfg(unix)]
fn is_link(metadata: &fs::Metadata) -> bool {
    metadata.file_type().is_symlink()
}

#[cfg(unix)]
fn link_count(file: &File) -> io::Result<u64> {
    use std::os::unix::fs::MetadataExt;
    Ok(file.metadata()?.nlink())
}

#[cfg(target_os = "macos")]
fn check_directory_identity(handle: &File, path: &Path) -> io::Result<()> {
    use std::os::unix::fs::MetadataExt;
    let pinned = handle.metadata()?;
    let named = fs::symlink_metadata(path)?;
    if is_link(&named) || named.ino() != pinned.ino() || named.dev() != pinned.dev() {
        return Err(unsafe_path());
    }
    Ok(())
}

#[cfg(unix)]
mod unix {
    use std::{
        ffi::{c_char, c_int, CString, OsStr},
        fs::File,
        io,
        os::{
            fd::{AsRawFd, FromRawFd},
            unix::ffi::OsStrExt,
        },
    };

    // These flags are defined by the respective Linux and Darwin fcntl.h headers.
    #[cfg(target_os = "linux")]
    pub(super) const NOFOLLOW: c_int = 0x20000;
    #[cfg(target_os = "linux")]
    pub(super) const NONBLOCK: c_int = 0x800;
    #[cfg(target_os = "linux")]
    const CLOEXEC: c_int = 0x80000;
    #[cfg(target_os = "linux")]
    const APPEND_CREATE_RDWR: c_int = 0x400 | 0x40 | 2;
    #[cfg(target_os = "macos")]
    pub(super) const NOFOLLOW: c_int = 0x100;
    #[cfg(target_os = "macos")]
    pub(super) const NONBLOCK: c_int = 4;
    #[cfg(target_os = "macos")]
    const CLOEXEC: c_int = 0x1000000;
    #[cfg(target_os = "macos")]
    const APPEND_CREATE_RDWR: c_int = 0x8 | 0x200 | 2;

    unsafe extern "C" {
        fn openat(dirfd: c_int, pathname: *const c_char, flags: c_int, ...) -> c_int;
    }

    pub(super) fn open_child(directory: &File, name: &OsStr, append: bool) -> io::Result<File> {
        let name = CString::new(name.as_bytes()).map_err(io::Error::other)?;
        let flags = NOFOLLOW | CLOEXEC | NONBLOCK | if append { APPEND_CREATE_RDWR } else { 0 };
        // The pinned directory and live C string outlast openat. Creation passes the mode.
        let fd = unsafe { openat(directory.as_raw_fd(), name.as_ptr(), flags, 0o600 as c_int) };
        if fd < 0 {
            return Err(io::Error::last_os_error());
        }
        // A successful openat returns a new owned descriptor.
        Ok(unsafe { File::from_raw_fd(fd) })
    }
}

#[cfg(windows)]
fn open_directory(path: &Path) -> io::Result<File> {
    let file = windows_open(path, true, false)?;
    check_directory(&file)?;
    Ok(file)
}

#[cfg(windows)]
fn is_link(metadata: &fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    const REPARSE_POINT: u32 = 0x400;
    metadata.file_attributes() & REPARSE_POINT != 0
}

#[cfg(windows)]
fn windows_open(path: &Path, directory: bool, append: bool) -> io::Result<File> {
    use std::os::windows::fs::OpenOptionsExt;
    const OPEN_REPARSE_POINT: u32 = 0x00200000;
    const BACKUP_SEMANTICS: u32 = 0x02000000;
    const SHARE_READ_WRITE: u32 = 3;
    const SHARE_READ_WRITE_DELETE: u32 = 7;
    OpenOptions::new()
        .read(true)
        .append(append)
        .create(append)
        // Pin the directory and answer file against replacement while in use.
        .share_mode(if directory || append {
            SHARE_READ_WRITE
        } else {
            SHARE_READ_WRITE_DELETE
        })
        .custom_flags(OPEN_REPARSE_POINT | if directory { BACKUP_SEMANTICS } else { 0 })
        .open(path)
}

#[cfg(windows)]
fn link_count(file: &File) -> io::Result<u64> {
    use std::{ffi::c_void, os::windows::io::AsRawHandle};
    #[repr(C)]
    #[derive(Default)]
    struct FileInformation {
        attributes: u32,
        created: [u32; 2],
        accessed: [u32; 2],
        written: [u32; 2],
        volume: u32,
        size: [u32; 2],
        links: u32,
        index: [u32; 2],
    }
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GetFileInformationByHandle(handle: *mut c_void, info: *mut FileInformation) -> i32;
    }
    let mut info = FileInformation::default();
    // The handle outlives the call and the output uses the Win32 structure layout.
    if unsafe { GetFileInformationByHandle(file.as_raw_handle(), &mut info) } == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(u64::from(info.links))
}

#[cfg(test)]
mod tests {
    use super::*;
    use orbit_core::{Actor, ActorKind, QuestionSource, QuestionState};

    #[test]
    fn preserves_a_legacy_answer_written_before_recovery() {
        let root =
            std::env::temp_dir().join(format!("orbit-answer-local-{}", uuid::Uuid::new_v4()));
        fs::create_dir(&root).unwrap();
        let question = Question {
            id: "question:legacy".into(),
            from: Actor {
                id: "agent:test".into(),
                name: "QA".into(),
                kind: ActorKind::Agent,
                simulated: false,
            },
            text: "¿Avanzamos?".into(),
            options: vec![],
            project_id: None,
            state: QuestionState::Pending,
            asked_at: "2026-12-10T21:54:00Z".into(),
            source: QuestionSource::Bridge,
        };
        let legacy = "\n\n### 2026-12-10T21:55:00.123456789Z · question:legacy\n- **Pregunta:** ¿Avanzamos?\n- **De:** QA\n- **Respuesta:** Sí\n- **Actor:** person\n";
        let file = root.join("respuestas.md");
        fs::write(&file, legacy).unwrap();
        let folder = TeamFolder::open(&root).unwrap();
        folder
            .append(&question, "Sí", "2026-12-10T21:55:00.123456789Z")
            .unwrap();
        assert_eq!(fs::read_to_string(&file).unwrap(), legacy);
        drop(folder);
        fs::remove_file(file).unwrap();
        fs::remove_dir(root).unwrap();
    }
}
