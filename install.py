"""Install the per-user macOS sync agent, or remove just the schedule."""
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import sys

LABEL = "local.aiusage.widget"
ROOT = Path(__file__).resolve().parent
BASE = Path.home() / ".local/share/aiusage-widget"
PLIST = Path.home() / "Library/LaunchAgents" / (LABEL + ".plist")
DOMAIN = f"gui/{os.getuid()}"


def main():
    os.umask(0o077)
    if sys.argv[1:] not in ([], ["--uninstall"]):
        sys.exit("Usage: python3 install.py [--uninstall]")
    if PLIST.exists():
        old = plistlib.loads(PLIST.read_bytes())
        if str(BASE / "sync.py") not in old.get("ProgramArguments", []):
            sys.exit(f"同名任务已存在，请检查 {PLIST}")
    remove = len(sys.argv) > 1
    cli = shutil.which("codexbar")
    if not remove:
        if not cli or sys.version_info < (3, 9):
            sys.exit("请先安装 CodexBar CLI 和 Python 3.9+")
        compile((ROOT / "sync.py").read_bytes(), "sync.py", "exec")
        if "AIUsageWidget-v1" not in (ROOT / "AI Usage.js").read_text()[:280]:
            sys.exit("缺少小组件脚本标识")
    if PLIST.exists():
        service = DOMAIN + "/" + LABEL
        if subprocess.run(["launchctl", "print", service], stdout=subprocess.DEVNULL,
                          stderr=subprocess.DEVNULL).returncode == 0:
            subprocess.run(["launchctl", "bootout", service], check=True)
    if remove:
        PLIST.unlink(missing_ok=True)
        print("已移除定时任务，保留本地和 iCloud 文件。")
        return
    BASE.mkdir(parents=True, exist_ok=True)
    PLIST.parent.mkdir(parents=True, exist_ok=True)
    for name in ["sync.py", "AI Usage.js"]:
        shutil.copyfile(ROOT / name, BASE / name)
    config = dict(
        Label=LABEL, RunAtLoad=True, StartInterval=60, ProcessType="Background",
        WorkingDirectory=str(BASE), Umask=0o077,
        StandardErrorPath=str(BASE / "errors.log"),
        ProgramArguments=[sys.executable, "-B", str(BASE / "sync.py")],
        EnvironmentVariables=dict(
            CODEXBAR_BIN=cli, ARKCLI_NO_UPDATE_NOTIFIER="1", LANG="en_US.UTF-8",
            PATH=f"{Path.home()}/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin",
        ),
    )
    PLIST.write_bytes(plistlib.dumps(config))
    subprocess.run(["launchctl", "bootstrap", DOMAIN, str(PLIST)], check=True)
    print(f"已启动。首次采集完成后可查看 {BASE / 'status.json'}")


if __name__ == "__main__":
    main()
