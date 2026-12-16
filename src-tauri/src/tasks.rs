//! Demo backend for the Tasks screen: a SQLite table of 50,000 tasks served page by page through
//! the shared data-table query builder (`data_table.rs`).

use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::types::Value;
use rusqlite::{Connection, OptionalExtension, Row, params, params_from_iter};
use serde::{Deserialize, Serialize};
use tauri::State;

use crate::data_table::{
    self, ColumnKind, ColumnSpec, DAY_MS, DataTableError, DataTablePage, DataTableQuery, TableSpec,
};

pub const SEED_COUNT: u32 = 50_000;

/// The columns the client may filter, search and sort by: the allow-list for SQL.
const TASKS: TableSpec = TableSpec {
    from: "tasks",
    id_sql: "id",
    tiebreak_sql: "seq",
    columns: &[
        ColumnSpec {
            id: "code",
            sql: "code",
            kind: ColumnKind::Text,
            searchable: true,
            sortable: true,
            // "TASK-10000" must sort after "TASK-9999".
            sort_sql: Some("seq"),
        },
        ColumnSpec {
            id: "title",
            sql: "title",
            kind: ColumnKind::Text,
            searchable: true,
            sortable: true,
            sort_sql: None,
        },
        ColumnSpec {
            id: "status",
            sql: "status",
            kind: ColumnKind::Enum,
            searchable: true,
            sortable: true,
            sort_sql: None,
        },
        ColumnSpec {
            id: "priority",
            sql: "priority",
            kind: ColumnKind::Enum,
            searchable: true,
            sortable: true,
            sort_sql: None,
        },
        ColumnSpec {
            id: "estimatedHours",
            sql: "estimated_hours",
            kind: ColumnKind::Number,
            searchable: false,
            sortable: true,
            sort_sql: None,
        },
        ColumnSpec {
            id: "createdAt",
            sql: "created_at",
            kind: ColumnKind::Date,
            searchable: false,
            sortable: true,
            sort_sql: None,
        },
    ],
};

const SELECT: &str = "id, code, title, label, status, priority, estimated_hours, created_at";

const STATUSES: [&str; 4] = ["todo", "in-progress", "done", "canceled"];
const PRIORITIES: [&str; 3] = ["low", "medium", "high"];
const LABELS: [&str; 4] = ["bug", "feature", "enhancement", "documentation"];
const VERBS: [&str; 8] = [
    "Fix", "Add", "Refactor", "Document", "Speed up", "Redesign", "Test", "Audit",
];
const SUBJECTS: [&str; 12] = [
    "receipt printing",
    "barcode scanner input",
    "cash drawer kick",
    "refund flow",
    "loyalty points",
    "end-of-day report",
    "tax rounding",
    "offline sync",
    "split payments",
    "low stock alerts",
    "customer lookup",
    "discount codes",
];

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    id: String,
    code: String,
    title: String,
    label: String,
    status: String,
    priority: String,
    estimated_hours: f64,
    /// Epoch milliseconds.
    created_at: i64,
}

fn task_from_row(row: &Row<'_>) -> rusqlite::Result<Task> {
    Ok(Task {
        id: row.get(0)?,
        code: row.get(1)?,
        title: row.get(2)?,
        label: row.get(3)?,
        status: row.get(4)?,
        priority: row.get(5)?,
        estimated_hours: row.get(6)?,
        created_at: row.get(7)?,
    })
}

/// Errors reach the frontend as their message.
#[derive(Debug)]
pub struct CommandError(String);

impl Serialize for CommandError {
    fn serialize<S: serde::Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.0)
    }
}

impl From<DataTableError> for CommandError {
    fn from(error: DataTableError) -> Self {
        CommandError(error.to_string())
    }
}

impl From<rusqlite::Error> for CommandError {
    fn from(error: rusqlite::Error) -> Self {
        CommandError(format!("Database error: {error}"))
    }
}

