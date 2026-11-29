window.__ModuleLoader__.load({id:"dsh-shopify",factory:(require)=>{var module={exports:{}};var exports=module.exports;
"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);
var import_react = __toESM(require("react"), 1);

// client/style.css
var style_default = ".dsh-shopify { max-width: 680px; color: var(--dsw-alias-label-primary, #202322); font: inherit; font-size: 14px; line-height: 1.6; }\n.dsh-shopify * { box-sizing: border-box; }\n.dsh-shopify-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 20px; margin: 12px 0 24px; }\n.dsh-shopify h2 { margin: 0 0 6px; font-size: 18px; font-weight: 600; }\n.dsh-shopify h3 { font-size: 14px; margin: 0 0 12px; font-weight: 600; }\n.dsh-shopify p { margin: 0; }\n.dsh-shopify-heading p, .dsh-shopify-hint, .dsh-shopify small { color: var(--dsw-alias-label-secondary, #6b716e); }\n.dsh-shopify-badge { flex-shrink: 0; border: 1px solid var(--dsw-alias-border-l4, #dbe1dd); border-radius: 6px; padding: 2px 8px; font-size: 12px; }\n.dsh-shopify-status { display: flex; gap: 12px; padding: 16px; margin-bottom: 24px; background: var(--dsw-alias-bg-layer-3, #f3f6f3); border-radius: 10px; overflow-wrap: anywhere; }\n.dsh-shopify-status strong { font-weight: 500; }\n.dsh-shopify-status p { margin: 2px 0; font-size: 13px; }\n.dsh-shopify small { font-size: 11px; }\n.dsh-shopify-dot { width: 8px; height: 8px; border-radius: 50%; margin-top: 8px; flex-shrink: 0; background: #949a97; }\n.dsh-shopify-dot.connected { background: #3d885e; }\n.dsh-shopify fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }\n.dsh-shopify label { display: block; font-weight: 500; margin-bottom: 6px; }\n.dsh-shopify input { width: 100%; height: 40px; padding: 8px 12px; font: inherit; color: inherit; border-radius: 7px; border: 1px solid var(--dsw-alias-border-l4, #d2dad5); background: var(--dsw-alias-bg-layer-3, #fff); }\n.dsh-shopify input:focus-visible, .dsh-shopify button:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary, #3c8059); outline-offset: 2px; }\n.dsh-shopify-hint { font-size: 12px; margin: 6px 0 22px !important; }\n.dsh-shopify-actions { display: flex; gap: 10px; flex-wrap: wrap; }\n.dsh-shopify button { font: inherit; font-size: 13px; border: 1px solid var(--dsw-alias-border-l4, #d2dad5); background: transparent; color: inherit; border-radius: 7px; padding: 8px 14px; cursor: pointer; }\n.dsh-shopify button.primary { background: #2f684a; color: #fff; border-color: #2f684a; }\n.dsh-shopify button:disabled, .dsh-shopify fieldset:disabled { opacity: .6; cursor: wait; }\n.dsh-shopify-message { border-left: 3px solid #3d885e; padding: 8px 12px; margin-top: 18px !important; }\n.dsh-shopify-message.error { border-color: #bb5d51; }\n.dsh-shopify-next { border-top: 1px solid var(--dsw-alias-border-l4, #dbe1dd); margin-top: 28px; padding-top: 22px; }\n.dsh-shopify blockquote { margin: 8px 0; padding: 10px 14px; border-left: 2px solid #739980; background: var(--dsw-alias-bg-layer-3, #f3f6f3); border-radius: 0 6px 6px 0; }\n.dsh-shopify button.link { border: 0; padding: 0; text-decoration: underline; text-underline-offset: 3px; color: var(--dsw-alias-label-secondary, #6b716e); }\n.dsh-shopify-disconnect p { margin-bottom: 10px; }\n.dsh-shopify-disconnect button + button { margin-left: 8px; }\n@media (max-width: 480px) { .dsh-shopify-heading { flex-direction: column; gap: 8px; } .dsh-shopify input { font-size: 16px; } }\n";

// client/index.tsx
function Settings({ call }) {
  const [view, setView] = (0, import_react.useState)({ configured: false });
  const [shop, setShop] = (0, import_react.useState)("");
  const [token, setToken] = (0, import_react.useState)("");
  const [busy, setBusy] = (0, import_react.useState)("loading");
  const [message, setMessage] = (0, import_react.useState)("");
  const [failed, setFailed] = (0, import_react.useState)(false);
  const [confirmDisconnect, setConfirmDisconnect] = (0, import_react.useState)(false);
  const lifetime = (0, import_react.useRef)(null);
  (0, import_react.useEffect)(() => {
    const abort = new AbortController();
    lifetime.current = abort;
    call({ action: "describe" }, abort.signal).then((value) => {
      if (!abort.signal.aborted) {
        setView(value);
        setShop(value.shop ?? "");
      }
    }).catch(() => {
      if (!abort.signal.aborted) {
        setMessage("\u65E0\u6CD5\u8BFB\u53D6\u8FDE\u63A5\u72B6\u6001\uFF0C\u8BF7\u5173\u95ED\u540E\u91CD\u65B0\u6253\u5F00\u63D2\u4EF6\u9875\u9762\u3002");
        setFailed(true);
      }
    }).finally(() => {
      if (!abort.signal.aborted) setBusy("");
    });
    return () => {
      abort.abort();
      lifetime.current = null;
    };
  }, [call]);
  async function run(action) {
    if (busy || !lifetime.current) return;
    const signal = lifetime.current.signal;
    setBusy(action);
    setMessage("");
    setFailed(false);
    try {
      const value = await call(action === "save" ? { action, shop, accessToken: token } : { action }, signal);
      if (signal.aborted) return;
      setView(value);
      setShop(value.shop ?? "");
      setToken("");
      setConfirmDisconnect(false);
      setMessage(action === "disconnect" ? "\u5DF2\u65AD\u5F00\u8FDE\u63A5\u5E76\u5220\u9664\u6B64\u63D2\u4EF6\u4FDD\u5B58\u7684\u51ED\u636E\u3002" : "\u5E97\u94FA\u4E0E\u62A5\u8868\u6743\u9650\u9A8C\u8BC1\u901A\u8FC7\uFF0C\u73B0\u5728\u53EF\u4EE5\u5728\u4F1A\u8BDD\u4E2D\u67E5\u8BE2\u3002");
    } catch (error) {
      if (!signal.aborted) {
        setFailed(true);
        setMessage(error instanceof Error ? error.message : "\u64CD\u4F5C\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u3002");
      }
    } finally {
      if (!signal.aborted) setBusy("");
    }
  }
  return /* @__PURE__ */ import_react.default.createElement("section", { className: "dsh-shopify", "aria-label": "Shopify \u5E97\u94FA\u8FDE\u63A5" }, /* @__PURE__ */ import_react.default.createElement("header", { className: "dsh-shopify-heading" }, /* @__PURE__ */ import_react.default.createElement("div", null, /* @__PURE__ */ import_react.default.createElement("h2", null, "\u8FDE\u63A5\u4F60\u7684 Shopify \u5E97\u94FA"), /* @__PURE__ */ import_react.default.createElement("p", null, "\u5C06\u9500\u552E\u62A5\u8868\u5E26\u5165\u5BF9\u8BDD\uFF0C\u968F\u65F6\u67E5\u8BE2\u548C\u6BD4\u8F83\u7ECF\u8425\u6307\u6807\u3002")), /* @__PURE__ */ import_react.default.createElement("span", { className: "dsh-shopify-badge" }, "\u53EA\u8BFB\u8BBF\u95EE")), /* @__PURE__ */ import_react.default.createElement("div", { className: "dsh-shopify-status", role: "status" }, /* @__PURE__ */ import_react.default.createElement("span", { className: view.configured ? "dsh-shopify-dot connected" : "dsh-shopify-dot" }), /* @__PURE__ */ import_react.default.createElement("div", null, /* @__PURE__ */ import_react.default.createElement("strong", null, busy === "loading" ? "\u6B63\u5728\u8BFB\u53D6\u914D\u7F6E\u2026" : view.configured ? "\u5DF2\u4FDD\u5B58\u5E97\u94FA\u8FDE\u63A5" : "\u5C1A\u672A\u8FDE\u63A5\u5E97\u94FA"), /* @__PURE__ */ import_react.default.createElement("p", null, view.configured ? `${view.shop} \xB7 ${view.currency} \xB7 ${view.timezone}` : "\u586B\u5199\u5E97\u94FA\u548C Token\uFF0C\u9A8C\u8BC1\u540E\u5373\u53EF\u4F7F\u7528\u3002"), view.checkedAt && /* @__PURE__ */ import_react.default.createElement("small", null, "\u4E0A\u6B21\u9A8C\u8BC1\uFF1A", new Date(view.checkedAt).toLocaleString(), "\uFF08\u5F53\u524D\u72B6\u6001\u53EF\u901A\u8FC7\u201C\u68C0\u67E5\u8FDE\u63A5\u201D\u786E\u8BA4\uFF09"))), /* @__PURE__ */ import_react.default.createElement("form", { onSubmit: (event) => {
    event.preventDefault();
    void run("save");
  } }, /* @__PURE__ */ import_react.default.createElement("fieldset", { disabled: Boolean(busy) }, /* @__PURE__ */ import_react.default.createElement("label", { htmlFor: "dsh-shopify-shop" }, "\u5E97\u94FA\u57DF\u540D"), /* @__PURE__ */ import_react.default.createElement("input", { id: "dsh-shopify-shop", name: "shop", value: shop, onChange: (event) => setShop(event.target.value), placeholder: "your-store.myshopify.com", autoCapitalize: "none", autoCorrect: "off", spellCheck: false, maxLength: 255, required: true }), /* @__PURE__ */ import_react.default.createElement("p", { className: "dsh-shopify-hint" }, "\u586B\u5199 myshopify.com \u57DF\u540D\u6216\u77ED\u5E97\u540D\uFF0C\u4E0D\u662F\u5E97\u94FA\u663E\u793A\u540D\u79F0\u3002"), /* @__PURE__ */ import_react.default.createElement("label", { htmlFor: "dsh-shopify-token" }, "Admin API Access Token"), /* @__PURE__ */ import_react.default.createElement("input", { id: "dsh-shopify-token", name: "accessToken", type: "password", value: token, onChange: (event) => setToken(event.target.value), autoComplete: "new-password", placeholder: view.configured ? "\u7559\u7A7A\u4FDD\u7559\u5F53\u524D\u5E97\u94FA\u7684 Token" : "\u8F93\u5165 Shopify Admin API Token", maxLength: 4096, required: !view.configured }), /* @__PURE__ */ import_react.default.createElement("p", { className: "dsh-shopify-hint" }, "\u5E94\u7528\u9700\u5177\u5907 read_reports \u6743\u9650\u3002Token \u4EC5\u4FDD\u5B58\u5728 DSH \u672C\u673A\u51ED\u636E\u5E93\u4E2D\uFF0C\u4E0D\u4F1A\u53D1\u7ED9\u6A21\u578B\u3002"), /* @__PURE__ */ import_react.default.createElement("div", { className: "dsh-shopify-actions" }, /* @__PURE__ */ import_react.default.createElement("button", { className: "primary", type: "submit" }, busy === "save" ? "\u6B63\u5728\u9A8C\u8BC1\u2026" : "\u9A8C\u8BC1\u5E76\u4FDD\u5B58"), view.configured && /* @__PURE__ */ import_react.default.createElement("button", { type: "button", onClick: () => void run("check") }, busy === "check" ? "\u6B63\u5728\u68C0\u67E5\u2026" : "\u68C0\u67E5\u8FDE\u63A5")))), message && /* @__PURE__ */ import_react.default.createElement("p", { className: failed ? "dsh-shopify-message error" : "dsh-shopify-message", role: failed ? "alert" : "status" }, message), view.configured && /* @__PURE__ */ import_react.default.createElement("div", { className: "dsh-shopify-next" }, /* @__PURE__ */ import_react.default.createElement("h3", null, "\u56DE\u5230\u4F1A\u8BDD\uFF0C\u8BD5\u7740\u95EE"), /* @__PURE__ */ import_react.default.createElement("blockquote", null, "\u6628\u5929\u51C0\u9500\u552E\u989D\u3001\u8BA2\u5355\u6570\u548C\u5BA2\u5355\u4EF7\u662F\u591A\u5C11\uFF1F"), /* @__PURE__ */ import_react.default.createElement("blockquote", null, "\u6700\u8FD1 7 \u5929\u76F8\u6BD4\u4E4B\u524D 7 \u5929\uFF0C\u54EA\u4E2A\u9500\u552E\u6E20\u9053\u8D21\u732E\u4E86\u53D8\u5316\uFF1F"), /* @__PURE__ */ import_react.default.createElement("p", { className: "dsh-shopify-hint" }, "\u65E5\u671F\u6309\u5E97\u94FA\u65F6\u533A\u8BA1\u7B97\u3002\u67E5\u8BE2\u7ED3\u679C\u4F1A\u9644\u4E0A\u6570\u636E\u53E3\u5F84\u548C\u67E5\u8BE2\u65F6\u95F4\u3002"), !confirmDisconnect ? /* @__PURE__ */ import_react.default.createElement("button", { type: "button", className: "link", disabled: Boolean(busy), onClick: () => setConfirmDisconnect(true) }, "\u65AD\u5F00\u8FDE\u63A5\u2026") : /* @__PURE__ */ import_react.default.createElement("div", { className: "dsh-shopify-disconnect" }, /* @__PURE__ */ import_react.default.createElement("p", null, "\u65AD\u5F00\u4F1A\u5220\u9664\u672C\u63D2\u4EF6\u4FDD\u5B58\u7684 Token\uFF0C\u4E4B\u540E\u9700\u91CD\u65B0\u914D\u7F6E\u3002"), /* @__PURE__ */ import_react.default.createElement("button", { type: "button", disabled: Boolean(busy), onClick: () => void run("disconnect") }, busy === "disconnect" ? "\u6B63\u5728\u65AD\u5F00\u2026" : "\u65AD\u5F00\u5E76\u5220\u9664\u51ED\u636E"), /* @__PURE__ */ import_react.default.createElement("button", { type: "button", disabled: Boolean(busy), onClick: () => setConfirmDisconnect(false) }, "\u53D6\u6D88"))));
}
var inject = ["slots", "locale", "connection"];
function apply(ctx) {
  ctx.effect(() => {
    const style = document.createElement("style");
    style.textContent = style_default;
    document.head.appendChild(style);
    return () => style.remove();
  });
  ctx.effect(() => ctx.locale.register("shopify", { en: { title: "Shopify Analytics" }, zh: { title: "Shopify \u62A5\u8868\u52A9\u624B" } }));
  const call = async (payload, signal) => {
    const response = await ctx.connection.rpc.call("/api", "dsh-shopify", payload, signal);
    if (!response.ok) throw new Error(response.error.message);
    const value = response.value;
    if (!value || typeof value !== "object" || !("configured" in value) || typeof value.configured !== "boolean") throw new Error("\u8FDE\u63A5\u72B6\u6001\u54CD\u5E94\u65E0\u6548\uFF0C\u8BF7\u91CD\u8BD5\u3002");
    return value;
  };
  ctx.slots.inject("plugins.bundle.config", () => ctx.slots.register({ name: "plugins.bundle.config", key: "dsh-shopify", locale: "shopify" }, () => /* @__PURE__ */ import_react.default.createElement(Settings, { call })));
}
return module.exports;}});
