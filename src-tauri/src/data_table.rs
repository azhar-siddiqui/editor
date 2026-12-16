//! Server mode for the shared data table: turns the table's query (filters, search, sorting,
//! pagination) into SQLite queries and returns one page of rows with facet counts.
//!
//! This mirrors `src/lib/data-table/filter-fns.ts` so client and server mode return the same rows:
//! case-insensitive text, dates compared by calendar day in the user's time zone, inclusive
//! `isBetween` with optional bounds, negative operators that match empty cells, and filters that
//! are still missing a value being ignored.
//!
//! Safety: SQL text is only ever assembled from the `'static` column specs of a [`TableSpec`] and
//! fixed fragments in this file. Column ids from the client are looked up in that allow-list
//! (unknown ids are an error, never interpolated) and every value is a bound parameter.

use std::collections::BTreeMap;
use std::fmt;
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::types::Value;
use rusqlite::{Connection, Row, params_from_iter};
use serde::{Deserialize, Serialize};

pub const DAY_MS: i64 = 86_400_000;
/// Upper bound for one page. Large enough for "export all matching rows".
pub const MAX_PER_PAGE: u32 = 100_000;

// ---------------------------------------------------------------------------------------------
// Query (what the client sends; matches `DataTableQuery` in src/lib/data-table/types.ts)
// ---------------------------------------------------------------------------------------------

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum FilterOperator {
    ILike,
    NotILike,
    Eq,
    Ne,
    InArray,
    NotInArray,
    IsEmpty,
    IsNotEmpty,
    Lt,
    Lte,
    Gt,
    Gte,
    IsBetween,
    IsRelativeToToday,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum JoinOperator {
    #[default]
    And,
    Or,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(untagged)]
pub enum FilterValue {
    One(String),
    Many(Vec<String>),
}

impl FilterValue {
    fn items(&self) -> Vec<&str> {
        match self {
            FilterValue::One(value) => vec![value.as_str()],
            FilterValue::Many(values) => values.iter().map(String::as_str).collect(),
        }
    }
}

/// One filter rule. The client's `variant` and `filterId` are ignored: the column spec decides
/// how a column is filtered.
#[derive(Debug, Clone, Deserialize)]
pub struct ColumnFilter {
    pub id: String,
    pub operator: FilterOperator,
    pub value: FilterValue,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ColumnSort {
    pub id: String,
    pub desc: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DataTableQuery {
    /// 1-based.
    pub page: u32,
    pub per_page: u32,
    #[serde(default)]
    pub sorting: Vec<ColumnSort>,
    #[serde(default)]
    pub filters: Vec<ColumnFilter>,
    #[serde(default)]
    pub join_operator: JoinOperator,
    #[serde(default)]
    pub global_filter: String,
    /// The user's offset from UTC (east positive), for calendar-day date filters.
    #[serde(default)]
    pub utc_offset_minutes: i32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DataTablePage<T> {
    pub rows: Vec<T>,
    pub page_count: u32,
    pub total_count: u64,
    /// Select and boolean columns: value → rows matching every filter except the column's own.
    pub facets: BTreeMap<&'static str, BTreeMap<String, u64>>,
    /// Number columns: `[min, max]` over rows matching every filter except the column's own.
    pub ranges: BTreeMap<&'static str, [f64; 2]>,
}

// ---------------------------------------------------------------------------------------------
// Table description (the allow-list)
// ---------------------------------------------------------------------------------------------

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ColumnKind {
    Text,
    Number,
    /// Epoch milliseconds (INTEGER).
    Date,
    /// One of a fixed set of text values (select / multi-select filters, facet counts).
    Enum,
    /// 0 / 1 (INTEGER).
    Boolean,
}

#[derive(Debug, Clone, Copy)]
pub struct ColumnSpec {
    /// The column id the client uses.
    pub id: &'static str,
    /// The SQL expression for it.
    pub sql: &'static str,
    pub kind: ColumnKind,
    /// Included in the toolbar search.
    pub searchable: bool,
    pub sortable: bool,
    /// Sort by this expression instead of `sql`, e.g. a numeric sequence behind a "TASK-1001" code.
    pub sort_sql: Option<&'static str>,
}

#[derive(Debug, Clone, Copy)]
pub struct TableSpec {
    /// Table (or view) name.
    pub from: &'static str,
    /// Expression of the row id the client selects by.
    pub id_sql: &'static str,
    /// Last sort key, so pages never overlap: the table's natural order.
    pub tiebreak_sql: &'static str,
    pub columns: &'static [ColumnSpec],
}

#[derive(Debug, PartialEq, Eq)]
pub enum QueryError {
    UnknownColumn(String),
    UnsupportedOperator {
        column: String,
        operator: FilterOperator,
    },
    NotSortable(String),
    InvalidPage,
}

impl fmt::Display for QueryError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            QueryError::UnknownColumn(id) => write!(f, "Unknown column \"{id}\""),
            QueryError::UnsupportedOperator { column, operator } => {
                write!(f, "Column \"{column}\" can't be filtered with {operator:?}")
            }
            QueryError::NotSortable(id) => write!(f, "Column \"{id}\" can't be sorted"),
            QueryError::InvalidPage => write!(f, "Page and page size must be at least 1"),
        }
    }
}

impl std::error::Error for QueryError {}

/// A piece of SQL and the values for its `?` placeholders, in order.
#[derive(Debug, Default, Clone, PartialEq)]
pub struct Sql {
    pub text: String,
    pub params: Vec<Value>,
}

impl Sql {
    fn new(text: impl Into<String>) -> Self {
        Sql {
            text: text.into(),
            params: Vec::new(),
        }
    }

    fn with(text: impl Into<String>, params: Vec<Value>) -> Self {
        Sql {
            text: text.into(),
            params,
        }
    }

    fn join(parts: Vec<Sql>, separator: &str) -> Sql {
        let text = parts
            .iter()
            .map(|part| format!("({})", part.text))
            .collect::<Vec<_>>();
        Sql {
            text: text.join(separator),
            params: parts.into_iter().flat_map(|part| part.params).collect(),
        }
    }
}

const TRUE: &str = "1 = 1";
const FALSE: &str = "0 = 1";

/// "Now" and the user's UTC offset, for calendar-day date math.
#[derive(Debug, Clone, Copy)]
pub struct Clock {
    pub now_ms: i64,
    pub offset_ms: i64,
}

impl Clock {
    pub fn for_query(query: &DataTableQuery) -> Self {
        let now_ms = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|elapsed| i64::try_from(elapsed.as_millis()).unwrap_or(i64::MAX))
            .unwrap_or(0);
        Clock {
            now_ms,
            offset_ms: i64::from(query.utc_offset_minutes) * 60_000,
        }
    }

    fn start_of_day(&self, ms: i64) -> i64 {
        (ms + self.offset_ms).div_euclid(DAY_MS) * DAY_MS - self.offset_ms
    }

    fn end_of_day(&self, ms: i64) -> i64 {
        self.start_of_day(ms) + DAY_MS - 1
    }
}

