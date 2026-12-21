// Commands callable from the interface through `invoke`.
//
// Tauri v2 capabilities only restrict plugin and core APIs; application commands defined
// here need no capability entry.

use std::fs;
use std::path::{Path, PathBuf};
use tauri::Manager;

/// Documents the interface may keep on disk (each becomes `<name>.json` in the app config dir).
const STORE_NAMES: [&str; 5] = [
    "settings",
    "history",
    "history-corrupt",
    "texts",
    "arcade-best",
];
/// Upper bound for one document, so a runaway write cannot fill the disk and the IPC payload
/// stays bounded. The history keeps at most 1000 sessions, well below this.
const MAX_STORE_BYTES: usize = 32 * 1024 * 1024;

/// Application version (from tauri.conf.json `version`).
#[tauri::command]
pub fn app_version(app: tauri::AppHandle) -> String {
    app.package_info().version.to_string()
}

/// Path of a store document; only the whitelisted names are accepted, never a path.
fn store_path(dir: &Path, name: &str) -> Result<PathBuf, String> {
    if !STORE_NAMES.contains(&name) {
        return Err(format!("unknown store: {name}"));
    }
    Ok(dir.join(format!("{name}.json")))
}

/// Reads one store document; a missing file is `None` (first run), any other error is reported.
fn read_store_file(dir: &Path, name: &str) -> Result<Option<String>, String> {
    let path = store_path(dir, name)?;
    match fs::read_to_string(&path) {
        Ok(contents) => Ok(Some(contents)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(format!("could not read {}: {error}", path.display())),
    }
}

/// Writes one store document through a temporary file in the same folder, then renames it over
/// the old one: a crash mid-write leaves either the previous or the new document, never half.
fn write_store_file(dir: &Path, name: &str, contents: &str) -> Result<(), String> {
    if contents.len() > MAX_STORE_BYTES {
        return Err(format!(
            "store {name} is too large ({} bytes)",
            contents.len()
        ));
    }
    let path = store_path(dir, name)?;
    fs::create_dir_all(dir).map_err(|e| format!("could not create {}: {e}", dir.display()))?;
    let temp = dir.join(format!("{name}.json.tmp"));
    fs::write(&temp, contents).map_err(|e| format!("could not write {}: {e}", temp.display()))?;
    fs::rename(&temp, &path).map_err(|e| format!("could not replace {}: {e}", path.display()))
}

/// Reads a persisted document from the app config folder (`None` when it does not exist yet).
#[tauri::command]
pub fn read_store(app: tauri::AppHandle, name: String) -> Result<Option<String>, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    read_store_file(&dir, &name)
}

/// Persists a document to the app config folder (`<app config>/<name>.json`).
#[tauri::command]
pub fn write_store(app: tauri::AppHandle, name: String, contents: String) -> Result<(), String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    write_store_file(&dir, &name, &contents)
}

/// Active keyboard layout of the app as a Windows layout id (KLID), e.g. "0001041F" for
/// Turkish F. Errors on platforms without system layout detection.
#[tauri::command]
pub fn active_keyboard_layout() -> Result<String, String> {
    keyboard_layout::active_klid()
}

/// Parses the eight UTF-16 digits written by `GetKeyboardLayoutNameW` into an uppercase KLID.
fn klid_from_utf16(units: &[u16]) -> Result<String, String> {
    let text = String::from_utf16(units).map_err(|e| format!("invalid keyboard layout id: {e}"))?;
    if text.len() != 8 || !text.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err(format!("unexpected keyboard layout id: {text:?}"));
    }
    Ok(text.to_ascii_uppercase())
}

#[cfg(windows)]
mod keyboard_layout {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetKeyboardLayoutNameW;

    /// The keyboard layout id (KLID) of the calling thread's active layout, e.g. "0001041F"
    /// for Turkish F. Tauri runs synchronous commands on the main thread, so while the app
    /// has focus this is the active layout of the foreground window.
    pub fn active_klid() -> Result<String, String> {
        // KLID strings are eight hex digits plus the NUL terminator (KL_NAMELENGTH = 9).
        let mut buffer = [0u16; 9];
        // SAFETY: buffer is a valid writable buffer of KL_NAMELENGTH UTF-16 code units.
        let ok = unsafe { GetKeyboardLayoutNameW(buffer.as_mut_ptr()) };
        if ok == 0 {
            return Err("could not read the active keyboard layout".into());
        }
        super::klid_from_utf16(&buffer[..8])
    }
}

