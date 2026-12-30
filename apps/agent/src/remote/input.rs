//! Plays the viewer's mouse and keyboard here.
use serde::Deserialize;
use std::collections::HashSet;
use windows::Win32::UI::Input::KeyboardAndMouse::*;

#[derive(Deserialize, Debug, Default)]
pub struct Event {
    kind: String,
    x: Option<f64>,
    y: Option<f64>,
    button: Option<u8>,
    delta: Option<f64>,
    code: Option<String>,
    down: Option<bool>,
}

/// Remembers what is held down, so nothing stays pressed after the session.
#[derive(Default)]
pub struct Pressed {
    keys: HashSet<(u16, bool)>,
    buttons: HashSet<u8>,
}

impl Pressed {
    pub fn play(&mut self, events: &[Event]) {
        let inputs: Vec<INPUT> = events.iter().filter_map(|e| self.translate(e)).collect();
        send(&inputs);
    }

    pub fn release_all(&mut self) {
        let mut inputs: Vec<INPUT> = self.keys.drain().map(|(scan, extended)| key(scan, extended, false)).collect();
        inputs.extend(self.buttons.drain().filter_map(|b| button(b, false)));
        send(&inputs);
    }

    /// None for anything unknown or incomplete.
    fn translate(&mut self, e: &Event) -> Option<INPUT> {
        match e.kind.as_str() {
            "move" => {
                let part = |v: f64| (v.is_finite()).then(|| (v.clamp(0.0, 1.0) * 65535.0) as i32);
                Some(mouse(part(e.x?)?, part(e.y?)?, 0, MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE))
            }
            "down" | "up" => {
                let (b, down) = (e.button?, e.kind == "down");
                let input = button(b, down)?;
                if down { self.buttons.insert(b); } else { self.buttons.remove(&b); }
                Some(input)
            }
            // Down the page is positive in a browser and negative in Windows
            "wheel" => Some(mouse(0, 0, (-e.delta?.clamp(-10.0, 10.0) * 120.0) as i32, MOUSEEVENTF_WHEEL)),
            "key" => {
                let (scan, extended) = scan_code(e.code.as_deref()?)?;
                let down = e.down?;
                if down { self.keys.insert((scan, extended)); } else { self.keys.remove(&(scan, extended)); }
                Some(key(scan, extended, down))
            }
            _ => None,
        }
    }
}

fn send(inputs: &[INPUT]) {
    if !inputs.is_empty() {
        unsafe { SendInput(inputs, std::mem::size_of::<INPUT>() as i32) };
    }
}

fn mouse(dx: i32, dy: i32, data: i32, flags: MOUSE_EVENT_FLAGS) -> INPUT {
    INPUT { r#type: INPUT_MOUSE, Anonymous: INPUT_0 { mi: MOUSEINPUT { dx, dy, mouseData: data as u32, dwFlags: flags, time: 0, dwExtraInfo: 0 } } }
}

/// Numbers as in the browser: 0 left, 1 middle, 2 right.
fn button(number: u8, down: bool) -> Option<INPUT> {
    let flags = match (number, down) {
        (0, true) => MOUSEEVENTF_LEFTDOWN,
        (0, false) => MOUSEEVENTF_LEFTUP,
        (1, true) => MOUSEEVENTF_MIDDLEDOWN,
        (1, false) => MOUSEEVENTF_MIDDLEUP,
        (2, true) => MOUSEEVENTF_RIGHTDOWN,
        (2, false) => MOUSEEVENTF_RIGHTUP,
        _ => return None,
    };
    Some(mouse(0, 0, 0, flags))
}

fn key(scan: u16, extended: bool, down: bool) -> INPUT {
    let mut flags = KEYEVENTF_SCANCODE;
    if extended { flags |= KEYEVENTF_EXTENDEDKEY; }
    if !down { flags |= KEYEVENTF_KEYUP; }
    INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki: KEYBDINPUT { wVk: VIRTUAL_KEY(0), wScan: scan, dwFlags: flags, time: 0, dwExtraInfo: 0 } } }
}

