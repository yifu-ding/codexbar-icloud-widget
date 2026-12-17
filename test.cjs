const fs = require("fs"),
  assert = require("assert"),
  raw = JSON.stringify({
    at: Date.now() / 1000,
    rows: Array(7).fill({
      at: Date.now() / 1000,
      h: [99.99, Date.now() / 1000 + 13350],
      w: [60, Date.now() / 1000 + 191000],
      monthMinutes: 43200,
      m: [99.8, Date.now() / 1000 + 13350],
    }),
  });
const AsyncFunction = (async () => {}).constructor,
  code = fs.readFileSync("AI Usage.js", "utf8");
let rendered = [],
  fail = false,
  localData;
const fm = {
  joinPath: () => "",
  documentsDirectory: () => "",
  cacheDirectory: () => "",
  downloadFileFromiCloud: async () => {
    if (fail) throw Error();
  },
  readString: () => raw,
};
global.FileManager = {
  iCloud: () => fm,
  local: () => ({
    ...fm,
    readString: () => localData,
    writeString: (p, v) => (localData = v),
  }),
};
global.ListWidget = class {
  setPadding() {}
  addImage() {
    return { centerAlignImage() {}, applyFittingContentMode() {} };
  }
  async presentLarge() {}
};
global.Script = { setWidget() {}, complete() {} };
global.Color = class {};
global.Font = { boldSystemFont: (v) => v, systemFont: (v) => v };
global.Size = class {
  constructor(w, h) {
    Object.assign(this, { w, h });
  }
};
global.Rect = class {
  constructor(x, y, w, h) {
    Object.assign(this, { x, y, w, h });
  }
};
global.DrawContext = class {
  setFillColor() {}
  setTextColor() {}
  setFont() {}
  setTextAlignedRight() {}
  setTextAlignedLeft() {}
  drawTextInRect(t, b) {
    this.fillRect(b);
    rendered.push(t);
  }
  fillRect({ x, y, w, h }) {
    assert(x >= 0 && y >= 0 && x + w <= this.size.w && y + h <= this.size.h);
  }
  getImage() {}
};
(async () => {
  for (const f of ["small", "medium", "large", "app", "offline", "empty"]) {
    global.config = { widgetFamily: f, runsInWidget: f != "app" };
    global.args = { widgetParameter: "Volc Plan" };
    fail = ["offline", "empty"].includes(f);
    if (f == "empty") localData = null;
    rendered = [];
    await new AsyncFunction(code)();
    assert(rendered.includes(f == "empty" ? "等待 iCloud 同步" : ">99.9%"));
    if (f == "large" || f == "app") {
      assert(rendered.includes("in 3h 42m"));
      assert(rendered.includes("in 2d 5h"));
      assert(rendered.includes("in 3h"));
    }
    if (f !== "empty") {
      assert(rendered.includes("60%⁻"));
      assert(rendered.includes("99.8%⁺"));
    }
    console.log(f, "pass", rendered.length);
  }
})();

// Fix the sample time so stale data cannot change the projection.
const sample = 1700000000;
const style = new Function(
  "now", "mint", "amber", "red",
  code.slice(code.indexOf("function usageStyle("), code.indexOf("const columns")) +
    "\nreturn usageStyle;"
)(sample + 60, "green", "yellow", "red");

for (const [projected, col, mark] of [
  [79.99, "green", ""],
  [80, "yellow", "⁻"],
  [99.99, "yellow", "⁻"],
  [100, "yellow", ""],
  [100.01, "yellow", "⁺"],
  [120, "yellow", "⁺"],
  [120.01, "red", ""],
]) {
  for (const [key, minutes] of [["h", 300], ["w", 10080], ["m", 44640]]) {
    const row = { at: sample, monthMinutes: 44640, [key]: [projected / 2, sample + minutes * 30] };
    assert.deepStrictEqual(style(row, key), { col, mark });
  }
}
for (const [used, reset, col] of [
  [1, sample + 17999, "green"],
  [70, sample, "yellow"],
  [90, sample + 30, "red"],
  [75, null, "yellow"],
]) {
  assert.deepStrictEqual(style({ at: sample, h: [used, reset] }, "h"), { col, mark: "" });
}
const monthly = { at: sample, m: [70, sample + 3600] };
assert.deepStrictEqual(style(monthly, "m"), { col: "yellow", mark: "" });
assert.strictEqual(style({ ...monthly, monthMinutes: 44640 }, "m").col, "green");
