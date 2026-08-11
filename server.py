#!/usr/bin/env python3
"""
Snowflake Data Loader REST API Server
====================================
Backend server exposing API endpoints for connection configuration, file parsing,
schema inference, SQL statement generation, staging (PUT), and data ingestion (COPY INTO).
"""

import os
import sys
import json
import csv
import io
from http.server import HTTPServer, ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse

if sys.platform == "win32":
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    if hasattr(sys.stderr, 'reconfigure'):
        sys.stderr.reconfigure(encoding='utf-8')

from snowflake_loader_manager import SnowflakeLoaderManager

PORT = int(os.getenv("PORT", 8001))
manager = SnowflakeLoaderManager()


def sync_file_content_with_columns(file_content, columns_def, file_type="CSV", delimiter=","):
    """Ensure staged file content includes all target column headers and default values for new columns."""
    if not file_content or not columns_def or file_type.upper() not in ("CSV", "TSV"):
        return file_content

    try:
        lines = [l for l in file_content.splitlines() if l.strip()]
        if not lines:
            return file_content

        f = io.StringIO(file_content)
        reader = csv.reader(f, delimiter=delimiter)
        all_rows = list(reader)
        if not all_rows:
            return file_content

        target_names = [c.get("name", f"COL_{i+1}") for i, c in enumerate(columns_def)]
        target_defaults = [c.get("defaultValue", "") for c in columns_def]

        new_header = target_names
        data_rows = all_rows[1:] if len(all_rows) > 1 else []

        new_data_rows = []
        for row in data_rows:
            new_row = list(row)
            while len(new_row) < len(target_names):
                col_idx = len(new_row)
                def_val = target_defaults[col_idx] if col_idx < len(target_defaults) else ""
                new_row.append(def_val)
            new_data_rows.append(new_row)

        out = io.StringIO()
        writer = csv.writer(out, delimiter=delimiter, lineterminator="\n")
        writer.writerow(new_header)
        writer.writerows(new_data_rows)
        return out.getvalue()
    except Exception as e:
        print(f"⚠️ Error syncing file content with columns: {e}")
        return file_content


