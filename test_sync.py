"""Offline smoke test with isolated home, fake launchctl and synthetic usage."""
import json
import os
from pathlib import Path
import plistlib
import subprocess
import sys
import tempfile


def test_claude_reset():
    from sync import claude_reset, stamp

    updated = stamp("2026-12-31T21:00:00+08:00")
    for description, duration, expected in [
        ("10:40pm", 300, "2026-12-31T22:40:00+08:00"),
        ("12am", 300, "2027-01-01T00:00:00+08:00"),
        ("Jan 2 at 4pm", 10080, "2027-01-02T16:00:00+08:00"),
        ("unknown", 300, None),
    ]:
        window = dict(windowMinutes=duration,
                      resetDescription=f"Resets {description} (Asia/Shanghai) · test")
        assert claude_reset(window, updated) == stamp(expected)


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
        assert rows[6]["monthMinutes"] == 43200
        assert "monthMinutes" not in rows[0]
        assert len(rows) == 7 and rows[0]["h"] == [24, None] and rows[6]["m"] == [42, None]
        package = json.loads((drive / "AI Usage/AI Usage.scriptable").read_text())
        assert package["script"] == (docs / "AI Usage.js").read_text()
        install("--uninstall")
        assert not plist.exists()


if __name__ == "__main__":
    test_claude_reset()
    test()
