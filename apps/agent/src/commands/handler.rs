use anyhow::Result;
use serde::Deserialize;
use serde_json::{json, Value};
use tracing::{info, warn};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ServerCommand {
    #[serde(rename = "type")]
    kind: String,
    task_id: Option<String>,
    action: Option<String>,
}

pub async fn handle_command(text: &str) -> Result<Option<String>> {
    let cmd: ServerCommand = serde_json::from_str(text)
        .map_err(|e| anyhow::anyhow!("unparseable command: {e}"))?;

    match cmd.kind.as_str() {
        "command" => dispatch_action(&cmd).await,
        "ack"     => { info!(task_id = ?cmd.task_id, "Received ack"); Ok(None) }
        other     => { warn!("Unknown command type: {other}"); Ok(None) }
    }
}

async fn dispatch_action(cmd: &ServerCommand) -> Result<Option<String>> {
    let action  = cmd.action.as_deref().unwrap_or("");
    let task_id = cmd.task_id.as_deref().unwrap_or("?");

    info!(task_id, action, "Dispatching command");

    let (status, output): (String, String) = match action {
        "shutdown" => {
            #[cfg(windows)]
            std::process::Command::new("shutdown")
                .args(["/s", "/t", "10", "/c", "Enterprise IT remote shutdown"])
                .spawn()
                .map_err(|e| anyhow::anyhow!("shutdown failed: {e}"))?;
            ("completed".to_owned(), "Shutdown scheduled in 10 seconds".to_owned())
        }
        "restart" => {
            #[cfg(windows)]
            std::process::Command::new("shutdown")
                .args(["/r", "/t", "10", "/c", "Enterprise IT remote restart"])
                .spawn()
                .map_err(|e| anyhow::anyhow!("restart failed: {e}"))?;
            ("completed".to_owned(), "Restart scheduled in 10 seconds".to_owned())
        }
        "ping" => {
            ("completed".to_owned(), json!({"pong": true}).to_string())
        }
        "getEventLogs" => get_event_logs().await,
        other => {
            warn!("Unknown action '{other}' for task {task_id}");
            ("failed".to_owned(), "Unknown action".to_owned())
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

async fn get_event_logs() -> (String, String) {
    match fetch_event_logs().await {
        Ok(output) => ("completed".to_owned(), output),
        Err(e)     => ("failed".to_owned(), e.to_string()),
    }
}

async fn fetch_event_logs() -> Result<String> {
    let output = tokio::task::spawn_blocking(|| {
        std::process::Command::new("powershell")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                r#"
Get-WinEvent -LogName System -MaxEvents 50 -ErrorAction SilentlyContinue |
  ForEach-Object {
    [PSCustomObject]@{
      time    = $_.TimeCreated.ToString('yyyy-MM-dd HH:mm:ss')
      level   = $_.LevelDisplayName
      source  = $_.ProviderName
      id      = $_.Id
      message = $_.Message.Substring(0, [Math]::Min(300, $_.Message.Length))
    }
  } | ConvertTo-Json -Compress
"#,
            ])
            .output()
    })
    .await
    .map_err(|e| anyhow::anyhow!("spawn_blocking failed: {e}"))??;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(anyhow::anyhow!("PowerShell error: {stderr}"));
    }

    let stdout = String::from_utf8_lossy(&output.stdout).trim().to_owned();

    // Ensure it's valid JSON (array or object); return as-is for the frontend
    let parsed: Value = serde_json::from_str(&stdout)
        .map_err(|e| anyhow::anyhow!("Failed to parse event log JSON: {e}"))?;

    // Normalise: if PowerShell returned a single object (only 1 event), wrap in array
    let normalised = if parsed.is_object() {
        json!([parsed])
    } else {
        parsed
    };

    Ok(normalised.to_string())
}