/// The place of a key on the keyboard, by its KeyboardEvent.code name. The bool marks the keys Windows calls extended.
/// The letter it types depends on the keyboard layout set on this PC.
fn scan_code(code: &str) -> Option<(u16, bool)> {
    // Rows of neighbouring keys, starting at a number
    const ROWS: [(u16, &str); 6] = [
        (0x02, "Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace Tab"),
        (0x10, "KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Enter ControlLeft"),
        (0x1E, "KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Backquote ShiftLeft Backslash"),
        (0x2C, "KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight NumpadMultiply AltLeft Space CapsLock"),
        (0x3B, "F1 F2 F3 F4 F5 F6 F7 F8 F9 F10"),
        (0x46, "ScrollLock Numpad7 Numpad8 Numpad9 NumpadSubtract Numpad4 Numpad5 Numpad6 NumpadAdd Numpad1 Numpad2 Numpad3 Numpad0 NumpadDecimal"),
    ];
    for (start, row) in ROWS {
        if let Some(i) = row.split(' ').position(|name| name == code) {
            return Some((start + i as u16, false));
        }
    }
    Some(match code {
        "Escape" => (0x01, false),
        "IntlBackslash" => (0x56, false),
        "F11" => (0x57, false),
        "F12" => (0x58, false),
        "NumLock" => (0x45, true),
        "NumpadEnter" => (0x1C, true),
        "NumpadDivide" => (0x35, true),
        "ControlRight" => (0x1D, true),
        "AltRight" => (0x38, true),
        "PrintScreen" => (0x37, true),
        "Home" => (0x47, true),
        "ArrowUp" => (0x48, true),
        "PageUp" => (0x49, true),
        "ArrowLeft" => (0x4B, true),
        "ArrowRight" => (0x4D, true),
        "End" => (0x4F, true),
        "ArrowDown" => (0x50, true),
        "PageDown" => (0x51, true),
        "Insert" => (0x52, true),
        "Delete" => (0x53, true),
        "MetaLeft" => (0x5B, true),
        "MetaRight" => (0x5C, true),
        "ContextMenu" => (0x5D, true),
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_keys_at_the_end_of_each_row() {
        for (code, scan) in [("Tab", 0x0F), ("KeyQ", 0x10), ("ControlLeft", 0x1D), ("Backslash", 0x2B), ("ShiftRight", 0x36), ("CapsLock", 0x3A), ("F10", 0x44), ("Numpad0", 0x52), ("NumpadDecimal", 0x53)] {
            assert_eq!(scan_code(code), Some((scan, false)), "{code}");
        }
        assert_eq!(scan_code("Delete"), Some((0x53, true)));
        assert_eq!(scan_code("Nonsense"), None);
    }

    /// Only translates. Nothing is pressed on this PC.
    #[test]
    fn remembers_what_is_held_and_drops_bad_events() {
        let mut p = Pressed::default();
        let key = |code: &str, down| Event { kind: "key".into(), code: Some(code.into()), down: Some(down), ..Default::default() };
        assert!(p.translate(&key("ShiftLeft", true)).is_some());
        assert!(p.translate(&key("KeyA", true)).is_some());
        assert!(p.translate(&key("KeyA", false)).is_some());
        assert_eq!(p.keys, HashSet::from([(0x2A, false)]));
        assert!(p.translate(&Event { kind: "down".into(), button: Some(9), ..Default::default() }).is_none());
        assert!(p.translate(&Event { kind: "move".into(), x: Some(f64::NAN), y: Some(0.0), ..Default::default() }).is_none());
        assert!(p.translate(&Event { kind: "move".into(), x: Some(0.5), ..Default::default() }).is_none());
        assert!(p.buttons.is_empty());
    }
}
