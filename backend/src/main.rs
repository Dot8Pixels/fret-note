use axum::{http::StatusCode, routing::get, Json, Router};
use serde_json::{json, Value};
use std::{fs, io::ErrorKind, sync::Mutex};
static LOCK: Mutex<()> = Mutex::new(());
const FILE: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/song.json");
const ERROR: StatusCode = StatusCode::INTERNAL_SERVER_ERROR;

use axum::extract::Query;
use std::{collections::HashMap, path::PathBuf};
type Params = Query<HashMap<String, String>>;
type Reply = Result<Json<Value>, StatusCode>;
const DIR: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/songs");
fn path(id: &str) -> Result<PathBuf, StatusCode> {
    if id == "legacy" {
        return Ok(FILE.into());
    }
    if !id.starts_with("song-")
        || !id
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
    {
        return Err(StatusCode::BAD_REQUEST);
    }
    Ok(PathBuf::from(DIR).join(format!("{id}.json")))
}
fn read(id: &str) -> Result<Value, StatusCode> {
    let bytes = fs::read(path(id)?).map_err(|e| {
        if e.kind() == ErrorKind::NotFound {
            StatusCode::NOT_FOUND
        } else {
            ERROR
        }
    })?;
    let data = serde_json::from_slice(&bytes).map_err(|_| ERROR)?;
    validate(&data)?;
    Ok(data)
}
async fn load(Query(q): Params) -> Reply {
    let _guard = LOCK.lock().map_err(|_| ERROR)?;
    if let Some(id) = q.get("id") {
        return read(id).map(Json);
    }
    let mut ids = vec!["legacy".to_string()];
    for entry in fs::read_dir(DIR).map_err(|_| ERROR)? {
        let p = entry.map_err(|_| ERROR)?.path();
        if p.extension().is_some_and(|e| e == "json") {
            if let Some(id) = p
                .file_stem()
                .and_then(|s| s.to_str())
                .filter(|s| s.starts_with("song-"))
            {
                ids.push(id.to_owned())
            }
        }
    }
    ids.sort();
    let rows:Vec<_>=ids.iter().filter_map(|id|{
 let s=read(id).ok()?;
 Some(json!({"id":id,"title":s["title"],"artist":s["artist"],"count":s["bars"].as_array()?.len()}))
 }).collect();
    Ok(Json(json!(rows)))
}
fn validate(song: &Value) -> Result<(), StatusCode> {
    if song.get("artist").is_some_and(|a| !a.is_string()) {
        return Err(StatusCode::UNPROCESSABLE_ENTITY);
    }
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

    Ok(())
}
async fn save(Query(q): Params, Json(song): Json<Value>) -> Reply {
    validate(&song)?;
    let _guard = LOCK.lock().map_err(|_| ERROR)?;
    let id = if let Some(id) = q.get("id") {
        if !path(id)?.is_file() {
            return Err(StatusCode::NOT_FOUND);
        }
        id.clone()
    } else {
        let slug = song["title"]
            .as_str()
            .unwrap()
            .to_ascii_lowercase()
            .split(|c: char| !c.is_ascii_alphanumeric())
            .filter(|s| !s.is_empty())
            .collect::<Vec<_>>()
            .join("-");
        let base = format!("song-{}", slug.chars().take(60).collect::<String>());
        let mut id = base.clone();
        let mut n = 1;
        while path(&id)?.try_exists().map_err(|_| ERROR)? {
            n += 1;
            id = format!("{base}-{n}")
        }
        id
    };
    let dest = path(&id)?;
    let tmp = dest.with_extension("json.tmp");
    fs::write(&tmp, serde_json::to_vec_pretty(&song).map_err(|_| ERROR)?).map_err(|_| ERROR)?;
    fs::rename(tmp, dest).map_err(|_| ERROR)?;
    Ok(Json(json!({"id":id})))
}
async fn remove(Query(q): Params) -> Result<StatusCode, StatusCode> {
    let _guard = LOCK.lock().map_err(|_| ERROR)?;
    let id = q.get("id").ok_or(StatusCode::BAD_REQUEST)?;
    fs::remove_file(path(id)?).map_err(|_| ERROR)?;
    Ok(StatusCode::NO_CONTENT)
}
#[tokio::main]
async fn main() {
    fs::create_dir_all(DIR).unwrap();
    let app = Router::new().route("/api/song", get(load).put(save).delete(remove));
    let listener = tokio::net::TcpListener::bind("127.0.0.1:4100")
        .await
        .unwrap();
    axum::serve(listener, app).await.unwrap();
}
