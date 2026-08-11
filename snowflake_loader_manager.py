#!/usr/bin/env python3
"""
Snowflake Data Loader Manager Utility
====================================
Backend engine for managing Snowflake authentication, File Format DDL,
Internal Stage management, dynamic table generation, file staging (PUT),
and data loading (COPY INTO).
"""

import os
import sys
import json
from datetime import datetime

if sys.platform == "win32":
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    if hasattr(sys.stderr, 'reconfigure'):
        sys.stderr.reconfigure(encoding='utf-8')


def load_env_file(filepath=".env"):
    """Load key-value pairs from a .env file into os.environ."""
    if os.path.exists(filepath):
        try:
            with open(filepath, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        k, v = line.split("=", 1)
                        os.environ[k.strip()] = v.strip().strip("'").strip('"')
        except Exception as e:
            print(f"Error loading .env file: {e}")


load_env_file()

try:
    import snowflake.connector
    SNOWFLAKE_AVAILABLE = True
except ImportError:
    SNOWFLAKE_AVAILABLE = False


class SnowflakeLoaderManager:
    """Manager class for executing Data Loading operations on Snowflake."""

    def __init__(self, account=None, user=None, password=None, role=None, warehouse=None, database=None, schema=None):
        load_env_file()
        self.account = account or os.getenv("SNOWFLAKE_ACCOUNT", "")
        self.user = user or os.getenv("SNOWFLAKE_USER", "")
        self.password = password or os.getenv("SNOWFLAKE_PASSWORD", "")
        self.role = role or os.getenv("SNOWFLAKE_ROLE", "ACCOUNTADMIN")
        self.warehouse = warehouse or os.getenv("SNOWFLAKE_WAREHOUSE", "COMPUTE_WH")
        self.database = database or os.getenv("SNOWFLAKE_DATABASE", "DEMO_DB")
        self.schema = schema or os.getenv("SNOWFLAKE_SCHEMA", "PUBLIC")
        self.conn = None
        self.last_error = None
        self.is_demo_mode = False

    def save_to_env(self, filepath=".env"):
        """Persist current connection credentials to .env file on disk."""
        try:
            env_content = f"""# Snowflake Connection Environment Configuration
SNOWFLAKE_ACCOUNT={self.account}
SNOWFLAKE_USER={self.user}
SNOWFLAKE_PASSWORD={self.password}
SNOWFLAKE_ROLE={self.role}
SNOWFLAKE_WAREHOUSE={self.warehouse}
SNOWFLAKE_DATABASE={self.database}
SNOWFLAKE_SCHEMA={self.schema}

PORT=8001
HOST=0.0.0.0
"""
            with open(filepath, "w", encoding="utf-8") as f:
                f.write(env_content)
            print(f"💾 Persisted Snowflake parameters to {filepath}.")
            return True
        except Exception as e:
            print(f"❌ Failed to save credentials to {filepath}: {e}")
            return False

    def connect(self):
        """Establish connection to Snowflake or initialize demo mode if explicitly using demo credentials."""
        self.last_error = None
        self.is_demo_mode = False

        if not SNOWFLAKE_AVAILABLE:
            self.last_error = "snowflake-connector-python package is not installed."
            print("⚠️ snowflake-connector-python package is not installed.")
            return False

        # Explicit demo / simulation mode parameters
        if (
            self.account.lower() in ("demo", "demo_account") or
            self.user.lower() in ("demo",) or
            self.password.lower() in ("demo", "demo123")
        ):
            self.is_demo_mode = True
            print("⚡ Running in Snowflake Demo / Simulation Connection Mode.")
            return True

        if not self.password:
            self.last_error = "Snowflake password is missing. Please enter your password in Snowflake Credentials."
            print("⚠️ Snowflake password is empty.")
            return False

        try:
            print(f"🔌 Connecting to Snowflake Account: {self.account} as User: {self.user}...")
            self.conn = snowflake.connector.connect(
                account=self.account,
                user=self.user,
                password=self.password,
                role=self.role,
                warehouse=self.warehouse,
                database=self.database,
                schema=self.schema
            )
            self.is_demo_mode = False
            print("✅ Connected to Snowflake successfully.")
            return True
        except Exception as e:
            self.last_error = str(e)
            print(f"❌ Live Snowflake connection failed: {e}")
            self.is_demo_mode = False
            return False

    def close(self):
        """Close connection."""
        if self.conn:
            try:
                self.conn.close()
            except Exception:
                pass
            self.conn = None
            print("🔌 Connection closed.")

    def execute_sql(self, sql_statement):
        """Execute a single SQL statement in Snowflake."""
        if self.is_demo_mode:
            print(f"⚡ Simulating SQL Execution (Demo Mode):\n{sql_statement}")
            return [{"STATUS": "MOCK_SUCCESS", "SQL": sql_statement}]

        if not self.conn:
            connected = self.connect()
            if not connected or not self.conn:
                raise RuntimeError(f"Snowflake Connection Error: {self.last_error or 'Not connected. Please check password and credentials.'}")

        try:
            cursor = self.conn.cursor()
            cursor.execute(sql_statement)
            columns = [desc[0] for desc in cursor.description] if cursor.description else []
            rows = cursor.fetchall() if cursor.description else []
            result = [dict(zip(columns, row)) for row in rows]
            cursor.close()
            return result
        except Exception as e:
            print(f"❌ Error executing SQL: {e}")
            raise e
        finally:
            cursor.close()

    def build_file_format_sql(self, format_name, file_type="CSV", options=None):
        """Build DDL statement for File Format."""
        options = options or {}
        type_upper = file_type.upper()
        opt_strings = [f"TYPE = '{type_upper}'"]

        if type_upper in ("CSV", "TSV"):
            delim = options.get("delimiter", "," if type_upper == "CSV" else "\\t")
            skip_hdr = options.get("skipHeader", 1)
            quote = options.get("quoteChar", '"')
            null_if = options.get("nullString", "")
            opt_strings.append(f"FIELD_DELIMITER = '{delim}'")
            opt_strings.append(f"SKIP_HEADER = {skip_hdr}")
            if quote:
                opt_strings.append(f"FIELD_OPTIONALLY_ENCLOSED_BY = '{quote}'")
            if null_if is not None:
                opt_strings.append(f"NULL_IF = ('{null_if}')")
            opt_strings.append("EMPTY_FIELD_AS_NULL = TRUE")
        elif type_upper == "JSON":
            opt_strings.append("STRIP_OUTER_ARRAY = TRUE")
            opt_strings.append("ENABLE_OCTAL = FALSE")
            opt_strings.append("ALLOW_DUPLICATE = FALSE")
        elif type_upper == "PARQUET":
            opt_strings.append("BINARY_AS_TEXT = FALSE")

        comp = options.get("compression", "AUTO")
        if comp:
            opt_strings.append(f"COMPRESSION = '{comp.upper()}'")

        return f"CREATE FILE FORMAT IF NOT EXISTS {format_name} { ' '.join(opt_strings) };"

    def create_file_format(self, format_name, file_type="CSV", options=None):
        """Execute File Format creation."""
        sql = self.build_file_format_sql(format_name, file_type, options)
        print(f"🛠️  Creating File Format: {sql}")
        return self.execute_sql(sql)

    def create_stage(self, stage_name):
        """Execute Internal Stage creation."""
        sql = f"CREATE STAGE IF NOT EXISTS {stage_name};"
        print(f"📦 Creating Stage: {sql}")
        return self.execute_sql(sql)

    def build_create_table_sql(self, table_path, columns_def, load_strategy="CREATE_IF_NOT_EXISTS"):
        """Build DDL statement for target table."""
        col_lines = []
        for col in columns_def:
            col_name = col.get("name")
            col_type = col.get("type", "VARCHAR").upper()
            nullable = "" if col.get("isNullable", True) else " NOT NULL"
            default_val = col.get("defaultValue", "") or col.get("defaultVal", "")
            default_str = ""
            if default_val and str(default_val).strip():
                val = str(default_val).strip()
                if val.upper().startswith("DEFAULT "):
                    default_str = f" {val}"
                elif val.isdigit() or val.replace(".", "", 1).isdigit() or val.upper() in ("TRUE", "FALSE", "NULL", "CURRENT_TIMESTAMP()", "CURRENT_DATE()", "CURRENT_TIMESTAMP", "CURRENT_DATE") or "(" in val:
                    default_str = f" DEFAULT {val}"
                else:
                    default_str = f" DEFAULT '{val}'"
            col_lines.append(f"  {col_name} {col_type}{nullable}{default_str}")

        cols_str = ",\n".join(col_lines) if col_lines else "  RAW_DATA VARIANT"
        if load_strategy == "OVERWRITE":
            return f"CREATE OR REPLACE TABLE {table_path} (\n{cols_str}\n);"
        else:
            return f"CREATE TABLE IF NOT EXISTS {table_path} (\n{cols_str}\n);"

    def create_table_from_schema(self, table_path, columns_def, load_strategy="CREATE_IF_NOT_EXISTS"):
        """Execute Target Table creation."""
        sql = self.build_create_table_sql(table_path, columns_def, load_strategy)
        print(f"🏗️  Creating Target Table: {sql}")
        return self.execute_sql(sql)

    def build_copy_into_sql(self, table_path, stage_name, file_basename, format_name, on_error="CONTINUE"):
        """Build COPY INTO SQL statement."""
        return f"""COPY INTO {table_path}
FROM @{stage_name}/{file_basename}
FILE_FORMAT = (FORMAT_NAME = '{format_name}')
ON_ERROR = '{on_error}';"""

    def ingest_file(self, file_path, stage_name, table_path, format_name, on_error="CONTINUE"):
        """Execute file staging via PUT and data ingestion via COPY INTO."""
        results = {}
        file_basename = os.path.basename(file_path)
        clean_file_path = os.path.abspath(file_path).replace("\\", "/")

        put_sql = f"PUT 'file://{clean_file_path}' @{stage_name} AUTO_COMPRESS=FALSE OVERWRITE=TRUE;"
        print(f"📤 Staging file via PUT: {put_sql}")
        results["staging"] = self.execute_sql(put_sql)

        copy_sql = self.build_copy_into_sql(table_path, stage_name, file_basename, format_name, on_error)
        print(f"📥 Executing COPY INTO: {copy_sql}")
        results["copy_into"] = self.execute_sql(copy_sql)
        results["sql"] = copy_sql
        return results

    def fetch_databases_tree(self):
        """Query live Snowflake metadata for databases, schemas, tables, and columns, or return demo tree."""
        if getattr(self, 'is_demo_mode', False) or not self.conn:
            print("⚡ Returning Demo Database Tree.")
            return [
                {
                    "name": self.database or "DEMO_DB",
                    "schemas": [
                        {
                            "name": self.schema or "PUBLIC",
                            "tables": [
                                {"name": "SALES_TRANSACTIONS", "fullPath": f"{self.database or 'DEMO_DB'}.{self.schema or 'PUBLIC'}.SALES_TRANSACTIONS", "rowCount": 14500},
                                {"name": "CUSTOMER_PROFILES", "fullPath": f"{self.database or 'DEMO_DB'}.{self.schema or 'PUBLIC'}.CUSTOMER_PROFILES", "rowCount": 3200},
                                {"name": "PRODUCT_CATALOG", "fullPath": f"{self.database or 'DEMO_DB'}.{self.schema or 'PUBLIC'}.PRODUCT_CATALOG", "rowCount": 850}
                            ]
                        }
                    ]
                }
            ]

        try:
            db_res = self.execute_sql("SHOW DATABASES;")
            tree = []
            for db_row in db_res:
                db_name = db_row.get("name") or db_row.get("NAME")
                if not db_name or db_name.upper() == "SNOWFLAKE_SAMPLE_DATA":
                    continue

                try:
                    schemas_res = self.execute_sql(f'SHOW SCHEMAS IN DATABASE "{db_name}";')
                except Exception:
                    continue

                schema_list = []
                for s_row in schemas_res:
                    s_name = s_row.get("name") or s_row.get("NAME")
                    if not s_name or s_name.upper() == "INFORMATION_SCHEMA":
                        continue

                    try:
                        tables_res = self.execute_sql(f'SHOW TABLES IN SCHEMA "{db_name}"."{s_name}";')
                    except Exception:
                        tables_res = []

                    table_list = []
                    for t_row in tables_res:
                        t_name = t_row.get("name") or t_row.get("NAME")
                        full_path = f"{db_name}.{s_name}.{t_name}"
                        row_count = int(t_row.get("rows") or t_row.get("ROWS") or 0)
                        table_list.append({
                            "name": t_name,
                            "fullPath": full_path,
                            "rowCount": row_count
                        })

                    schema_list.append({
                        "name": s_name,
                        "tables": table_list
                    })

                tree.append({
                    "name": db_name,
                    "schemas": schema_list
                })

            return tree
        except Exception as e:
            print(f"❌ Error fetching metadata: {e}")
            return []