#[cfg(not(windows))]
mod keyboard_layout {
    pub fn active_klid() -> Result<String, String> {
        Err("keyboard layout detection is only available on Windows".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    struct TempDir(PathBuf);

    impl TempDir {
        fn new() -> Self {
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .expect("clock")
                .as_nanos();
            let dir = std::env::temp_dir()
                .join(format!("rafale-store-test-{}-{nanos}", std::process::id()));
            fs::create_dir_all(&dir).expect("create temp dir");
            TempDir(dir)
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn a_missing_store_reads_as_none() {
        let tmp = TempDir::new();
        assert_eq!(read_store_file(&tmp.0, "settings").unwrap(), None);
    }

    #[test]
    fn write_then_read_round_trips_and_replaces_the_old_document() {
        let tmp = TempDir::new();
        write_store_file(&tmp.0, "history", r#"{"version":1}"#).unwrap();
        assert_eq!(
            read_store_file(&tmp.0, "history").unwrap().as_deref(),
            Some(r#"{"version":1}"#)
        );

        write_store_file(&tmp.0, "history", r#"{"version":1,"sessions":[]}"#).unwrap();
        assert_eq!(
            read_store_file(&tmp.0, "history").unwrap().as_deref(),
            Some(r#"{"version":1,"sessions":[]}"#)
        );

        let mut names: Vec<String> = fs::read_dir(&tmp.0)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .collect();
        names.sort();
        assert_eq!(names, vec!["history.json".to_string()]);
    }

    #[test]
    fn unknown_or_traversal_store_names_are_rejected() {
        let tmp = TempDir::new();
        assert!(read_store_file(&tmp.0, "other").is_err());
        assert!(write_store_file(&tmp.0, "../escape", "x").is_err());
        assert!(write_store_file(&tmp.0, "settings.json", "x").is_err());
        assert!(store_path(&tmp.0, "other").is_err());
    }

    #[test]
    fn oversized_documents_are_rejected_without_writing() {
        let tmp = TempDir::new();
        let big = "x".repeat(MAX_STORE_BYTES + 1);
        assert!(write_store_file(&tmp.0, "texts", &big).is_err());
        assert_eq!(read_store_file(&tmp.0, "texts").unwrap(), None);
        assert!(fs::read_dir(&tmp.0).unwrap().next().is_none());
    }

    #[test]
    fn active_keyboard_layout_reports_an_eight_digit_klid_on_windows() {
        let result = keyboard_layout::active_klid();
        #[cfg(windows)]
        {
            let klid = result.expect("foreground window layout");
            assert_eq!(klid.len(), 8, "{klid}");
            assert!(klid.chars().all(|c| c.is_ascii_hexdigit()), "{klid}");
        }
        #[cfg(not(windows))]
        assert!(result.is_err());
    }

    #[test]
    fn writes_create_a_missing_directory() {
        let tmp = TempDir::new();
        let nested = tmp.0.join("app.rafale.desktop");
        write_store_file(&nested, "settings", "{}").unwrap();
        assert_eq!(
            read_store_file(&nested, "settings").unwrap().as_deref(),
            Some("{}")
        );
    }

    #[test]
    fn klid_from_utf16_accepts_uppercase_and_lowercase_hex() {
        let upper: Vec<u16> = "0001041F".encode_utf16().collect();
        assert_eq!(klid_from_utf16(&upper).unwrap(), "0001041F");
        let lower: Vec<u16> = "0001041f".encode_utf16().collect();
        assert_eq!(klid_from_utf16(&lower).unwrap(), "0001041F");
    }

    #[test]
    fn klid_from_utf16_rejects_short_or_non_hex_input() {
        let short: Vec<u16> = "0000".encode_utf16().collect();
        assert!(klid_from_utf16(&short).is_err());
        let bad: Vec<u16> = "0001041G".encode_utf16().collect();
        assert!(klid_from_utf16(&bad).is_err());
    }

    #[test]
    fn history_backup_is_an_allowed_store() {
        let tmp = TempDir::new();
        write_store_file(&tmp.0, "history-corrupt", "{}").unwrap();
        assert_eq!(
            read_store_file(&tmp.0, "history-corrupt")
                .unwrap()
                .as_deref(),
            Some("{}")
        );
    }
}
