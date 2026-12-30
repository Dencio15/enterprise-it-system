//! What the person at the PC sees: the question, and the bar that stops the session.
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc};
use std::thread::{self, JoinHandle};
use std::time::Duration;
use windows::core::{w, HSTRING};
use windows::Win32::Foundation::{HWND, LPARAM, WPARAM};
use windows::Win32::UI::WindowsAndMessaging::*;

const TITLE: windows::core::PCWSTR = w!("Enterprise IT remote access");

/// True only for a press on OK. Closes by itself, as a no, when `give_up` says so.
pub fn ask(user: &str, control: bool, mut give_up: impl FnMut() -> bool) -> bool {
    let what = if control { "see this screen and use the mouse and keyboard" } else { "see this screen" };
    let text = HSTRING::from(format!(
        "{user} from IT wants to {what}.\n\nPress OK to allow it, or Cancel to refuse.\nYou can stop it at any time with the bar at the bottom of the screen."
    ));
    let answer = thread::spawn(move || unsafe {
        // Cancel is the default button, so an Enter meant for another window does not allow anything
        MessageBoxW(HWND::default(), &text, TITLE, MB_OKCANCEL | MB_DEFBUTTON2 | MB_ICONQUESTION | MB_TOPMOST | MB_SETFOREGROUND) == IDOK
    });
    while !answer.is_finished() {
        if give_up() {
            // Closing this kind of box counts as Cancel
            unsafe {
                let _ = PostMessageW(FindWindowW(w!("#32770"), TITLE), WM_CLOSE, WPARAM(0), LPARAM(0));
            }
        }
        thread::sleep(Duration::from_millis(100));
    }
    answer.join().unwrap_or(false)
}

/// Always on top while someone is watching. The whole bar is one button that stops it.
pub struct Bar {
    stopped: Arc<AtomicBool>,
    close: Arc<AtomicBool>,
    window: Option<JoinHandle<()>>,
}

impl Bar {
    pub fn show(user: &str, control: bool) -> Option<Self> {
        let text = HSTRING::from(format!("{user} can {} this PC. Click here to stop.", if control { "see and control" } else { "see" }));
        let (stopped, close) = (Arc::new(AtomicBool::new(false)), Arc::new(AtomicBool::new(false)));
        let (ready_tx, ready) = mpsc::channel();
        let window = thread::spawn({
            let (stopped, close) = (stopped.clone(), close.clone());
            move || unsafe {
                super::screen::use_real_pixels();
                let (w, h) = (GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN));
                let (bar_w, bar_h) = ((w / 3).max(420).min(w), (h / 24).max(36));
                let bar = CreateWindowExW(
                    WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, w!("BUTTON"), &text, WS_POPUP | WS_VISIBLE,
                    (w - bar_w) / 2, h - bar_h * 3, bar_w, bar_h, None, None, None, None,
                );
                if bar == HWND::default() {
                    return;
                }
                let _ = ready_tx.send(());
                let mut message = MSG::default();
                while !close.load(Ordering::Relaxed) {
                    while PeekMessageW(&mut message, None, 0, 0, PM_REMOVE).as_bool() {
                        if message.message == WM_LBUTTONUP {
                            stopped.store(true, Ordering::Relaxed);
                        }
                        let _ = TranslateMessage(&message);
                        DispatchMessageW(&message);
                    }
                    // Gone in some other way, like Alt+F4: that also means stop
                    if !IsWindow(bar).as_bool() {
                        stopped.store(true, Ordering::Relaxed);
                        return;
                    }
                    thread::sleep(Duration::from_millis(30));
                }
                let _ = DestroyWindow(bar);
            }
        });
        // An error here means the thread ended without a window
        ready.recv().ok()?;
        Some(Self { stopped, close, window: Some(window) })
    }

    pub fn stopped(&self) -> bool {
        self.stopped.load(Ordering::Relaxed) || self.window.as_ref().map_or(true, |w| w.is_finished())
    }
}

impl Drop for Bar {
    fn drop(&mut self) {
        self.close.store(true, Ordering::Relaxed);
        if let Some(window) = self.window.take() {
            let _ = window.join();
        }
    }
}