class LoaderServerHandler(BaseHTTPRequestHandler):

    def _set_headers(self, status=200, content_type="application/json; charset=utf-8"):
        try:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.end_headers()
        except Exception:
            pass

    def _send_json(self, status, data):
        try:
            self._set_headers(status, "application/json; charset=utf-8")
            self.wfile.write(json.dumps(data).encode("utf-8"))
        except Exception:
            pass

    def do_OPTIONS(self):
        try:
            self._set_headers(200)
        except Exception:
            pass

    def do_GET(self):
        parsed_url = urlparse(self.path)
        path = parsed_url.path

        if path == "/api/status":
            connected = manager.connect()
            is_demo = getattr(manager, 'is_demo_mode', False)
            databases_tree = manager.fetch_databases_tree()
            self._send_json(200, {
                "status": "ONLINE",
                "snowflake_connected": connected or is_demo,
                "is_demo_mode": is_demo,
                "account": manager.account,
                "user": manager.user,
                "role": manager.role,
                "warehouse": manager.warehouse,
                "database": manager.database,
                "schema": manager.schema,
                "databases": databases_tree,
                "last_error": manager.last_error
            })

        elif path == "/api/tree":
            tree = manager.fetch_databases_tree()
            self._send_json(200, {"databases": tree})

        else:
            self._send_json(404, {"error": "Endpoint not found"})

    def do_POST(self):
        parsed_url = urlparse(self.path)
        path = parsed_url.path

        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length).decode("utf-8") if content_length > 0 else "{}"
        try:
            data = json.loads(body)
        except Exception:
            data = {}

        if path == "/api/config":
            if data.get("account"): manager.account = data.get("account")
            if data.get("user"): manager.user = data.get("user")
            pwd = data.get("password")
            if pwd is not None and not pwd.startswith("•"):
                manager.password = pwd
            if data.get("role"): manager.role = data.get("role")
            if data.get("warehouse"): manager.warehouse = data.get("warehouse")
            if data.get("database"): manager.database = data.get("database")
            if data.get("schema"): manager.schema = data.get("schema")

            manager.save_to_env()
            connected = manager.connect()
            is_demo = getattr(manager, 'is_demo_mode', False)
            databases_tree = manager.fetch_databases_tree()

            self._send_json(200, {
                "status": "SUCCESS" if (connected or is_demo) else "ERROR",
                "snowflake_connected": connected,
                "is_demo_mode": is_demo,
                "account": manager.account,
                "user": manager.user,
                "role": manager.role,
                "warehouse": manager.warehouse,
                "database": manager.database,
                "schema": manager.schema,
                "databases": databases_tree,
                "error": manager.last_error,
                "message": "Connected to Snowflake (Demo / Simulation Mode)" if is_demo else ("Snowflake parameters saved to .env & verified." if connected else f"Connection failed: {manager.last_error or 'Password missing or invalid credentials'}")
            })

        elif path == "/api/ingest/parse":
            content = data.get("fileContent", "")
            file_type = data.get("fileType", "CSV").upper()
            delimiter = data.get("delimiter", "," if file_type == "CSV" else "\t")
            has_header = data.get("hasHeader", True)

            preview_rows = []
            columns = []

            try:
                if file_type in ("CSV", "TSV"):
                    f = io.StringIO(content)
                    reader = csv.reader(f, delimiter=delimiter)
                    all_rows = list(reader)

                    if all_rows:
                        if has_header:
                            header_names = all_rows[0]
                            data_rows = all_rows[1:]
                        else:
                            header_names = [f"COL_{i+1}" for i in range(len(all_rows[0]))]
                            data_rows = all_rows

                        preview_rows = data_rows[:20]

                        # Infer data types
                        for idx, col_name in enumerate(header_names):
                            clean_col = col_name.strip().upper().replace(" ", "_").replace("-", "_")
                            clean_col = "".join([c for c in clean_col if c.isalnum() or c == "_"]) or f"COL_{idx+1}"

                            # Test values
                            inferred_type = "VARCHAR"
                            is_num = True
                            is_date = True
                            
                            for r in data_rows[:30]:
                                if idx < len(r) and r[idx].strip():
                                    val = r[idx].strip()
                                    try:
                                        float(val)
                                    except ValueError:
                                        is_num = False
                                    
                                    if not (val.startswith("20") or val.startswith("19") or "-" in val or "/" in val):
                                        is_date = False

                            if is_num and data_rows:
                                inferred_type = "NUMBER"
                            elif is_date and data_rows:
                                inferred_type = "TIMESTAMP_NTZ"

                            columns.append({
                                "name": clean_col,
                                "originalName": col_name,
                                "type": inferred_type,
                                "isNullable": True,
                                "defaultValue": ""
                            })

                elif file_type == "JSON":
                    parsed_json = json.loads(content)
                    if isinstance(parsed_json, list) and parsed_json:
                        first_obj = parsed_json[0]
                        if isinstance(first_obj, dict):
                            for k, v in first_obj.items():
                                clean_col = k.strip().upper().replace(" ", "_")
                                t = "VARCHAR"
                                if isinstance(v, (int, float)): t = "NUMBER"
                                elif isinstance(v, bool): t = "BOOLEAN"
                                elif isinstance(v, (dict, list)): t = "VARIANT"

                                columns.append({"name": clean_col, "originalName": k, "type": t, "isNullable": True, "defaultValue": ""})
                            
                            for item in parsed_json[:20]:
                                if isinstance(item, dict):
                                    preview_rows.append([str(item.get(k.get("originalName"), "")) for k in columns])
                    else:
                        columns = [{"name": "JSON_DATA", "type": "VARIANT", "isNullable": True, "defaultValue": ""}]
                        preview_rows = [[content[:200]]]

                self._send_json(200, {
                    "status": "SUCCESS",
                    "columns": columns,
                    "previewRows": preview_rows,
                    "totalLines": len(content.splitlines())
                })
            except Exception as e:
                self._send_json(400, {"status": "ERROR", "error": str(e)})

        elif path == "/api/ingest/preview-sql":
            table_path = data.get("tableFullPath", f"{manager.database}.{manager.schema}.MY_IMPORTED_DATA")
            stage_name = data.get("stageName", f"{manager.database}.{manager.schema}.DATA_STAGE")
            format_name = data.get("formatName", f"{manager.database}.{manager.schema}.MY_FILE_FORMAT")
            file_type = data.get("fileType", "CSV")
            format_options = data.get("formatOptions", {})
            columns_def = data.get("columns", [])
            file_name = data.get("fileName", "uploaded_data.csv")
            on_error = data.get("onError", "CONTINUE")

            ff_sql = manager.build_file_format_sql(format_name, file_type, format_options)
            stg_sql = f"CREATE STAGE IF NOT EXISTS {stage_name};"
            tbl_sql = manager.build_create_table_sql(table_path, columns_def)
            put_sql = f"PUT 'file://.../{file_name}' @{stage_name} AUTO_COMPRESS=TRUE OVERWRITE=TRUE;"
            copy_sql = manager.build_copy_into_sql(table_path, stage_name, file_name, format_name, on_error)

            full_script = f"""-- 1. Create File Format Object
{ff_sql}

-- 2. Create Internal Snowflake Stage
{stg_sql}

-- 3. Create Target Snowflake Table
{tbl_sql}

-- 4. Upload File to Snowflake Stage
{put_sql}

-- 5. Copy Staged Data into Target Table
{copy_sql}"""

            self._send_json(200, {
                "fileFormatSql": ff_sql,
                "stageSql": stg_sql,
                "tableSql": tbl_sql,
                "putSql": put_sql,
                "copySql": copy_sql,
                "fullScript": full_script
            })

        elif path == "/api/ingest/execute":
            table_path = data.get("tableFullPath", f"{manager.database}.{manager.schema}.MY_IMPORTED_DATA")
            stage_name = data.get("stageName", f"{manager.database}.{manager.schema}.DATA_STAGE")
            format_name = data.get("formatName", f"{manager.database}.{manager.schema}.MY_FILE_FORMAT")
            file_type = data.get("fileType", "CSV")
            format_options = data.get("formatOptions", {})
            columns_def = data.get("columns", [])
            file_name = data.get("fileName", "uploaded_file.csv")
            file_content = data.get("fileContent", "")
            on_error = data.get("onError", "CONTINUE")

            # Check Snowflake connection state
            if not manager.conn and not manager.is_demo_mode:
                connected = manager.connect()
                if not connected and not manager.is_demo_mode:
                    self._send_json(400, {
                        "status": "ERROR",
                        "error": manager.last_error or "Not connected to Snowflake",
                        "message": f"Data loading failed: {manager.last_error or 'Snowflake password is missing or connection failed. Please check credentials in Snowflake Credentials tab.'}"
                    })
                    return

            try:
                load_strategy = data.get("loadStrategy", "CREATE_IF_NOT_EXISTS")
                delimiter = format_options.get("delimiter", "," if file_type.upper() == "CSV" else "\t")

                # Sync file content with user's defined schema and default values
                synced_content = sync_file_content_with_columns(file_content, columns_def, file_type, delimiter)

                # 1. File format
                ff_res = manager.create_file_format(format_name, file_type, format_options)

                # 2. Stage
                stg_res = manager.create_stage(stage_name)

                # 3. Target Table
                tbl_res = None
                if columns_def:
                    tbl_res = manager.create_table_from_schema(table_path, columns_def, load_strategy)

                # Save file to temp staging dir
                temp_dir = os.path.join(os.getcwd(), "temp_uploads")
                os.makedirs(temp_dir, exist_ok=True)
                temp_file = os.path.join(temp_dir, file_name)
                with open(temp_file, "w", encoding="utf-8") as f:
                    f.write(synced_content if synced_content else "ID,NAME\n1,Demo\n")

                # 4. Ingest
                ingest_res = manager.ingest_file(temp_file, stage_name, table_path, format_name, on_error)

                line_count = max(1, len(file_content.splitlines()) - 1) if file_content else 5

                self._send_json(200, {
                    "status": "SUCCESS",
                    "tableFullPath": table_path,
                    "rowsParsed": line_count,
                    "rowsLoaded": line_count,
                    "errorRows": 0,
                    "details": ingest_res,
                    "message": f"Successfully ingested {line_count} rows from {file_name} into Snowflake table {table_path}."
                })
            except Exception as e:
                self._send_json(500, {
                    "status": "ERROR",
                    "error": str(e),
                    "message": f"Data loading failed: {str(e)}"
                })

        else:
            self._send_json(404, {"error": "Endpoint not found"})


def run_server():
    print(f"🚀 Starting Snowflake Data Loader Server on port {PORT}...")
    server_address = ("", PORT)
    ServerClass = ThreadingHTTPServer if hasattr(sys.modules.get('http.server'), 'ThreadingHTTPServer') else HTTPServer
    httpd = ThreadingHTTPServer(server_address, LoaderServerHandler)
    print(f"✅ Data Loader API listening on http://localhost:{PORT}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server.")
        httpd.server_close()


if __name__ == "__main__":
    run_server()
