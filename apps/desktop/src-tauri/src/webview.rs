//! The window must not feel like a browser (T77): no autofill or "save password" bubbles, no browser
//! context menu, reload/print/find keys, status bar, swipe navigation or built-in error page, and no
//! permission prompts. Permissions are answered silently: the app's own origin gets the microphone
//! (voice) and clipboard reading; everything else is denied without a dialog.

/// Origins that are the app itself (bundled build, and the Vite dev server in `pnpm demo`).
#[cfg(any(windows, test))]
const APP_ORIGINS: [&str; 5] = [
    "tauri://localhost",
    "http://tauri.localhost",
    "https://tauri.localhost",
    "http://localhost:1420",
    "http://127.0.0.1:1420",
];

/// What the app may use without asking.
#[cfg(any(windows, test))]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Wanted {
    Microphone,
    ClipboardRead,
    Other,
}

/// True when `uri` is a page of the app (same scheme, host and port as one of [`APP_ORIGINS`]).
#[cfg(any(windows, test))]
pub fn is_app_origin(uri: &str) -> bool {
    APP_ORIGINS.iter().any(|origin| {
        uri.strip_prefix(origin).is_some_and(|rest| {
            rest.is_empty()
                || rest.starts_with('/')
                || rest.starts_with('?')
                || rest.starts_with('#')
        })
    })
}

/// Allow (true) or deny (false), never "ask": a prompt is exactly what T77 removes.
#[cfg(any(windows, test))]
pub fn allow(wanted: Wanted, uri: &str) -> bool {
    matches!(wanted, Wanted::Microphone | Wanted::ClipboardRead) && is_app_origin(uri)
}

#[cfg(windows)]
pub fn harden(window: &tauri::WebviewWindow) {
    let result = window.with_webview(|webview| {
        // SAFETY: WebView2 COM calls on the controller Tauri hands us, on its UI thread.
        if let Err(error) = unsafe { windows_impl::apply(&webview.controller()) } {
            eprintln!("orbit-desktop: could not apply the WebView settings: {error}");
        }
    });
    if let Err(error) = result {
        eprintln!("orbit-desktop: could not reach the WebView: {error}");
    }
}

#[cfg(not(windows))]
pub fn harden(_window: &tauri::WebviewWindow) {}

#[cfg(windows)]
mod windows_impl {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2Controller, ICoreWebView2Settings3, ICoreWebView2Settings4,
        ICoreWebView2Settings6, COREWEBVIEW2_PERMISSION_KIND,
        COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ, COREWEBVIEW2_PERMISSION_KIND_MICROPHONE,
        COREWEBVIEW2_PERMISSION_STATE_ALLOW, COREWEBVIEW2_PERMISSION_STATE_DENY,
    };
    use webview2_com::{take_pwstr, PermissionRequestedEventHandler};
    use windows_core::{Interface, PWSTR};

    use super::{allow, Wanted};

    fn wanted(kind: COREWEBVIEW2_PERMISSION_KIND) -> Wanted {
        if kind == COREWEBVIEW2_PERMISSION_KIND_MICROPHONE {
            Wanted::Microphone
        } else if kind == COREWEBVIEW2_PERMISSION_KIND_CLIPBOARD_READ {
            Wanted::ClipboardRead
        } else {
            Wanted::Other
        }
    }

    /// # Safety
    /// Must run on the WebView's UI thread (inside `with_webview`).
    pub unsafe fn apply(controller: &ICoreWebView2Controller) -> windows_core::Result<()> {
        let core = unsafe { controller.CoreWebView2()? };
        let settings = unsafe { core.Settings()? };
        unsafe {
            settings.SetAreDefaultContextMenusEnabled(false)?;
            settings.SetIsStatusBarEnabled(false)?;
            settings.SetIsBuiltInErrorPageEnabled(false)?;
            // Developer tools stay in `pnpm demo` (debug build) and go away in the installed app.
            settings.SetAreDevToolsEnabled(cfg!(debug_assertions))?;
        }
        // Newer interfaces: skip quietly on an older runtime instead of failing the whole setup.
        if let Ok(settings) = settings.cast::<ICoreWebView2Settings3>() {
            // Reload, print, find, devtools keys… Text editing keys (copy, paste, undo) are not
            // browser accelerators and keep working; the app's own shortcuts are page events.
            unsafe { settings.SetAreBrowserAcceleratorKeysEnabled(false)? };
        }
        if let Ok(settings) = settings.cast::<ICoreWebView2Settings4>() {
            unsafe {
                settings.SetIsGeneralAutofillEnabled(false)?;
                settings.SetIsPasswordAutosaveEnabled(false)?;
            }
        }
        if let Ok(settings) = settings.cast::<ICoreWebView2Settings6>() {
            unsafe { settings.SetIsSwipeNavigationEnabled(false)? };
        }

        let handler = PermissionRequestedEventHandler::create(Box::new(|_sender, args| {
            let Some(args) = args else { return Ok(()) };
            let mut kind = COREWEBVIEW2_PERMISSION_KIND::default();
            let mut uri = PWSTR::null();
            unsafe {
                args.PermissionKind(&mut kind)?;
                args.Uri(&mut uri)?;
            }
            let uri = take_pwstr(uri);
            let state = if allow(wanted(kind), &uri) {
                COREWEBVIEW2_PERMISSION_STATE_ALLOW
            } else {
                COREWEBVIEW2_PERMISSION_STATE_DENY
            };
            unsafe { args.SetState(state) }
        }));
        let mut token = 0i64;
        unsafe { core.add_PermissionRequested(&handler, &mut token)? };
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_app_origin_counts_as_the_app() {
        assert!(is_app_origin("tauri://localhost"));
        assert!(is_app_origin("http://tauri.localhost/index.html"));
        assert!(is_app_origin("http://localhost:1420/"));
        assert!(!is_app_origin("http://localhost:14200/"));
        assert!(!is_app_origin("http://tauri.localhost.evil.example/"));
        assert!(!is_app_origin("https://example.org/"));
        assert!(!is_app_origin(""));
    }

    #[test]
    fn the_microphone_and_clipboard_are_allowed_for_the_app_only_and_the_rest_denied() {
        assert!(allow(Wanted::Microphone, "http://tauri.localhost/"));
        assert!(allow(Wanted::ClipboardRead, "tauri://localhost"));
        assert!(!allow(Wanted::Microphone, "https://example.org/"));
        assert!(!allow(Wanted::Other, "http://tauri.localhost/"));
    }
}