// ---------------------------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------------------------

fn is_valueless(operator: FilterOperator) -> bool {
    matches!(
        operator,
        FilterOperator::IsEmpty | FilterOperator::IsNotEmpty
    )
}

/// Same rule as `isFilterActive`: valueless operators always run, others need a non-blank value.
fn is_active(filter: &ColumnFilter) -> bool {
    is_valueless(filter.operator) || filter.value.items().iter().any(|v| !v.trim().is_empty())
}

/// Same as the client's `toNumber`: blank or non-numeric is "no value".
fn to_number(value: Option<&&str>) -> Option<f64> {
    let value = value?.trim();
    if value.is_empty() {
        return None;
    }
    value
        .parse::<f64>()
        .ok()
        .filter(|number| number.is_finite())
}

fn to_ms(value: Option<&&str>) -> Option<i64> {
    // Saturating float-to-int conversion; filter dates are epoch milliseconds.
    #[allow(clippy::cast_possible_truncation)]
    to_number(value).map(|number| number.trunc() as i64)
}

/// `%needle%` with LIKE wildcards escaped (used with `ESCAPE '\'`).
fn contains_pattern(needle: &str) -> String {
    let mut pattern = String::with_capacity(needle.len() + 2);
    pattern.push('%');
    for ch in needle.chars() {
        if matches!(ch, '\\' | '%' | '_') {
            pattern.push('\\');
        }
        pattern.push(ch);
    }
    pattern.push('%');
    pattern
}

fn placeholders(count: usize) -> String {
    vec!["?"; count].join(", ")
}

fn unsupported(column: &ColumnSpec, operator: FilterOperator) -> QueryError {
    QueryError::UnsupportedOperator {
        column: column.id.to_owned(),
        operator,
    }
}

fn empty_sql(column: &ColumnSpec) -> String {
    match column.kind {
        ColumnKind::Text | ColumnKind::Enum => format!("{0} IS NULL OR {0} = ''", column.sql),
        ColumnKind::Number | ColumnKind::Date | ColumnKind::Boolean => {
            format!("{} IS NULL", column.sql)
        }
    }
}

