// Variables used by Scriptable.
// icon-color: teal; icon-glyph: chart-bar;
// AIUsageWidget-v1 · Read only the local iCloud quota summary.
const fm = FileManager.iCloud();
const path = fm.joinPath(fm.documentsDirectory(), "ai-usage-v1.json");
const local = FileManager.local();
const cache = local.joinPath(local.cacheDirectory(), "ai-usage-widget-v1.json");
let data;
try {
  await fm.downloadFileFromiCloud(path);
  const raw = fm.readString(path);
  data = JSON.parse(raw);
  if (!Array.isArray(data.rows) || data.rows.length !== 7) throw Error();
  local.writeString(cache, raw);
} catch (e) {
  try {
    data = JSON.parse(local.readString(cache));
  } catch (e2) {
    data = null;
  }
}
const names = [
  "Codex",
  "Claude",
  "AGY Gemini",
  "AGY 3P",
  "ZenMux",
  "Ali Plan",
  "Volc Plan",
];
const widget = new ListWidget();
const family = config.runsInWidget ? config.widgetFamily : "large";
const big = family === "large" || family === "extraLarge",
  small = family === "small";
const W = small ? 150 : 320,
  H = big ? 336 : 150;
const c = new DrawContext();
c.size = new Size(W, H);
c.opaque = false;
c.respectScreenScale = true;
const bg = "#101925",
  bright = "#F1F6FC",
  soft = "#A2B5CA",
  mint = "#54DDC0",
  amber = "#FFBD68",
  red = "#FF887B",
  track = "#304156";
const color = (x) => new Color(x);
function box(x, y, w, h, col) {
  c.setFillColor(color(col));
  c.fillRect(new Rect(x, y, w, h));
}
function label(s, x, y, w, z, col = bright, bold = false, right = false) {
  c.setTextColor(color(col));
  c.setFont(bold ? Font.boldSystemFont(z) : Font.systemFont(z));
  if (right) c.setTextAlignedRight();
  else c.setTextAlignedLeft();
  c.drawTextInRect(String(s), new Rect(x, y, w, z + 5));
}
function clock(t) {
  const d = new Date(t * 1000),
    pad = (n) => String(n).padStart(2, "0");
  return pad(d.getHours()) + ":" + pad(d.getMinutes());
}
function remaining(t, windowKey) {
  const seconds = t - now;
  if (seconds <= 0) return "待更新";
  if (seconds < 60) return "in <1m";
  if (seconds < 3600) return "in " + Math.floor(seconds / 60) + "m";
  const hours = Math.floor(seconds / 3600),
    days = Math.floor(hours / 24),
    h = hours % 24;
  if (windowKey === "h") {
    const minutes = Math.floor((seconds % 3600) / 60);
    return `in ${hours}h ${minutes}m`;
  }
  if (!days) return "in " + hours + "h";
  return "in " + days + "d" + (h ? " " + h + "h" : "");
}
function pct(x) {
  return x > 0 && x < 0.1
    ? "<0.1%"
    : x > 99.9 && x < 100
      ? ">99.9%"
      : Number(x.toFixed(1)) + "%";
}
const now = Date.now() / 1000;
function usageStyle(row, key) {
  const [used, reset] = row[key];
  const minutes = { h: 300, w: 10080, m: row.monthMinutes }[key];
  // Use the sample time so an offline snapshot cannot look safer as it ages.
  const elapsed = 1 - (reset - row.at) / (minutes * 60);
  if (!reset || reset <= now || !(elapsed >= 0 && elapsed < 1))
    return { col: used >= 90 ? red : used >= 70 ? amber : mint, mark: "" };
  // Bound startup noise in the first 5% of a window.
  const projected = used / Math.max(0.05, elapsed);
  const col = projected > 120 ? red : projected >= 80 ? amber : mint;
  const mark = col !== amber || Math.abs(projected - 100) < 1e-8
    ? "" : projected > 100 ? "⁺" : "⁻";
  return { col, mark };
}
const columns = ["h", "w", "m"],
  titles = ["5 小时", "7 天", "月额度"];
const rows = data && data.rows;
widget.backgroundColor = color(bg);
widget.setPadding(0, 0, 0, 0);
if (!rows) {
  label("AI Usage", 12, 14, W - 24, 16, mint, true);
  label("等待 iCloud 同步", 12, 52, W - 24, 13);
  label("稍后点按重试", 12, 78, W - 24, 11, soft);
} else if (small) {
  const key = (args.widgetParameter || "Codex").trim().toLowerCase();
  const i = Math.max(
      0,
      names.findIndex((n) => n.toLowerCase() === key),
    ),
    r = rows[i];
  label(names[i], 11, 10, 130, 15, bright, true);
  columns.forEach((k, j) => {
    const y = 38 + j * 27,
      a = r[k];
    const { col, mark } = a ? usageStyle(r, k) : { col: track, mark: "" };
    label(titles[j], 11, y, 52, 11, soft);
    label(
      a ? pct(a[0]) + mark : "—",
      65,
      y - 2,
      74,
      13,
      col,
      true,
      true,
    );
    if (a) {
      box(11, y + 16, 128, 2, track);
      box(11, y + 16, (128 * Math.min(a[0], 100)) / 100, 2, col);
    }
  });
  label("已用  " + (r.at ? clock(r.at) : "等待刷新"), 11, 124, 130, 10, soft);
} else {
  label("AI Usage", 12, big ? 10 : 4, 96, big ? 18 : 13, bright, true);
  label(
    "已用 · " + clock(data.at),
    118,
    big ? 14 : 5,
    190,
    big ? 11 : 10,
    mint,
    true,
    true,
  );
  const right = [162, 235, 308];
  const h = big ? 39 : 22;
  label("服务", 12, h, 78, 10, soft);
  titles.forEach((t, j) =>
    label(t, right[j] - 67, h, 67, 10, soft, false, true),
  );
  rows.forEach((r, i) => {
    const y = (big ? 60 : 39) + i * (big ? 37 : 15.2);
    if (big) box(12, y - 4, 296, 0.6, track);
    label(names[i], 12, y + (big ? 6 : 0), 85, big ? 12 : 10.6, bright, true);
    columns.forEach((k, j) => {
      const a = r[k],
        x = right[j];
      if (!a) {
        label("—", x - 55, y, 55, 11, soft, false, true);
        return;
      }
      const [v, t] = a,
        { col, mark } = usageStyle(r, k);
      label(pct(v) + mark, x - 69, y, 69, big ? 12 : 10.7, col, true, true);
      if (big) {
        box(x - 57, y + 16, 57, 2, track);
        box(x - 57, y + 16, (57 * Math.min(100, v)) / 100, 2, col);
        if (t) label(remaining(t, k), x - 70, y + 20, 70, 9.2, soft, false, true);
      }
    });
  });
  if (big)
    label("长度为已用额度  ·  颜色按重置前预计用量", 12, 317, 296, 9, soft);
}
let view = widget.addImage(c.getImage());
view.centerAlignImage();
view.imageSize = new Size(W, H);
view.applyFittingContentMode();
widget.refreshAfterDate = new Date(Date.now() + 300000);
Script.setWidget(widget);
if (!config.runsInWidget) await widget.presentLarge();
Script.complete();
