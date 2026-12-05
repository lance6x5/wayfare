/* Wayfare · © 2026 Silverlight DevTech. All rights reserved. */
// Drives a Chrome or Edge page over the DevTools Protocol using Node's built-in
// WebSocket. Clicks and keys are real browser input events (Input.dispatch*),
// not DOM shortcuts, so they go through the same path as a person's mouse and keyboard.

/** @param {number} ms */
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Cdp {
  /** @param {string} wsUrl */
  static async connect(wsUrl) {
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    });
    return new Cdp(ws);
  }

  /** @param {WebSocket} ws */
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    /** @type {Map<number, { resolve: (v: any) => void, reject: (e: Error) => void }>} */
    this.pending = new Map();
    /** @type {((msg: any) => void)[]} */
    this.listeners = [];
    ws.addEventListener("message", (e) => {
      const msg = JSON.parse(String(e.data));
      if (msg.id && this.pending.has(msg.id)) {
        const p = /** @type {any} */ (this.pending.get(msg.id));
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
      } else {
        for (const l of this.listeners) l(msg);
      }
    });
  }

  /** @param {string} method @param {object} [params] @returns {Promise<any>} */
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }

  close() {
    this.ws.close();
  }
}

export class Driver {
  /** @param {Cdp} cdp */
  constructor(cdp) {
    this.cdp = cdp;
  }

  /** @param {string} expression @returns {Promise<any>} */
  async eval(expression) {
    const r = await this.cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }

  /**
   * Poll an in-page expression until it is truthy.
   * @param {string} expression
   * @param {string} what  shown when it times out
   * @param {number} [timeout]
   */
  async waitFor(expression, what, timeout = 6000) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (await this.eval(`Boolean(${expression})`).catch(() => false)) return;
      await sleep(60);
    }
    throw new Error(`timed out waiting for ${what}`);
  }

  /** @param {string} selector @param {string} [text] only the element whose text matches */
  async centerOf(selector, text) {
    const pos = await this.eval(`(() => {
      const sel = ${JSON.stringify(selector)};
      const text = ${JSON.stringify(text ?? null)};
      const list = [...document.querySelectorAll(sel)];
      const el = text === null ? list[list.length - 1] : list.find((e) => e.textContent.trim() === text);
      if (!el) return null;
      el.scrollIntoView({ block: "center", inline: "nearest" });
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return null;
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    return pos;
  }

  /**
   * A real mouse click at the centre of the element.
   * @param {string} selector
   * @param {string} [text]
   */
  async click(selector, text) {
    let pos = null;
    const end = Date.now() + 6000;
    while (!pos && Date.now() < end) {
      pos = await this.centerOf(selector, text);
      if (!pos) await sleep(60);
    }
    if (!pos) throw new Error(`nothing clickable for ${selector}${text ? ` "${text}"` : ""}`);
    const base = { x: pos.x, y: pos.y, button: "left", clickCount: 1 };
    await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: pos.x, y: pos.y });
    await this.cdp.send("Input.dispatchMouseEvent", { type: "mousePressed", ...base });
    await this.cdp.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...base });
    await sleep(40);
  }

  /** @param {string} text typed one key at a time into the focused field */
  async type(text) {
    for (const ch of text) {
      await this.cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: ch, text: ch, unmodifiedText: ch });
      await this.cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: ch });
    }
  }

  /**
   * A named key: Enter, Tab, Backspace, End.
   * @param {"Enter" | "Tab" | "Backspace" | "End" | "Space"} key
   */
  async press(key) {
    const codes = { Enter: [13, "\r"], Tab: [9, ""], Backspace: [8, ""], End: [35, ""], Space: [32, " "] };
    const [vk, text] = codes[key];
    const code = key === "Space" ? "Space" : key;
    const keyText = key === "Space" ? " " : key;
    await this.cdp.send("Input.dispatchKeyEvent", {
      type: text ? "keyDown" : "rawKeyDown",
      key: keyText,
      code,
      windowsVirtualKeyCode: vk,
      text,
    });
    await this.cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: keyText, code, windowsVirtualKeyCode: vk });
    await sleep(30);
  }

  /**
   * Put the caret in a text field (by a real click) and delete what it holds.
   * @param {string} selector
   */
  async clear(selector) {
    await this.click(selector);
    const length = await this.eval(`document.querySelector(${JSON.stringify(selector)}).value.length`);
    await this.press("End");
    for (let i = 0; i < length; i++) await this.press("Backspace");
  }

  /** @param {string} selector @param {string} value a select box, chosen with a change event */
  async choose(selector, value) {
    await this.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event("change", { bubbles: true }));
    })()`);
    await sleep(40);
  }

  /** @param {string} selector @param {string} path a file on this computer */
  async setFile(selector, path) {
    const { root } = await this.cdp.send("DOM.getDocument", { depth: -1 });
    const { nodeId } = await this.cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    await this.cdp.send("DOM.setFileInputFiles", { nodeId, files: [path] });
  }

  /** @param {string} url */
  async navigate(url) {
    await this.cdp.send("Page.navigate", { url });
    await sleep(80);
  }

  async reload() {
    await this.cdp.send("Page.reload", { ignoreCache: false });
    await sleep(120);
  }
}