fn text_filter(column: &ColumnSpec, filter: &ColumnFilter) -> Result<Sql, QueryError> {
    let items = filter.value.items();
    let needle = items.first().copied().unwrap_or_default().to_owned();
    let col = column.sql;
    Ok(match filter.operator {
        FilterOperator::ILike => Sql::with(
            format!("{col} LIKE ? ESCAPE '\\'"),
            vec![Value::Text(contains_pattern(&needle))],
        ),
        FilterOperator::NotILike => Sql::with(
            format!("{col} IS NULL OR {col} NOT LIKE ? ESCAPE '\\'"),
            vec![Value::Text(contains_pattern(&needle))],
        ),
        FilterOperator::Eq => Sql::with(
            format!("{col} = ? COLLATE NOCASE"),
            vec![Value::Text(needle)],
        ),
        FilterOperator::Ne => Sql::with(
            format!("{col} IS NULL OR {col} <> ? COLLATE NOCASE"),
            vec![Value::Text(needle)],
        ),
        other => return Err(unsupported(column, other)),
    })
}

fn number_filter(column: &ColumnSpec, filter: &ColumnFilter) -> Result<Sql, QueryError> {
    let items = filter.value.items();
    let target = to_number(items.first());
    let col = column.sql;
    let compare = |op: &str| match target {
        Some(value) => Sql::with(format!("{col} {op} ?"), vec![Value::Real(value)]),
        None => Sql::new(FALSE),
    };
    Ok(match filter.operator {
        FilterOperator::Ne => match target {
            Some(value) => Sql::with(
                format!("{col} IS NULL OR {col} <> ?"),
                vec![Value::Real(value)],
            ),
            None => Sql::new(TRUE),
        },
        FilterOperator::Eq => compare("="),
        FilterOperator::Lt => compare("<"),
        FilterOperator::Lte => compare("<="),
        FilterOperator::Gt => compare(">"),
        FilterOperator::Gte => compare(">="),
        FilterOperator::IsBetween => {
            let mut sql = Sql::new(format!("{col} IS NOT NULL"));
            if let Some(from) = target {
                sql.text.push_str(&format!(" AND {col} >= ?"));
                sql.params.push(Value::Real(from));
            }
            if let Some(to) = to_number(items.get(1)) {
                sql.text.push_str(&format!(" AND {col} <= ?"));
                sql.params.push(Value::Real(to));
            }
            sql
        }
        other => return Err(unsupported(column, other)),
    })
}

fn date_filter(
    column: &ColumnSpec,
    filter: &ColumnFilter,
    clock: Clock,
) -> Result<Sql, QueryError> {
    let items = filter.value.items();
    let target = to_ms(items.first());
    let col = column.sql;
    let bound = |op: &str, ms: Option<i64>| match ms {
        Some(ms) => Sql::with(format!("{col} {op} ?"), vec![Value::Integer(ms)]),
        None => Sql::new(FALSE),
    };
    let range = |from: Option<i64>, to: Option<i64>| {
        let mut sql = Sql::new(format!("{col} IS NOT NULL"));
        if let Some(from) = from {
            sql.text.push_str(&format!(" AND {col} >= ?"));
            sql.params.push(Value::Integer(from));
        }
        if let Some(to) = to {
            sql.text.push_str(&format!(" AND {col} <= ?"));
            sql.params.push(Value::Integer(to));
        }
        sql
    };
    Ok(match filter.operator {
        FilterOperator::Ne => match target {
            Some(ms) => Sql::with(
                format!("{col} IS NULL OR {col} NOT BETWEEN ? AND ?"),
                vec![
                    Value::Integer(clock.start_of_day(ms)),
                    Value::Integer(clock.end_of_day(ms)),
                ],
            ),
            None => Sql::new(TRUE),
        },
        FilterOperator::Eq => match target {
            Some(ms) => Sql::with(
                format!("{col} BETWEEN ? AND ?"),
                vec![
                    Value::Integer(clock.start_of_day(ms)),
                    Value::Integer(clock.end_of_day(ms)),
                ],
            ),
            None => Sql::new(FALSE),
        },
        FilterOperator::Lt => bound("<", target.map(|ms| clock.start_of_day(ms))),
        FilterOperator::Lte => bound("<=", target.map(|ms| clock.end_of_day(ms))),
        FilterOperator::Gt => bound(">", target.map(|ms| clock.end_of_day(ms))),
        FilterOperator::Gte => bound(">=", target.map(|ms| clock.start_of_day(ms))),
        FilterOperator::IsBetween => range(
            target.map(|ms| clock.start_of_day(ms)),
            to_ms(items.get(1)).map(|ms| clock.end_of_day(ms)),
        ),
        FilterOperator::IsRelativeToToday => {
            let day = |days: Option<i64>| days.map(|days| clock.now_ms + days * DAY_MS);
            range(
                day(to_ms(items.first())).map(|ms| clock.start_of_day(ms)),
                day(to_ms(items.get(1))).map(|ms| clock.end_of_day(ms)),
            )
        }
        other => return Err(unsupported(column, other)),
    })
}