/// The tasks database, opened (and seeded) on first use so app start stays fast.
pub struct TasksDb {
    path: PathBuf,
    conn: Mutex<Option<Connection>>,
}

impl TasksDb {
    pub fn new(path: PathBuf) -> Self {
        TasksDb {
            path,
            conn: Mutex::new(None),
        }
    }

    fn with<T>(
        &self,
        run: impl FnOnce(&mut Connection) -> Result<T, CommandError>,
    ) -> Result<T, CommandError> {
        let mut guard = self
            .conn
            .lock()
            .map_err(|_| CommandError("The tasks database is unavailable.".into()))?;
        if guard.is_none() {
            if let Some(dir) = self.path.parent() {
                std::fs::create_dir_all(dir).map_err(|error| {
                    CommandError(format!("Couldn't create data folder: {error}"))
                })?;
            }
            let mut conn = Connection::open(&self.path)?;
            migrate_and_seed(&mut conn)?;
            *guard = Some(conn);
        }
        match guard.as_mut() {
            Some(conn) => run(conn),
            None => Err(CommandError("The tasks database is unavailable.".into())),
        }
    }
}

/// The same seeded generator as `generateTasks` in src/features/tasks/data.ts (mulberry32).
struct Mulberry32(u32);

impl Mulberry32 {
    fn next(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6d2b_79f5);
        let state = self.0;
        let mut t = (state ^ (state >> 15)).wrapping_mul(1 | state);
        t = t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t)) ^ t;
        f64::from(t ^ (t >> 14)) / 4_294_967_296.0
    }

    fn pick<'a>(&mut self, items: &[&'a str]) -> &'a str {
        // `next()` is in [0, 1), so the index is always in bounds.
        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
        let index = (self.next() * items.len() as f64) as usize;
        items
            .get(index)
            .or(items.first())
            .copied()
            .unwrap_or_default()
    }
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| i64::try_from(elapsed.as_millis()).unwrap_or(i64::MAX))
        .unwrap_or(0)
}

fn migrate_and_seed(conn: &mut Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "PRAGMA journal_mode = WAL;
         CREATE TABLE IF NOT EXISTS tasks (
             seq INTEGER PRIMARY KEY,
             id TEXT NOT NULL UNIQUE,
             code TEXT NOT NULL,
             title TEXT NOT NULL,
             label TEXT NOT NULL,
             status TEXT NOT NULL,
             priority TEXT NOT NULL,
             estimated_hours REAL NOT NULL,
             created_at INTEGER NOT NULL
         );
         CREATE INDEX IF NOT EXISTS tasks_status ON tasks (status);
         CREATE INDEX IF NOT EXISTS tasks_priority ON tasks (priority);
         CREATE INDEX IF NOT EXISTS tasks_created_at ON tasks (created_at);",
    )?;
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM tasks", [], |row| row.get(0))?;
    if count > 0 {
        return Ok(());
    }

    let mut random = Mulberry32(42);
    let now = now_ms();
    let tx = conn.transaction()?;
    {
        let mut insert = tx.prepare(&format!(
            "INSERT INTO tasks (seq, {SELECT}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
        ))?;
        for index in 0..SEED_COUNT {
            let title = format!("{} {}", random.pick(&VERBS), random.pick(&SUBJECTS));
            let label = random.pick(&LABELS);
            let status = random.pick(&STATUSES);
            let priority = random.pick(&PRIORITIES);
            let hours = (random.next() * 24.0 * 2.0).round() / 2.0;
            #[allow(clippy::cast_possible_truncation)]
            let days = (random.next() * 180.0).floor() as i64;
            #[allow(clippy::cast_possible_truncation)]
            let minutes = (random.next() * 1440.0).floor() as i64;
            insert.execute(params![
                index + 1,
                format!("task-{}", index + 1),
                format!("TASK-{}", 1000 + index),
                title,
                label,
                status,
                priority,
                hours,
                now - days * DAY_MS - minutes * 60_000,
            ])?;
        }
    }
    tx.commit()
}

