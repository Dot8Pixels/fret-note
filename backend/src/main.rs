use axum::{http::StatusCode, routing::get, Json, Router};
use serde_json::{json, Value};
use std::{fs, io::ErrorKind, sync::Mutex};
static LOCK: Mutex<()> = Mutex::new(());
const FILE: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/song.json");
const ERROR: StatusCode = StatusCode::INTERNAL_SERVER_ERROR;
async fn load() -> Result<Json<Value>, StatusCode> {
    match fs::read(FILE) {
        Ok(bytes) => serde_json::from_slice(&bytes).map(Json).map_err(|_| ERROR),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(Json(Value::Null)),
        Err(_) => Err(ERROR),
    }
}
async fn save(Json(song): Json<Value>) -> Result<Json<Value>, StatusCode> {
    if !song["title"].as_str().is_some_and(|t| !t.trim().is_empty())
        || !song["bars"].as_array().is_some_and(|bars| {
            !bars.is_empty()
                && bars.iter().all(|b| {
                    b["chord"].is_string()
                        && b["cols"].as_array().is_some_and(|cols| {
                            !cols.is_empty()
                                && cols.iter().all(|c| {
                                    c.as_array().is_some_and(|a| {
                                        a.len() == 6
                                            && a.iter().all(|v| {
                                                v.is_null()
                                                    || v == "x"
                                                    || v.as_u64().is_some_and(|n| n <= 24)
                                            })
                                    })
                                })
                        })
                })
        })
    {
        return Err(StatusCode::UNPROCESSABLE_ENTITY);
    }
    let _guard = LOCK.lock().map_err(|_| ERROR)?;
    let tmp = format!("{FILE}.tmp");
    fs::write(&tmp, song.to_string()).map_err(|_| ERROR)?;
    fs::rename(tmp, FILE).map_err(|_| ERROR)?;
    Ok(Json(json!({"saved":true})))
}
#[tokio::main]
async fn main() {
    let app = Router::new().route("/api/song", get(load).put(save));
    let listener = tokio::net::TcpListener::bind("127.0.0.1:4100")
        .await
        .unwrap();
    axum::serve(listener, app).await.unwrap();
}