fn enum_filter(column: &ColumnSpec, filter: &ColumnFilter) -> Result<Sql, QueryError> {
    // Blank values never match (the client drops empty cell values the same way).
    let wanted: Vec<Value> = filter
        .value
        .items()
        .into_iter()
        .filter(|value| !value.is_empty())
        .map(|value| Value::Text(value.to_owned()))
        .collect();
    let col = column.sql;
    let list = placeholders(wanted.len());
    Ok(match filter.operator {
        FilterOperator::InArray | FilterOperator::Eq => {
            Sql::with(format!("{col} IN ({list})"), wanted)
        }
        FilterOperator::NotInArray | FilterOperator::Ne => Sql::with(
            format!("{col} IS NULL OR {col} = '' OR {col} NOT IN ({list})"),
            wanted,
        ),
        other => return Err(unsupported(column, other)),
    })
}

fn boolean_filter(column: &ColumnSpec, filter: &ColumnFilter) -> Result<Sql, QueryError> {
    let target = filter.value.items().first().copied() == Some("true");
    let col = column.sql;
    let is_true = format!("{col} = 1");
    let is_not_true = format!("{col} IS NULL OR {col} <> 1");
    Ok(match (filter.operator, target) {
        (FilterOperator::Eq, true) | (FilterOperator::Ne, false) => Sql::new(is_true),
        (FilterOperator::Eq, false) | (FilterOperator::Ne, true) => Sql::new(is_not_true),
        (other, _) => return Err(unsupported(column, other)),
    })
}

/// SQL for one filter, or `None` when it's still missing its value (it then matches everything).
fn filter_sql(
    column: &ColumnSpec,
    filter: &ColumnFilter,
    clock: Clock,
) -> Result<Option<Sql>, QueryError> {
    match filter.operator {
        FilterOperator::IsEmpty => return Ok(Some(Sql::new(empty_sql(column)))),
        FilterOperator::IsNotEmpty => {
            return Ok(Some(Sql::new(format!("NOT ({})", empty_sql(column)))));
        }
        _ => {}
    }
    if !is_active(filter) {
        return Ok(None);
    }
    let sql = match column.kind {
        ColumnKind::Text => text_filter(column, filter)?,
        ColumnKind::Number => number_filter(column, filter)?,
        ColumnKind::Date => date_filter(column, filter, clock)?,
        ColumnKind::Enum => enum_filter(column, filter)?,
        ColumnKind::Boolean => boolean_filter(column, filter)?,
    };
    Ok(Some(sql))
}

impl TableSpec {
    pub fn column(&self, id: &str) -> Result<&ColumnSpec, QueryError> {
        self.columns
            .iter()
            .find(|column| column.id == id)
            .ok_or_else(|| QueryError::UnknownColumn(id.to_owned()))
    }

    /// `WHERE …` for the query's filters and search (or an empty string), optionally leaving out
    /// one column's own filters (for its facet counts).
    pub fn where_sql(
        &self,
        query: &DataTableQuery,
        clock: Clock,
        except_column: Option<&str>,
    ) -> Result<Sql, QueryError> {
        let mut clauses = Vec::new();
        for filter in &query.filters {
            // Validate every filter, including the ones left out.
            let column = self.column(&filter.id)?;
            let sql = filter_sql(column, filter, clock)?;
            if let (Some(sql), true) = (sql, except_column != Some(column.id)) {
                clauses.push(sql);
            }
        }
        let separator = match query.join_operator {
            JoinOperator::And => " AND ",
            JoinOperator::Or => " OR ",
        };

        let mut parts = Vec::new();
        if !clauses.is_empty() {
            parts.push(Sql::join(clauses, separator));
        }
        let needle = query.global_filter.trim().to_lowercase();
        if !needle.is_empty() {
            let searchable: Vec<Sql> = self
                .columns
                .iter()
                .filter(|column| column.searchable)
                .map(|column| {
                    Sql::with(
                        format!("{} LIKE ? ESCAPE '\\'", column.sql),
                        vec![Value::Text(contains_pattern(&needle))],
                    )
                })
                .collect();
            if !searchable.is_empty() {
                parts.push(Sql::join(searchable, " OR "));
            }
        }
        if parts.is_empty() {
            return Ok(Sql::default());
        }
        let mut sql = Sql::join(parts, " AND ");
        sql.text = format!("WHERE {}", sql.text);
        Ok(sql)
    }

