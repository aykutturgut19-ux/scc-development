"""OpenHands SDK installation check: no paid model calls or external agent run."""
import importlib.metadata
import importlib.util
name = "openhands-sdk"
version = importlib.metadata.version(name)
assert version, "OpenHands SDK metadata missing"
assert importlib.util.find_spec("openhands") is not None, "OpenHands package import unavailable"
print(f"SCC_OPENHANDS_SDK_INSTALL_PASS version={version} hosted_agent=disabled")
