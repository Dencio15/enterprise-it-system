use anyhow::Result;
use serde::Deserialize;
use serde_json::json;
use tracing::{info, warn};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ServerCommand {
    #[serde(rename = "type")]
    kind: String,
    task_id: Option<String>,
    action: Option<String>,
}

/// Returns the JSON string to send back as a `taskResult` message, if any.
pub fn handle_command(text: &str) -> Result<Option<String>> {
    let cmd: ServerCommand = serde_json::from_str(text)
        .map_err(|e| anyhow::anyhow!("unparseable command: {e}"))?;

    match cmd.kind.as_str() {
        "command" => dispatch_action(&cmd),
        "ack"     => { info!(task_id = ?cmd.task_id, "Received ack"); Ok(None) }
        other     => { warn!("Unknown command type: {other}"); Ok(None) }
    }
}

fn dispatch_action(cmd: &ServerCommand) -> Result<Option<String>> {
    let action  = cmd.action.as_deref().unwrap_or("");
    let task_id = cmd.task_id.as_deref().unwrap_or("?");

    info!(task_id, action, "Dispatching command");

    let (status, output) = match action {
        "shutdown" => {
            #[cfg(windows)]
            std::process::Command::new("shutdown")
                .args(["/s", "/t", "10", "/c", "Enterprise IT remote shutdown"])
                .spawn()
                .map_err(|e| anyhow::anyhow!("shutdown failed: {e}"))?;
            ("completed", "Shutdown scheduled in 10 seconds")
        }
        "restart" => {
            #[cfg(windows)]
            std::process::Command::new("shutdown")
                .args(["/r", "/t", "10", "/c", "Enterprise IT remote restart"])
                .spawn()
                .map_err(|e| anyhow::anyhow!("restart failed: {e}"))?;
            ("completed", "Restart scheduled in 10 seconds")
        }
        other => {
            warn!("Unknown action '{other}' for task {task_id}");
            ("failed", "Unknown action")
        }
    };

    let reply = json!({
        "type":   "taskResult",
        "taskId": task_id,
        "status": status,
        "output": output,
    });

    Ok(Some(reply.to_string()))
}
