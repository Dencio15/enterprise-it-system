//! Lets IT see, or see and control, this PC. Only after the person here pressed OK, and with a bar on screen
//! the whole time that stops it. The session runs on its own thread, because Windows calls block.
mod input;
mod prompt;
mod screen;

use serde::Deserialize;
use serde_json::json;
use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender, TryRecvError};
use std::time::{Duration, Instant};
use tokio::sync::mpsc::UnboundedSender;
use tokio_tungstenite::tungstenite::Message;
use tracing::{info, warn};

const ANSWER_TIME: Duration = Duration::from_secs(30);
/// The viewer asks for a picture right after each one, so this long without a word means it is gone.
const SILENCE: Duration = Duration::from_secs(20);
const FRAME_GAP: Duration = Duration::from_millis(80);

#[derive(Deserialize)]
#[serde(tag = "type", rename_all_fields = "camelCase")]
enum ServerMessage {
    #[serde(rename = "remoteStart")]
    Start { session_id: String, user: String, control: bool },
    #[serde(rename = "remoteNext")]
    Next { session_id: String },
    #[serde(rename = "remoteInput")]
    Input { session_id: String, events: Vec<input::Event> },
    #[serde(rename = "remoteEnd")]
    End { session_id: String },
}

enum ToSession {
    Next,
    Input(Vec<input::Event>),
    End,
}

pub struct Remote {
    out: UnboundedSender<Message>,
    session: Option<(String, Sender<ToSession>)>,
}

impl Remote {
    pub fn new(out: UnboundedSender<Message>) -> Self {
        Self { out, session: None }
    }

    /// False when the message is not about remote access.
    pub fn handle(&mut self, text: &str) -> bool {
        let Ok(message) = serde_json::from_str::<ServerMessage>(text) else { return false };
        match message {
            ServerMessage::Start { session_id, user, control } => {
                // Replacing the sender ends a session that was still there
                let (tx, rx) = mpsc::channel();
                self.session = Some((session_id.clone(), tx));
                let out = self.out.clone();
                std::thread::spawn(move || run(&session_id, &user, control, &rx, &out));
            }
            ServerMessage::Next { session_id } => self.pass(&session_id, ToSession::Next),
            ServerMessage::Input { session_id, events } => self.pass(&session_id, ToSession::Input(events)),
            ServerMessage::End { session_id } => self.pass(&session_id, ToSession::End),
        }
        true
    }

    fn pass(&self, id: &str, message: ToSession) {
        if let Some((current, tx)) = &self.session {
            if current == id {
                // Fails only when the session just ended
                let _ = tx.send(message);
            }
        }
    }
}

fn run(id: &str, user: &str, control: bool, rx: &Receiver<ToSession>, out: &UnboundedSender<Message>) {
    let say = |value: serde_json::Value| {
        let _ = out.send(Message::Text(value.to_string()));
    };
    screen::use_real_pixels();
    // It ends up in a window on this PC
    let user: String = user.chars().filter(|c| !c.is_control()).take(60).collect();

    let deadline = Instant::now() + ANSWER_TIME;
    let mut gone = false;
    let allowed = prompt::ask(&user, control, || {
        gone = gone || matches!(rx.try_recv(), Ok(ToSession::End) | Err(TryRecvError::Disconnected));
        gone || Instant::now() >= deadline
    });
    if gone {
        return;
    }
    if !allowed {
        let reason = if Instant::now() >= deadline { "Nobody at the PC answered." } else { "The person at the PC refused." };
        info!("Remote access for {user}: {reason}");
        say(json!({ "type": "remoteAnswer", "sessionId": id, "allowed": false, "reason": reason }));
        return;
    }

    // Before the first picture: no bar, no session
    let Some(bar) = prompt::Bar::show(&user, control) else {
        say(json!({ "type": "remoteAnswer", "sessionId": id, "allowed": false, "reason": "The PC could not show its stop button." }));
        return;
    };
    info!("Remote access started for {user}, control: {control}");
    say(json!({ "type": "remoteAnswer", "sessionId": id, "allowed": true }));

    let mut keyboard = input::Pressed::default();
    let mut wanted = false;
    let mut last_word = Instant::now();
    let mut last_frame = Instant::now();
    let mut warned = false;
    let reason = loop {
        if bar.stopped() {
            break Some("The person at the PC stopped it.");
        }
        match rx.recv_timeout(Duration::from_millis(if wanted { 20 } else { 100 })) {
            Ok(ToSession::Next) => { wanted = true; last_word = Instant::now(); }
            Ok(ToSession::Input(events)) => {
                last_word = Instant::now();
                if control {
                    keyboard.play(&events);
                }
                continue;
            }
            Ok(ToSession::End) | Err(RecvTimeoutError::Disconnected) => break None,
            Err(RecvTimeoutError::Timeout) => {}
        }
        if !wanted && last_word.elapsed() > SILENCE {
            break Some("The viewer stopped answering.");
        }
        if wanted && last_frame.elapsed() >= FRAME_GAP {
            last_frame = Instant::now();
            match screen::capture() {
                Ok(jpeg) => {
                    wanted = false;
                    warned = false;
                    last_word = Instant::now();
                    if out.send(Message::Binary(jpeg)).is_err() {
                        break None;
                    }
                }
                // Locked, or a Windows permission question: Windows hides those screens. Keep trying.
                Err(e) => {
                    if !warned {
                        warn!("No picture: {e:#}");
                        warned = true;
                    }
                    last_frame += Duration::from_millis(400);
                }
            }
        }
    };
    keyboard.release_all();
    drop(bar);
    info!("Remote access ended for {user}: {}", reason.unwrap_or("ended by the viewer or the server"));
    if let Some(reason) = reason {
        say(json!({ "type": "remoteEnded", "sessionId": id, "reason": reason }));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_only_remote_messages() {
        let (tx, _rx) = tokio::sync::mpsc::unbounded_channel();
        let mut remote = Remote::new(tx);
        assert!(!remote.handle(r#"{"type":"command","taskId":"1","action":"restart","payload":{}}"#));
        // For a session that does not exist: understood, and nothing happens
        assert!(remote.handle(r#"{"type":"remoteNext","sessionId":"a"}"#));
        assert!(remote.handle(r#"{"type":"remoteInput","sessionId":"a","events":[{"kind":"key","x":null,"y":null,"button":null,"delta":null,"code":"KeyA","down":true}]}"#));
        assert!(remote.session.is_none());
    }
}
