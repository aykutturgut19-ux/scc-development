"""Isolated SCC OpenLIT installation check. No network export or production data."""
import importlib.metadata
import os
import openlit

assert os.environ.get("OTEL_SDK_DISABLED") == "true"
assert os.environ.get("OTEL_TRACES_EXPORTER") == "none"
assert os.environ.get("OTEL_METRICS_EXPORTER") == "none"
assert hasattr(openlit, "init"), "OpenLIT init API missing"
version = importlib.metadata.version("openlit")
assert version
print(f"SCC_OPENLIT_SDK_IMPORT_PASS version={version} exporter=disabled")