    /// `ORDER BY …`, always ending with the tiebreak so pages are stable.
    pub fn order_sql(&self, sorting: &[ColumnSort]) -> Result<String, QueryError> {
        let mut keys = Vec::new();
        for sort in sorting {
            let column = self.column(&sort.id)?;
            if !column.sortable {
                return Err(QueryError::NotSortable(sort.id.clone()));
            }
            let expr = column.sort_sql.unwrap_or(column.sql);
            let collate = match column.kind {
                ColumnKind::Text | ColumnKind::Enum if column.sort_sql.is_none() => {
                    " COLLATE NOCASE"
                }
                _ => "",
            };
            let direction = if sort.desc { "DESC" } else { "ASC" };
            keys.push(format!("{expr}{collate} {direction}"));
        }
        keys.push(format!("{} ASC", self.tiebreak_sql));
        Ok(format!("ORDER BY {}", keys.join(", ")))
    }
}

// ---------------------------------------------------------------------------------------------
// Running queries
// ---------------------------------------------------------------------------------------------

#[derive(Debug)]
pub enum DataTableError {
    Query(QueryError),
    Sqlite(rusqlite::Error),
}

impl fmt::Display for DataTableError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            DataTableError::Query(error) => write!(f, "{error}"),
            DataTableError::Sqlite(error) => write!(f, "Database error: {error}"),
        }
    }
}

impl std::error::Error for DataTableError {}

impl From<QueryError> for DataTableError {
    fn from(error: QueryError) -> Self {
        DataTableError::Query(error)
    }
}

impl From<rusqlite::Error> for DataTableError {
    fn from(error: rusqlite::Error) -> Self {
        DataTableError::Sqlite(error)
    }
}