/// One page of tasks with counts, for the data table in server mode.
#[tauri::command]
pub async fn get_tasks(
    db: State<'_, TasksDb>,
    query: DataTableQuery,
) -> Result<DataTablePage<Task>, CommandError> {
    db.with(|conn| {
        Ok(data_table::fetch_page(
            conn,
            &TASKS,
            SELECT,
            &query,
            task_from_row,
        )?)
    })
}

/// Ids of every task matching the query, for "select all matching rows".
#[tauri::command]
pub async fn get_task_ids(
    db: State<'_, TasksDb>,
    query: DataTableQuery,
) -> Result<Vec<String>, CommandError> {
    db.with(|conn| Ok(data_table::fetch_ids(conn, &TASKS, &query)?))
}

#[derive(Debug, Deserialize)]
pub struct TaskPatch {
    status: Option<String>,
    priority: Option<String>,
}

/// SQLite's default limit on bound variables is 32,766; stay far below it.
const ID_CHUNK: usize = 500;

fn run_for_ids(
    conn: &mut Connection,
    ids: &[String],
    sql_prefix: &str,
    leading: &[Value],
) -> Result<usize, CommandError> {
    let tx = conn.transaction()?;
    let mut changed = 0;
    for chunk in ids.chunks(ID_CHUNK) {
        let sql = format!(
            "{sql_prefix} WHERE id IN ({})",
            vec!["?"; chunk.len()].join(", ")
        );
        let values = leading
            .iter()
            .cloned()
            .chain(chunk.iter().map(|id| Value::Text(id.clone())));
        changed += tx.execute(&sql, params_from_iter(values))?;
    }
    tx.commit()?;
    Ok(changed)
}

/// Sets status and/or priority on the given tasks. Returns how many changed.
#[tauri::command]
pub async fn update_tasks(
    db: State<'_, TasksDb>,
    ids: Vec<String>,
    patch: TaskPatch,
) -> Result<usize, CommandError> {
    let mut assignments = Vec::new();
    let mut values = Vec::new();
    if let Some(status) = patch.status {
        if !STATUSES.contains(&status.as_str()) {
            return Err(CommandError(format!("Unknown status \"{status}\"")));
        }
        assignments.push("status = ?");
        values.push(Value::Text(status));
    }
    if let Some(priority) = patch.priority {
        if !PRIORITIES.contains(&priority.as_str()) {
            return Err(CommandError(format!("Unknown priority \"{priority}\"")));
        }
        assignments.push("priority = ?");
        values.push(Value::Text(priority));
    }
    if assignments.is_empty() || ids.is_empty() {
        return Ok(0);
    }
    let prefix = format!("UPDATE tasks SET {}", assignments.join(", "));
    db.with(|conn| run_for_ids(conn, &ids, &prefix, &values))
}

/// Deletes the given tasks. Returns how many were removed.
#[tauri::command]
pub async fn delete_tasks(db: State<'_, TasksDb>, ids: Vec<String>) -> Result<usize, CommandError> {
    db.with(|conn| run_for_ids(conn, &ids, "DELETE FROM tasks", &[]))
}

