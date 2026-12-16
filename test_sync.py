"""Offline smoke test with isolated home, fake launchctl and synthetic usage."""
import json
import os
from pathlib import Path
import plistlib
import subprocess
import sys
import tempfile


def test():
    with tempfile.TemporaryDirectory() as tmp:
        home = Path(tmp)
        env = dict(os.environ, HOME=tmp, PATH=tmp + ":/usr/bin:/bin")
        cloud = home / "Library/Mobile Documents"
        docs = cloud / "iCloud~dk~simonbs~Scriptable/Documents"
        docs.mkdir(parents=True)
        drive = cloud / "com~apple~CloudDocs"
        drive.mkdir()
        for name, body in [
            ("launchctl", "#!/bin/sh\nexit 0\n"),
            ("codexbar", """#!/bin/sh
echo '[{"provider":"'"$3"'","account":"private-test-value","usage":{"primary":{"windowMinutes":300,"usedPercent":24},"extraRateWindows":[{"id":"doubao-agent-test","window":{"windowMinutes":43200,"usedPercent":42}}]}}]'
"""),
        ]:
            tool = home / name
            tool.write_text(body)
            tool.chmod(0o700)

        def install(*args):
            subprocess.run([sys.executable, "install.py", *args], env=env, check=True)

        install()
        plist = home / "Library/LaunchAgents/local.aiusage.widget.plist"
        job = plistlib.loads(plist.read_bytes())
        assert job["StartInterval"] == 60
        subprocess.run(job["ProgramArguments"], env={**env, **job["EnvironmentVariables"]}, check=True)
        raw = (docs / "ai-usage-v1.json").read_text()
        assert "private-test-value" not in raw
        rows = json.loads(raw)["rows"]
        assert len(rows) == 7 and rows[0]["h"] == [24, None] and rows[6]["m"] == [42, None]
        package = json.loads((drive / "AI Usage/AI Usage.scriptable").read_text())
        assert package["script"] == (docs / "AI Usage.js").read_text()
        install("--uninstall")
        assert not plist.exists()


if __name__ == "__main__":
    test()