/// One page of rows plus total count, facet counts and number ranges.
/// `select` is the column list for `map_row`, e.g. `"id, code, title"` (from the caller's code).
pub fn fetch_page<T>(
    conn: &Connection,
    table: &TableSpec,
    select: &str,
    query: &DataTableQuery,
    map_row: impl Fn(&Row<'_>) -> rusqlite::Result<T>,
) -> Result<DataTablePage<T>, DataTableError> {
    if query.page == 0 || query.per_page == 0 {
        return Err(QueryError::InvalidPage.into());
    }
    let clock = Clock::for_query(query);
    let per_page = query.per_page.min(MAX_PER_PAGE);
    let filter = table.where_sql(query, clock, None)?;
    let order = table.order_sql(&query.sorting)?;

    let count_sql = format!("SELECT COUNT(*) FROM {} {}", table.from, filter.text);
    let total: i64 = conn.query_row(&count_sql, params_from_iter(filter.params.iter()), |row| {
        row.get(0)
    })?;
    let total_count = u64::try_from(total).unwrap_or(0);

    let mut params = filter.params.clone();
    params.push(Value::Integer(i64::from(per_page)));
    params.push(Value::Integer(
        (i64::from(query.page) - 1) * i64::from(per_page),
    ));
    let rows_sql = format!(
        "SELECT {select} FROM {} {} {order} LIMIT ? OFFSET ?",
        table.from, filter.text
    );
    let mut statement = conn.prepare(&rows_sql)?;
    let rows = statement
        .query_map(params_from_iter(params.iter()), map_row)?
        .collect::<rusqlite::Result<Vec<T>>>()?;

    let mut facets = BTreeMap::new();
    let mut ranges = BTreeMap::new();
    for column in table.columns {
        match column.kind {
            ColumnKind::Enum | ColumnKind::Boolean => {
                let others = table.where_sql(query, clock, Some(column.id))?;
                let sql = format!(
                    "SELECT {col}, COUNT(*) FROM {from} {filter} GROUP BY {col}",
                    col = column.sql,
                    from = table.from,
                    filter = others.text
                );
                let mut statement = conn.prepare(&sql)?;
                let counts = statement
                    .query_map(params_from_iter(others.params.iter()), |row| {
                        let value: Value = row.get(0)?;
                        let count: i64 = row.get(1)?;
                        Ok((value, count))
                    })?
                    .collect::<rusqlite::Result<Vec<_>>>()?;
                let counts = counts
                    .into_iter()
                    .filter_map(|(value, count)| {
                        let key = match value {
                            Value::Text(text) if !text.is_empty() => text,
                            Value::Integer(number) if column.kind == ColumnKind::Boolean => {
                                (number == 1).to_string()
                            }
                            _ => return None,
                        };
                        Some((key, u64::try_from(count).unwrap_or(0)))
                    })
                    .collect();
                facets.insert(column.id, counts);
            }
            ColumnKind::Number => {
                let others = table.where_sql(query, clock, Some(column.id))?;
                let sql = format!(
                    "SELECT MIN({col}), MAX({col}) FROM {from} {filter}",
                    col = column.sql,
                    from = table.from,
                    filter = others.text
                );
                let range: (Option<f64>, Option<f64>) =
                    conn.query_row(&sql, params_from_iter(others.params.iter()), |row| {
                        Ok((row.get(0)?, row.get(1)?))
                    })?;
                if let (Some(min), Some(max)) = range {
                    ranges.insert(column.id, [min, max]);
                }
            }
            ColumnKind::Text | ColumnKind::Date => {}
        }
    }

    let page_count = u32::try_from(total_count.div_ceil(u64::from(per_page))).unwrap_or(u32::MAX);
    Ok(DataTablePage {
        rows,
        page_count,
        total_count,
        facets,
        ranges,
    })
}

/// Ids of every row matching the query (all pages), in sort order: "select all matching rows".
pub fn fetch_ids(
    conn: &Connection,
    table: &TableSpec,
    query: &DataTableQuery,
) -> Result<Vec<String>, DataTableError> {
    let clock = Clock::for_query(query);
    let filter = table.where_sql(query, clock, None)?;
    let order = table.order_sql(&query.sorting)?;
    let sql = format!(
        "SELECT {} FROM {} {} {order}",
        table.id_sql, table.from, filter.text
    );
    let mut statement = conn.prepare(&sql)?;
    let ids = statement
        .query_map(params_from_iter(filter.params.iter()), |row| row.get(0))?
        .collect::<rusqlite::Result<Vec<String>>>()?;
    Ok(ids)
}

#[cfg(test)]
mod tests {
    use super::*;

    const TABLE: TableSpec = TableSpec {
        from: "items",
        id_sql: "id",
        tiebreak_sql: "seq",
        columns: &[
            ColumnSpec {
                id: "name",
                sql: "name",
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
                id: "qty",
                sql: "qty",
                kind: ColumnKind::Number,
                searchable: false,
                sortable: true,
                sort_sql: None,
            },
            ColumnSpec {
                id: "at",
                sql: "at",
                kind: ColumnKind::Date,
                searchable: false,
                sortable: true,
                sort_sql: None,
            },
            ColumnSpec {
                id: "paid",
                sql: "paid",
                kind: ColumnKind::Boolean,
                searchable: false,
                sortable: false,
                sort_sql: None,
            },
        ],
    };

    // id, name, status, qty, at, paid
    type ItemRow = (
        &'static str,
        Option<&'static str>,
        Option<&'static str>,
        Option<f64>,
        Option<i64>,
        Option<i64>,
    );

    // 2026-03-10 12:00 UTC and friends.
    const MAR_10_NOON: i64 = 1_773_144_000_000;

    fn db() -> Connection {
        let conn = Connection::open_in_memory().expect("open");
        conn.execute_batch(
            "CREATE TABLE items (seq INTEGER PRIMARY KEY, id TEXT, name TEXT, status TEXT, qty REAL, at INTEGER, paid INTEGER);",
        )
        .expect("schema");
        let rows: [ItemRow; 6] = [
            (
                "a",
                Some("Chai latte"),
                Some("done"),
                Some(2.0),
                Some(MAR_10_NOON),
                Some(1),
            ),
            (
                "b",
                Some("Masala chai"),
                Some("todo"),
                Some(5.0),
                Some(MAR_10_NOON - DAY_MS),
                Some(0),
            ),
            (
                "c",
                Some("Coffee 100%_off"),
                Some("done"),
                Some(10.0),
                Some(MAR_10_NOON + DAY_MS),
                None,
            ),
            ("d", None, None, None, None, None),
            (
                "e",
                Some(""),
                Some(""),
                Some(0.0),
                Some(MAR_10_NOON - 30 * DAY_MS),
                Some(1),
            ),
            (
                "f",
                Some("Green tea"),
                Some("canceled"),
                Some(7.5),
                Some(MAR_10_NOON + 2 * 3_600_000),
                Some(0),
            ),
        ];
        for (id, name, status, qty, at, paid) in rows {
            conn.execute(
                "INSERT INTO items (id, name, status, qty, at, paid) VALUES (?, ?, ?, ?, ?, ?)",
                rusqlite::params![id, name, status, qty, at, paid],
            )
            .expect("insert");
        }
        conn
    }

    fn query(filters: serde_json::Value) -> DataTableQuery {
        serde_json::from_value(serde_json::json!({
            "page": 1, "perPage": 50, "filters": filters, "utcOffsetMinutes": 0
        }))
        .expect("query")
    }

    fn ids_for(filters: serde_json::Value) -> String {
        fetch_ids(&db(), &TABLE, &query(filters))
            .expect("ids")
            .join(",")
    }

    fn one(id: &str, operator: &str, value: serde_json::Value) -> serde_json::Value {
        serde_json::json!([{ "id": id, "operator": operator, "value": value, "variant": "text", "filterId": "x" }])
    }

    #[test]
    fn text_operators_are_case_insensitive_and_negatives_match_empty() {
        assert_eq!(ids_for(one("name", "iLike", "CHAI".into())), "a,b");
        assert_eq!(ids_for(one("name", "notILike", "chai".into())), "c,d,e,f");
        assert_eq!(ids_for(one("name", "eq", "green TEA".into())), "f");
        assert_eq!(ids_for(one("name", "ne", "green tea".into())), "a,b,c,d,e");
        assert_eq!(ids_for(one("name", "isEmpty", "".into())), "d,e");
        assert_eq!(ids_for(one("name", "isNotEmpty", "".into())), "a,b,c,f");
    }

    #[test]
    fn like_wildcards_in_values_are_literal() {
        assert_eq!(ids_for(one("name", "iLike", "%_".into())), "c");
        assert_eq!(ids_for(one("name", "iLike", "_".into())), "c");
    }

    #[test]
    fn filters_missing_a_value_are_ignored() {
        assert_eq!(ids_for(one("name", "iLike", "  ".into())), "a,b,c,d,e,f");
        assert_eq!(
            ids_for(one("status", "inArray", serde_json::json!([]))),
            "a,b,c,d,e,f"
        );
    }

    #[test]
    fn number_operators() {
        assert_eq!(ids_for(one("qty", "gte", "5".into())), "b,c,f");
        assert_eq!(ids_for(one("qty", "lt", "5".into())), "a,e");
        assert_eq!(ids_for(one("qty", "ne", "5".into())), "a,c,d,e,f");
        assert_eq!(
            ids_for(one("qty", "isBetween", serde_json::json!(["2", "7.5"]))),
            "a,b,f"
        );
        assert_eq!(
            ids_for(one("qty", "isBetween", serde_json::json!(["", "2"]))),
            "a,e"
        );
        assert_eq!(ids_for(one("qty", "eq", "abc".into())), "");
    }

    #[test]
    fn dates_compare_by_calendar_day_in_the_users_zone() {
        let day = MAR_10_NOON.to_string();
        assert_eq!(ids_for(one("at", "eq", day.clone().into())), "a,f");
        assert_eq!(ids_for(one("at", "ne", day.clone().into())), "b,c,d,e");
        assert_eq!(ids_for(one("at", "lt", day.clone().into())), "b,e");
        assert_eq!(ids_for(one("at", "lte", day.clone().into())), "a,b,e,f");
        assert_eq!(ids_for(one("at", "gt", day.clone().into())), "c");
        assert_eq!(
            ids_for(one(
                "at",
                "isBetween",
                serde_json::json!([(MAR_10_NOON - DAY_MS).to_string(), day])
            )),
            "a,b,f"
        );

        // 14:00 UTC on Mar 10 is already Mar 11 in UTC+11.
        let mut tokyo_plus = query(one("at", "eq", (MAR_10_NOON + DAY_MS).to_string().into()));
        tokyo_plus.utc_offset_minutes = 11 * 60;
        let ids = fetch_ids(&db(), &TABLE, &tokyo_plus)
            .expect("ids")
            .join(",");
        assert_eq!(ids, "c,f");
    }

    #[test]
    fn relative_dates_use_today() {
        let clock = Clock {
            now_ms: MAR_10_NOON,
            offset_ms: 0,
        };
        let filter: ColumnFilter = serde_json::from_value(
            serde_json::json!({ "id": "at", "operator": "isRelativeToToday", "value": ["-1", "0"] }),
        )
        .expect("filter");
        let column = TABLE.column("at").expect("column");
        let sql = filter_sql(column, &filter, clock)
            .expect("sql")
            .expect("active");
        let start = Clock {
            now_ms: 0,
            offset_ms: 0,
        }
        .start_of_day(MAR_10_NOON - DAY_MS);
        let end = Clock {
            now_ms: 0,
            offset_ms: 0,
        }
        .end_of_day(MAR_10_NOON);
        assert_eq!(sql.params, vec![Value::Integer(start), Value::Integer(end)]);
    }

    #[test]
    fn select_operators_and_booleans() {
        assert_eq!(
            ids_for(one(
                "status",
                "inArray",
                serde_json::json!(["done", "todo"])
            )),
            "a,b,c"
        );
        assert_eq!(
            ids_for(one("status", "notInArray", serde_json::json!(["done"]))),
            "b,d,e,f"
        );
        assert_eq!(ids_for(one("status", "isEmpty", "".into())), "d,e");
        assert_eq!(ids_for(one("paid", "eq", "true".into())), "a,e");
        assert_eq!(ids_for(one("paid", "eq", "false".into())), "b,c,d,f");
        assert_eq!(ids_for(one("paid", "ne", "true".into())), "b,c,d,f");
    }

    #[test]
    fn join_operator_and_search() {
        let filters = serde_json::json!([
            { "id": "status", "operator": "inArray", "value": ["done"] },
            { "id": "qty", "operator": "gt", "value": "6" }
        ]);
        assert_eq!(ids_for(filters.clone()), "c");
        let mut any = query(filters);
        any.join_operator = JoinOperator::Or;
        assert_eq!(
            fetch_ids(&db(), &TABLE, &any).expect("ids").join(","),
            "a,c,f"
        );

        let mut search = query(serde_json::json!([]));
        search.global_filter = "  DONE ".into();
        assert_eq!(
            fetch_ids(&db(), &TABLE, &search).expect("ids").join(","),
            "a,c"
        );
    }

    #[test]
    fn pages_counts_facets_and_ranges() {
        let mut q = query(one("status", "inArray", serde_json::json!(["done"])));
        q.per_page = 1;
        q.page = 2;
        q.sorting = vec![ColumnSort {
            id: "qty".into(),
            desc: true,
        }];
        let page =
            fetch_page(&db(), &TABLE, "id", &q, |row| row.get::<_, String>(0)).expect("page");
        assert_eq!(page.rows, vec!["a".to_owned()]);
        assert_eq!((page.total_count, page.page_count), (2, 2));
        // A column's own filter doesn't narrow its facet counts.
        let status = page.facets.get("status").expect("status facets");
        assert_eq!(status.get("todo"), Some(&1));
        assert_eq!(status.get("done"), Some(&2));
        assert_eq!(page.ranges.get("qty"), Some(&[2.0, 10.0]));
        assert_eq!(
            page.facets.get("paid").and_then(|f| f.get("true")),
            Some(&1)
        );
    }

    #[test]
    fn rejects_unknown_columns_operators_and_sorts() {
        let conn = db();
        let bad_column = query(one("name; DROP TABLE items; --", "eq", "x".into()));
        assert!(matches!(
            fetch_ids(&conn, &TABLE, &bad_column),
            Err(DataTableError::Query(QueryError::UnknownColumn(_)))
        ));
        let bad_operator = query(one("status", "iLike", "x".into()));
        assert!(matches!(
            fetch_ids(&conn, &TABLE, &bad_operator),
            Err(DataTableError::Query(
                QueryError::UnsupportedOperator { .. }
            ))
        ));
        let mut bad_sort = query(serde_json::json!([]));
        bad_sort.sorting = vec![ColumnSort {
            id: "paid".into(),
            desc: false,
        }];
        assert!(fetch_ids(&conn, &TABLE, &bad_sort).is_err());
        let not_an_operator: Result<DataTableQuery, _> =
            serde_json::from_value(serde_json::json!({
                "page": 1, "perPage": 10,
                "filters": [{ "id": "name", "operator": "1=1 OR", "value": "x" }]
            }));
        assert!(not_an_operator.is_err());
    }

    #[test]
    fn values_are_bound_never_interpolated() {
        let conn = db();
        let attack = "x'); DROP TABLE items; --";
        assert_eq!(
            fetch_ids(&conn, &TABLE, &query(one("name", "eq", attack.into())))
                .expect("ids")
                .len(),
            0
        );
        let mut search = query(serde_json::json!([]));
        search.global_filter = attack.into();
        assert!(fetch_ids(&conn, &TABLE, &search).expect("ids").is_empty());
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM items", [], |row| row.get(0))
            .expect("count");
        assert_eq!(count, 6);
    }

    #[test]
    fn sorting_is_stable_and_case_insensitive() {
        let mut q = query(serde_json::json!([]));
        q.sorting = vec![ColumnSort {
            id: "name".into(),
            desc: false,
        }];
        assert_eq!(
            fetch_ids(&db(), &TABLE, &q).expect("ids").join(","),
            "d,e,a,c,f,b"
        );
    }
}
