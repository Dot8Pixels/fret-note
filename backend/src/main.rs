use axum::{http::StatusCode, routing::get, Json, Router};
use serde_json::{json, Value};
use std::{fs, io::ErrorKind, sync::Mutex};
static LOCK: Mutex<()> = Mutex::new(());
const FILE: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/song.json");
const ERROR: StatusCode = StatusCode::INTERNAL_SERVER_ERROR;
#[test]
fn reports_full_disk() {
    assert_eq!(
        storage_error(ErrorKind::StorageFull.into()),
        StatusCode::INSUFFICIENT_STORAGE
    );
}
fn storage_error(error: std::io::Error) -> StatusCode {
    match error.kind() {
        ErrorKind::StorageFull | ErrorKind::QuotaExceeded => StatusCode::INSUFFICIENT_STORAGE,
        ErrorKind::PermissionDenied => StatusCode::FORBIDDEN,
        ErrorKind::NotFound => StatusCode::NOT_FOUND,
        _ => ERROR,
    }
}

use axum::extract::Query;
use std::{collections::HashMap, path::PathBuf};
type Params = Query<HashMap<String, String>>;
type Reply = Result<Json<Value>, StatusCode>;
const DIR: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/songs");

#[test]
fn safe_titles() {
    assert_eq!(filename(" ได้อย่างเสียอย่าง "), "ได้อย่างเสียอย่าง");
    assert_eq!(filename("My Song: 1?"), "My Song 1");
    assert_eq!(filename("NUL"), "_NUL");
    assert_eq!(filename("../"), "Untitled");
}
fn filename(title: &str) -> String {
    let mut name = String::new();
    for c in title
        .trim()
        .chars()
        .filter(|c| !c.is_control() && !r#"<>:"/\|?*"#.contains(*c))
    {
        if name.len() + c.len_utf8() > 225 || name.encode_utf16().count() + c.len_utf16() > 140 {
            break;
        }
        name.push(c)
    }
    let name = name.trim().trim_end_matches([' ', '.']);
    if name.is_empty() {
        return "Untitled".into();
    }
    let stem = name.split('.').next().unwrap().trim().to_uppercase();
    if matches!(
        stem.as_str(),
        "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$"
    ) || ["COM", "LPT"].iter().any(|prefix| {
        stem.strip_prefix(prefix)
            .is_some_and(|n| n.chars().count() == 1 && "123456789¹²³".contains(n))
    }) {
        return format!("_{name}");
    }
    name.into()
}
fn destination(
    dir: &std::path::Path,
    title: &str,
    old: Option<&std::path::Path>,
) -> Result<PathBuf, StatusCode> {
    let base = filename(title);
    for n in 1u64.. {
        let name = if n == 1 {
            base.clone()
        } else {
            format!("{base} ({n})")
        };
        let candidate = dir.join(format!("{name}.json"));
        if old == Some(candidate.as_path()) || !candidate.try_exists().map_err(storage_error)? {
            return Ok(candidate);
        }
    }
    unreachable!()
}
struct Entry {
    id: String,
    file: PathBuf,
    song: Value,
    original: bool,
}
fn library() -> Result<Vec<Entry>, StatusCode> {
    let mut files = vec![];
    for entry in fs::read_dir(DIR).map_err(storage_error)? {
        let entry = entry.map_err(storage_error)?;
        if entry.file_type().map_err(storage_error)?.is_file()
            && entry.path().extension().is_some_and(|e| e == "json")
        {
            files.push(entry.path())
        }
    }
    if std::path::Path::new(FILE).is_file() {
        files.push(FILE.into())
    }
    files.sort();
    let mut entries = Vec::new();
    for file in files {
        let Ok(mut song) =
            serde_json::from_slice::<Value>(&fs::read(&file).map_err(storage_error)?)
        else {
            continue;
        };
        if validate(&song).is_err() {
            continue;
        }
        let stored = song.as_object_mut().unwrap().remove("_fileId");
        let stem = file.file_stem().unwrap().to_string_lossy();
        let original =
            stored.is_none() && (file == PathBuf::from(FILE) || stem.starts_with("song-"));
        let id = match stored.as_ref().and_then(Value::as_str) {
            Some(id) => id.to_owned(),
            None if file == PathBuf::from(FILE) => "legacy".into(),
            None if original => stem.into_owned(),
            None => format!("import-{stem}"),
        };
        entries.push(Entry {
            id,
            file,
            song,
            original,
        })
    }
    Ok(entries)
}
fn find(id: &str) -> Result<Entry, StatusCode> {
    let mut matches = library()?.into_iter().filter(|e| e.id == id);
    let entry = matches.next().ok_or(StatusCode::NOT_FOUND)?;
    if matches.next().is_some() {
        return Err(StatusCode::CONFLICT);
    }
    Ok(entry)
}
async fn load(Query(q): Params) -> Reply {
    let _guard = LOCK.lock().map_err(|_| ERROR)?;
    if let Some(id) = q.get("id") {
        return Ok(Json(find(id)?.song));
    }
    let rows:Vec<_>=library()?.into_iter().map(|entry|{
 let s=entry.song;
 json!({"id":entry.id,"filename":entry.file.file_name().unwrap().to_string_lossy(),"title":s["title"],"artist":s["artist"],"count":s["bars"].as_array().unwrap().len()})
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

    let old = q.get("id").map(|id| find(id)).transpose()?;
    let id = old.as_ref().map(|e| e.id.clone()).unwrap_or_else(|| {
        format!(
            "song-{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        )
    });
    write_song(song, &id, old.as_ref())?;
    Ok(Json(json!({"id":id})))
}
fn write_song(mut song: Value, id: &str, entry: Option<&Entry>) -> Result<(), StatusCode> {
    let old = entry.map(|e| e.file.as_path());
    let dest =
        if let Some(existing) = entry.filter(|e| !e.original && e.song["title"] == song["title"]) {
            existing.file.clone()
        } else {
            destination(
                std::path::Path::new(DIR),
                song["title"].as_str().unwrap(),
                old,
            )?
        };
    song["_fileId"] = json!(id);
    let tmp = dest.with_extension("json.tmp");
    let bytes = serde_json::to_vec_pretty(&song).map_err(|_| ERROR)?;
    if let Err(error) = fs::write(&tmp, bytes).and_then(|_| fs::rename(&tmp, &dest)) {
        let _ = fs::remove_file(tmp);
        return Err(storage_error(error));
    }
    if let Some(previous) = old.filter(|p| *p != dest) {
        if let Err(e) = fs::remove_file(previous) {
            let _ = fs::remove_file(dest);
            return Err(storage_error(e));
        }
    }
    Ok(())
}
async fn remove(Query(q): Params) -> Result<StatusCode, StatusCode> {
    let _guard = LOCK.lock().map_err(|_| ERROR)?;
    let id = q.get("id").ok_or(StatusCode::BAD_REQUEST)?;
    fs::remove_file(find(id)?.file).map_err(storage_error)?;
    Ok(StatusCode::NO_CONTENT)
}
#[tokio::main]
async fn main() {
    fs::create_dir_all(DIR).unwrap();
    let app = Router::new()
        .route(
            "/api/health",
            get(|| async { Json(json!({"service": "fretnote-api"})) }),
        )
        .route("/api/song", get(load).put(save).delete(remove));
    let listener = tokio::net::TcpListener::bind("127.0.0.1:4100")
        .await
        .unwrap();
    for entry in library().unwrap().into_iter().filter(|e| e.original) {
        if let Err(status) = write_song(entry.song.clone(), &entry.id, Some(&entry)) {
            eprintln!("Could not migrate {:?}: {status}", entry.file);
        }
    }
    axum::serve(listener, app).await.unwrap();
}
