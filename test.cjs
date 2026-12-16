const fs = require("fs"),
  assert = require("assert"),
  raw = JSON.stringify({
    at: Date.now() / 1000,
    rows: Array(7).fill({
      h: [99.99, Date.now() / 1000 + 13350],
      w: [20, Date.now() / 1000 + 191000],
      m: [10, Date.now() / 1000 + 13350],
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
    console.log(f, "pass", rendered.length);
  }
})();