/// Copies a task (new id and code, created now) and returns the copy.
#[tauri::command]
pub async fn duplicate_task(db: State<'_, TasksDb>, id: String) -> Result<Task, CommandError> {
    db.with(|conn| {
        let tx = conn.transaction()?;
        let next: i64 = tx.query_row("SELECT COALESCE(MAX(seq), 0) + 1 FROM tasks", [], |row| row.get(0))?;
        let inserted = tx.execute(
            "INSERT INTO tasks (seq, id, code, title, label, status, priority, estimated_hours, created_at)
             SELECT ?1, 'task-' || ?1, 'TASK-' || (?1 + 999), title || ' (copy)', label, status,
                    priority, estimated_hours, ?2
             FROM tasks WHERE id = ?3",
            params![next, now_ms(), id],
        )?;
        if inserted == 0 {
            return Err(CommandError(format!("Task \"{id}\" no longer exists.")));
        }
        let copy = tx
            .query_row(&format!("SELECT {SELECT} FROM tasks WHERE seq = ?"), [next], task_from_row)
            .optional()?
            .ok_or_else(|| CommandError("Couldn't read the copied task.".into()))?;
        tx.commit()?;
        Ok(copy)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seed_matches_the_frontend_generator() {
        let mut conn = Connection::open_in_memory().expect("open");
        migrate_and_seed(&mut conn).expect("seed");
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM tasks", [], |row| row.get(0))
            .expect("count");
        assert_eq!(count, i64::from(SEED_COUNT));
        // The first task `generateTasks(n, 42)` in src/features/tasks/data.ts produces.
        let first: (String, String, String, String, String, f64) = conn
            .query_row(
                "SELECT code, title, label, status, priority, estimated_hours FROM tasks WHERE seq = 1",
                [],
                |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?, row.get(3)?, row.get(4)?, row.get(5)?)),
            )
            .expect("first");
        assert_eq!(
            first,
            (
                "TASK-1000".into(),
                "Speed up end-of-day report".into(),
                "documentation".into(),
                "done".into(),
                "low".into(),
                12.5
            )
        );
    }

    /// The JSON contract with src/lib/tauri/data-table-fetcher.ts and `toDataTableQuery`.
    #[test]
    fn speaks_the_frontend_json() {
        // Exactly what `toDataTableQuery` sends.
        let query: DataTableQuery = serde_json::from_value(serde_json::json!({
            "page": 2, "perPage": 20,
            "sorting": [{ "id": "createdAt", "desc": true }],
            "filters": [
                { "id": "status", "filterId": "", "variant": "multiSelect", "operator": "inArray", "value": ["done"] },
                { "id": "createdAt", "filterId": "", "variant": "dateRange", "operator": "isRelativeToToday", "value": ["-30", "0"] }
            ],
            "joinOperator": "and", "globalFilter": "refund", "utcOffsetMinutes": 330
        }))
        .expect("query from the frontend");
        let mut conn = Connection::open_in_memory().expect("open");
        migrate_and_seed(&mut conn).expect("seed");
        let page =
            data_table::fetch_page(&conn, &TASKS, SELECT, &query, task_from_row).expect("page");
        let json = serde_json::to_value(&page).expect("json");
        for key in ["rows", "pageCount", "totalCount", "facets", "ranges"] {
            assert!(json.get(key).is_some(), "missing {key}");
        }
        let row = json.pointer("/rows/0").expect("a row");
        for key in [
            "id",
            "code",
            "title",
            "label",
            "status",
            "priority",
            "estimatedHours",
            "createdAt",
        ] {
            assert!(row.get(key).is_some(), "missing {key}");
        }
        assert!(json.pointer("/facets/status/done").is_some());
        assert!(json.pointer("/ranges/estimatedHours").is_some());
    }

    #[test]
    fn code_sorts_numerically() {
        let mut conn = Connection::open_in_memory().expect("open");
        migrate_and_seed(&mut conn).expect("seed");
        let query: DataTableQuery = serde_json::from_value(serde_json::json!({
            "page": 1, "perPage": 2, "sorting": [{ "id": "code", "desc": true }]
        }))
        .expect("query");
        let page =
            data_table::fetch_page(&conn, &TASKS, SELECT, &query, task_from_row).expect("page");
        assert_eq!(
            page.rows.first().map(|task| task.code.as_str()),
            Some("TASK-50999")
        );
        assert_eq!(page.total_count, u64::from(SEED_COUNT));
        assert_eq!(
            page.facets.get("status").map(|f| f.values().sum::<u64>()),
            Some(u64::from(SEED_COUNT))
        );
    }
}
