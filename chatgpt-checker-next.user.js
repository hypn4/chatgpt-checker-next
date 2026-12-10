// ==UserScript==
// @name         ChatGPT Checker Next
// @namespace    https://github.com/zetaloop/chatgpt-checker-next
// @homepage     https://github.com/zetaloop/chatgpt-checker-next
// @author       zetaloop
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHBhdGggZmlsbD0iIzJjM2U1MCIgZD0iTTMyIDJDMTUuNDMyIDIgMiAxNS40MzIgMiAzMnMxMy40MzIgMzAgMzAgMzAgMzAtMTMuNDMyIDMwLTMwUzQ4LjU2OCAyIDMyIDJ6bTAgNTRjLTEzLjIzMyAwLTI0LTEwLjc2Ny0yNC0yNFMxOC43NjcgOCAzMiA4czI0IDEwLjc2NyAyNCAyNFM0NS4yMzMgNTYgMzIgNTZ6Ii8+PHBhdGggZmlsbD0iIzNkYzJmZiIgZD0iTTMyIDEyYy0xMS4wNDYgMC0yMCA4Ljk1NC0yMCAyMHM4Ljk1NCAyMCAyMCAyMCAyMC04Ljk1NCAyMC0yMFM0My4wNDYgMTIgMzIgMTJ6bTAgMzZjLTguODM3IDAtMTYtNy4xNjMtMTYtMTZzNy4xNjMtMTYgMTYtMTYgMTYgNy4xNjMgMTYgMTZTNDAuODM3IDQ4IDMyIDQ4eiIvPjxwYXRoIGZpbGw9IiMwMGZmN2YiIGQ9Ik0zMiAyMGMtNi42MjcgMC0xMiA1LjM3My0xMiAxMnM1LjM3MyAxMiAxMiAxMiAxMi01LjM3MyAxMi0xMlMzOC42MjcgMjAgMzIgMjB6bTAgMjBjLTQuNDE4IDAtOC0zLjU4Mi04LThzMy41ODItOCA4LTggOCAzLjU4MiA4IDgtMy41ODIgOC04IDh6Ii8+PGNpcmNsZSBmaWxsPSIjZmZmIiBjeD0iMzIiIGN5PSIzMiIgcj0iNCIvPjwvc3ZnPg==
// @version      5.8.0
// @description  查看 ChatGPT 和 Codex 的账号、用量与服务信息。
// @match        *://chatgpt.com/*
// @grant        GM_addElement
// @grant        unsafeWindow
// @sandbox      raw
// @run-at       document-start
// @noframes
// @downloadURL  https://github.com/zetaloop/chatgpt-checker-next/raw/refs/heads/main/chatgpt-checker-next.user.js
// @updateURL    https://github.com/zetaloop/chatgpt-checker-next/raw/refs/heads/main/chatgpt-checker-next.user.js
// @license AGPLv3
// ==/UserScript==

(function () {
  "use strict";

  const pageWindow = unsafeWindow;
  const currentPageMode = pageWindow.location.pathname.startsWith("/codex") ? "codex" : "chatgpt";
  const isChatgptMode = currentPageMode === "chatgpt";
  const isCodexMode = currentPageMode === "codex";
  const ALL_PAGES = ["home", "chat", "dot"];
  const CUSTOM_OPTION = "__checker_next_custom__";
  const NOT_STARTED_BADGE = '<span style="color:#9ca3af"> (未开始)</span>';

  const byId = (id) => document.getElementById(id);
  const createOption = (value, text = value, disabled = false) =>
    Object.assign(document.createElement("option"), { value, textContent: text, disabled });
  const defineGetter = (target, key, get) =>
    Object.defineProperty(target, key, { configurable: true, enumerable: true, get });
  const defineValue = (target, key, value) =>
    Object.defineProperty(target, key, {
      configurable: true,
      enumerable: true,
      writable: true,
      value,
    });

  function createSignal(initial) {
    let value = initial;
    const listeners = new Set();
    const notify = () => {
      for (const fn of listeners) fn();
    };
    return {
      get: () => value,
      notify,
      set(next) {
        if (!Object.is(value, next)) {
          value = next;
          notify();
        }
      },
      subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    };
  }

  const readBool = (key, defaultValue) =>
    isChatgptMode &&
    (defaultValue ? localStorage.getItem(key) !== "false" : localStorage.getItem(key) === "true");

  const featureUnits = [];
  const entries = [];
  const bindings = {};
  const reportedFailures = new Set();

  const wrappedComponents = new WeakSet();
  let enabledEntries = new Set();
  let enabledRules = new Set();
  let runtimeRequire = null;
  let environmentState = null;
  let injectionStarted = false;
  let moduleState = null;
  let injectionFailure = null;
  let refreshModuleState = () => renderInjectionStatus();

  const native = new Proxy(
    {},
    { get: (target, name) => (name in target ? target[name] : bindings[name]?.()) },
  );
  const el = (...args) => native.createElement(...args);
  const guard = (node, props = null) => el(native.ErrorBoundary, props, node);

  const createLazyContext = () => {
    let ctx;
    const context = () => (ctx ??= native.createContext(null));
    return {
      use: () => native.useContext(context()),
      provide: (value, children) => el(context().Provider, { value }, children),
    };
  };

  const shared = {
    appScope: null,
    homeScope: null,
    conversations: new Map(),
    headerExtensions: [],
    assistantSlots: [],
    assistantActionsCtx: createLazyContext(),
    getAssistantCopy: null,
  };

  const defineFeature = (unit) => (featureUnits.push(unit), unit);

  function defineToggleFeature(spec) {
    const { id, label, key, defaultValue, tooltip, itemKey, activeLabel, pages, onChange } = spec;
    const signal = createSignal(readBool(key, defaultValue));
    const set = (next) => {
      signal.set(next);
      localStorage.setItem(key, String(next));
      onChange?.(next);
      refreshModuleState();
    };
    defineFeature({
      itemKey,
      active: itemKey
        ? (page) => (!pages || pages.includes(page)) && signal.get() && activeLabel
        : undefined,
      row: {
        html: (ui) =>
          spec.renderHtml
            ? spec.renderHtml(ui)
            : `<div id="${id}-container" class="checker-next-row"><span>${label}${ui.help(`${id}-tooltip`)}</span>${ui.toggleSwitch(id)}</div>`,
        bind(ui) {
          ui.setTooltip(byId(`${id}-tooltip`), tooltip);
          const input = isChatgptMode ? byId(`${id}-toggle`) : null;
          if (!(input instanceof HTMLInputElement)) return;
          input.checked = signal.get();
          input.addEventListener("change", () => set(input.checked));
        },
      },
    });
    return {
      signal,
      get: signal.get,
      set,
      use: () => native.useSyncExternalStore(signal.subscribe, signal.get, signal.get),
    };
  }

  function getPage(pathname = pageWindow.location.pathname) {
    if (pathname === "/") return "home";
    if (pathname.startsWith("/dots/")) return "dot";
    if (/^\/(?:c|share|g\/[^/]+\/(?:shared\/)?c)\//.test(pathname)) return "chat";
  }

  const getActiveItems = (page) =>
    Object.fromEntries(
      featureUnits.filter((u) => u.itemKey).map((u) => [u.itemKey, u.active(page)]),
    );

  const syncEnabledEntries = () => {
    const pages = ALL_PAGES.map((page) => [page, getActiveItems(page)]);
    const check = (use) => !use || pages.some(([page, items]) => Boolean(use(items, page)));
    enabledEntries = new Set(entries.filter((e) => check(e.use)));
    enabledRules = new Set(
      entries.flatMap((e) =>
        enabledEntries.has(e) && e.rules ? e.rules.filter((r) => check(r.use)) : [],
      ),
    );
  };

  const isEntryEnabled = (entry) => enabledEntries.has(entry);

  function reportFailure(message) {
    if (reportedFailures.has(message)) return;
    reportedFailures.add(message);
    console.error(`[CheckerNext] ${message}`);
  }

  function reportInjectionFailure(error) {
    injectionFailure = String(error);
    reportFailure(`模块注入失败：${error}`);
    renderInjectionStatus();
  }

  const reportOperationFailure = (operation, error) =>
    console.error(`[CheckerNext] ${operation}失败：`, error);

  function formatAbsoluteTime(ts) {
    const parts =
      ts == null || !native.intl
        ? null
        : shared.appScope?.get(native.intl)?.formatDateToParts(ts, {
            year: "numeric",
            month: "numeric",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hourCycle: "h23",
            numberingSystem: "latn",
          });
    if (!parts) return "";
    const v = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${v.year}-${Number(v.month)}-${Number(v.day)} ${v.hour}:${v.minute}:${v.second}`;
  }

  const single = (items, label) => {
    if (items.length !== 1) throw new Error(`${label}匹配到 ${items.length} 个结果`);
    return items[0];
  };

  const readExports = (exportsObject) => {
    const pairs = [];
    for (const key of Object.keys(exportsObject)) {
      try {
        pairs.push([key, exportsObject[key]]);
      } catch (error) {
        if (error?.name !== "ReferenceError") throw error;
      }
    }
    return pairs;
  };

  const findExport = (exportsObject, label, select) => {
    const matches = readExports(exportsObject).filter(([key, value]) =>
      typeof select === "string" ? key === select : select(value, key),
    );
    return [matches.map(([k]) => k), single([...new Set(matches.map(([, v]) => v))], label)];
  };

  const matchFunction = (select) => (value, key) =>
    typeof value === "function" &&
    (typeof select === "string" ? key === select : select(value.toString(), value, key));

  const wrapExport = (exportsObject, label, select, createWrapper, source) => {
    const [keys, fn] = findExport(exportsObject, label, matchFunction(select));
    const wrapped = createWrapper(fn, source, exportsObject);
    for (const key of keys) defineGetter(exportsObject, key, () => wrapped);
    return fn;
  };

  const parseExports = (source) => {
    const header = source.match(/^[^(]+\([^,]+,([^,]+),([^)]*)\)\{/);
    const call = header && `${header[2]}.d(${header[1]},{`;
    let i = call ? source.lastIndexOf(call) : -1;
    if (i < 0) return {};
    const map = {};
    let depth = 0;
    for (i += call.length - 1; i < source.length; i++) {
      const ch = source[i];
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      else if (ch === ")" && depth === 0) break;
      if (depth === 1 && (ch === "{" || ch === ",")) {
        const m = /^([\w$]+):(?:\(\)=>)?([\w$.]+)(?=[,}])/.exec(source.slice(i + 1));
        if (m) map[m[1]] = m[2];
      }
    }
    return map;
  };

  const findExportBySymbol = (exportsObject, getters, symbol, label) =>
    exportsObject[
      single(
        Object.entries(getters).filter(([, v]) => v === symbol),
        label,
      )[0]
    ];

  const imported = (source, reference, label) => {
    const [ns, key] = reference.split(".");
    const pattern = new RegExp(`(?<![\\w$])${RegExp.escape(ns)}=[\\w$]+\\("([^"]+)"\\)`, "g");
    return [single([...source.matchAll(pattern)], label)[1], key];
  };

  const bindModuleRef = (name, [moduleId, exportKey]) => {
    bindings[name] = () => runtimeRequire?.(moduleId)[exportKey];
  };

  const registerEntry = (entry) => {
    for (const name of entry.provides ?? []) {
      bindings[name] = () => {
        if (!entry.id || !runtimeRequire) return undefined;
        delete bindings[name];
        runtimeRequire(entry.id);
        return native[name];
      };
    }
    entries.push(entry);
    return entry;
  };

  const hook = (label, predicate, onExports, options = {}) =>
    registerEntry({ ...options, label, predicate, onExports });

  const bind = (name, label, predicate, select, options = {}) =>
    hook(
      label,
      predicate,
      (exportsObject) => {
        native[name] = findExport(
          exportsObject,
          label,
          options.raw ? select : matchFunction(select),
        )[1];
      },
      { ...options, provides: [name] },
    );

  const bindFunctions = (exports, selectors) => {
    for (const [name, select] of Object.entries(selectors)) {
      native[name] = findExport(exports, name, matchFunction(select))[1];
    }
  };

  const wrap = (label, predicate, select, createWrapper, options = {}) =>
    hook(
      label,
      predicate,
      (exportsObject, source) => wrapExport(exportsObject, label, select, createWrapper, source),
      options,
    );

  const wrapComponent = (label, predicate, rules, options = {}) => {
    const pairs = typeof rules[0] === "function" ? [rules] : rules;
    const entry = registerEntry({ ...options, label, predicate, rules: [] });
    for (const [matchComponent, createWrapper, use] of pairs) {
      entry.rules.push({ matchComponent, createWrapper, use, wrappers: new WeakMap() });
    }
    return entry;
  };

  const isComponentLike = (v) =>
    typeof v === "function" ||
    Boolean(
      v && typeof v === "object" && (isComponentLike(v.type) || typeof v.render === "function"),
    );

  const isElementFactoryHost = (ns) =>
    Boolean(
      ns &&
      typeof ns === "object" &&
      ns.Fragment &&
      (typeof ns.jsx === "function" || typeof ns.createElement === "function"),
    );

  const resolveRecordComponent = (record, type) => {
    if (typeof type !== "function") {
      if (!type || typeof type !== "object") return type;
      const key = isComponentLike(type.type)
        ? "type"
        : typeof type.render === "function"
          ? "render"
          : null;
      if (!key) return type;
      const cached = record.components.get(type);
      if (cached) return cached;
      const inner = resolveRecordComponent(record, type[key]);
      const next = inner === type[key] ? type : { ...type, [key]: inner };
      record.components.set(type, next);
      return next;
    }
    if (wrappedComponents.has(type)) return type;
    const cached = record.components.get(type);
    if (cached) return cached;
    let source;
    let current = type;
    for (const entry of record.entries) {
      if (!entry.rules || entry.multi) continue;
      for (const rule of entry.rules) {
        if (!enabledRules.has(rule)) continue;
        source ??= Function.prototype.toString.call(type);
        if (rule.matchComponent(source, type)) {
          let wrapped = rule.wrappers.get(current);
          if (!wrapped) {
            wrapped = rule.createWrapper(current);
            rule.wrappers.set(current, wrapped);
            wrappedComponents.add(wrapped);
          }
          if (!rule.seen) {
            rule.seen = true;
            record.schedule();
          }
          current = wrapped;
        }
      }
    }
    record.components.set(type, current);
    return current;
  };

  const afterCall = (fn, callback) =>
    function (...args) {
      const result = fn.apply(this, args);
      try {
        callback(args, result);
      } catch (error) {
        reportOperationFailure("读取原生状态", error);
      }
      return result;
    };

  const observeComponent = (fn, Observer) => (props) =>
    native.createElement(
      native.Fragment,
      null,
      native.createElement(fn, props),
      native.createElement(native.ErrorBoundary, null, native.createElement(Observer, props)),
    );

  const useSignal = (signal) => () =>
    native.useSyncExternalStore(signal.subscribe, signal.get, signal.get);

  let watchedEnvNode;
  let stopWatchingEnv;
  const watchEnvironment = () => {
    const key = native.intl;
    const scope = shared.appScope;
    if (!scope || !key || watchedEnvNode === scope.node) return;
    stopWatchingEnv?.();
    try {
      stopWatchingEnv = scope.watch((current) => {
        try {
          const intl = current.get(key);
          if (!intl) return;
          const timeZone = intl
            .formatDateToParts(Date.now(), { timeZoneName: "short" })
            .find((p) => p.type === "timeZoneName")?.value;
          environmentState = { timeZone: timeZone ?? null, locale: intl.locale ?? null };
          renderMetrics();
        } catch (error) {
          reportOperationFailure("读取地区与时区", error);
        }
      });
      watchedEnvNode = scope.node;
    } catch (error) {
      reportOperationFailure("订阅地区与时区", error);
    }
  };

  const registerNative = (values) => {
    Object.assign(native, values);
    if (values.Component && !native.ErrorBoundary) {
      native.ErrorBoundary = class extends values.Component {
        state = { failed: false };
        static getDerivedStateFromError = () => ({ failed: true });
        componentDidCatch(error) {
          reportOperationFailure("渲染增强组件", error);
        }
        render() {
          return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
        }
      };
    }
    if (values.intl) queueMicrotask(watchEnvironment);
  };

  const isUserMessage = (s) =>
    s.includes('"user-message"') && /sentAtMs:[\w$]+\.sentAtMs\b/.test(s);
  const isMessageActions = (s) => s.includes("assistantItem:") && s.includes("copyText:");
  const isTurnView = (s) =>
    s.includes("favoriteSourceMessageIds:") &&
    s.includes(".messageIds") &&
    s.includes("imageItems:");
  const isMessageModule = (s) => s.includes("getCopyHtml") && s.includes("sourcesAction:");
  const usesFormattedCopy = (items, page) =>
    page === "chat" && !items.raw && (items.copy || items.details);

  hook(
    "国际化状态模块",
    (s) => s.includes('locale:"en",messages:{}') && !s.includes(".formatMessage"),
    (exportsObject) => {
      registerNative({ intl: findExport(exportsObject, "国际化状态接口", (v) => v != null)[1] });
    },
    { provides: ["intl"] },
  );

  hook(
    "React 模块",
    (s) => s.includes(".useSyncExternalStore=") && s.includes(".createElement="),
    registerNative,
  );

  const readsScope = (s) =>
    s.includes(".useMemo)") && s.includes(".chain=") && s.includes(".value=");
  wrap(
    "状态作用域模块",
    readsScope,
    readsScope,
    (fn) => {
      const wrapped = afterCall(fn, (_, scope) => {
        if (scope.scope.__scopeBrand === "AppScope") {
          shared.appScope = scope;
          queueMicrotask(watchEnvironment);
        } else if (
          scope.scope.__scopeBrand === "ComposerScope" &&
          scope.value.kind === "new" &&
          scope.value.entrypoint === "home"
        ) {
          const route = scope.getOwnValue(native.routeScope);
          if (
            route.pathname === pageWindow.location.pathname &&
            (route.search ?? "") === pageWindow.location.search
          ) {
            shared.homeScope = { pathname: route.pathname, scope };
          }
        }
      });
      native.useScope = wrapped;
      return wrapped;
    },
    { provides: ["useScope"] },
  );

  for (const [name, brand] of [
    ["routeScope", "RouteScope"],
    ["composerScope", "ComposerScope"],
  ]) {
    bind(
      name,
      brand,
      (s) => s.includes(`)("${brand}",`),
      (v) => v?.__scopeBrand === brand,
      { raw: true },
    );
  }

  bind(
    "useValue",
    "状态订阅模块",
    (s) => s.includes(".createSubscriberStore(") && s.includes(".useSyncExternalStore)"),
    (_, fn) => fn.length === 3,
    {
      use: (items, page) =>
        page === "dot" ? items.model : page === "chat" && (items.approval || items.links),
    },
  );

  const mapsTurns = (s) => s.includes("renderedTurns:") && s.includes("isMostRecentTurn:");
  wrap(
    "会话轮次模块",
    mapsTurns,
    mapsTurns,
    (fn) =>
      afterCall(fn, ([props]) => {
        shared.conversations.set(props.conversationId, {
          id: props.conversationId,
          isWorkConversation: props.isWorkConversation,
          copyReady: props.renderedTurns.length > 0,
          turns: props.isReadOnly || props.isTemporaryChat ? props.renderedTurns : undefined,
        });
      }),
    { page: "chat" },
  );

  const isConversationPageView = (s) =>
    /\{[^{}]*\bisInlinePreview:[^{}]*\}=[\w$]+/.test(s) && s.includes("serverConversationId:");
  wrapComponent(
    "会话页面模块",
    (s) => s.includes("ChatGptConversationPage:") && isConversationPageView(s),
    [
      isConversationPageView,
      (fn) => (props) => {
        const result = fn(props);
        const id = props.conversationId;
        const conversation = shared.conversations.get(id);
        native.useLayoutEffect(() => {
          if (conversation) shared.conversations.set(id, conversation);
          return () => {
            if (shared.conversations.get(id) === conversation) shared.conversations.delete(id);
          };
        }, [id, conversation]);
        const extras =
          !props.isInlinePreview && !props.workspace && getPage() === "chat"
            ? shared.headerExtensions.map((render) => render(id, conversation)).filter(Boolean)
            : [];
        return extras.length
          ? native.createElement(native.Fragment, null, result, ...extras)
          : result;
      },
    ],
    { page: "chat" },
  );

  hook(
    "会话内容模块",
    (s) =>
      s.includes("context_truncation_continuation:") &&
      s.includes("getRenderTelemetry:") &&
      s.includes("isStreaming:(0,"),
    (exportsObject, source) => {
      const [, render] = findExport(
        exportsObject,
        "会话内容接口",
        matchFunction(
          (s) => s.includes("context_truncation_continuation:") && s.includes("getRenderTelemetry:"),
        ),
      );
      native.turns = render;
      const fnSource = render.toString();
      const imports = Object.fromEntries(
        [...source.matchAll(/([\w$]+)=[\w$]+\("([^"]+)"\)/g)].map((m) => [m[1], m[2]]),
      );
      for (const [name, field] of [
        ["currentNode", "current_node"],
        ["mapping", "mapping"],
      ]) {
        const val = single([...fnSource.matchAll(new RegExp(`${field}:([\\w$]+)`, "g"))], field)[1];
        const pattern = new RegExp(
          `(?<![\\w$.])${RegExp.escape(val)}=[\\w$]+\\(([\\w$]+)\\.([\\w$]+),[\\w$]+\\)`,
          "g",
        );
        const ref = single([...fnSource.matchAll(pattern)], name);
        bindModuleRef(name, [imports[ref[1]], ref[2]]);
      }
      const status = single(
        [
          ...fnSource.matchAll(
            /isStreaming:\(0,[\w$]+\.[\w$]+\)\([\w$]+\(([\w$]+)\.([\w$]+),[\w$]+\)\)/g,
          ),
        ],
        "响应状态接口",
      );
      bindModuleRef("status", [imports[status[1]], status[2]]);
    },
    {
      page: "chat",
      use: (items) => items.copy || items.raw || items.details || items.info || items.approval,
      provides: ["turns", "currentNode", "mapping", "status"],
    },
  );

  bind(
    "messageText",
    "消息复制模块",
    (s) =>
      s.includes('.getAttribute("data-chatgpt-copy-reference")') && s.includes("mdastExtensions:"),
    (s) => s.includes('.getAttribute("data-chatgpt-copy-reference")'),
    { page: "chat", use: (items, page) => items.early || usesFormattedCopy(items, page) },
  );

  function installModuleInjection() {
    injectionStarted = true;
    const prototype = pageWindow.Function.prototype;
    const original = prototype.call;

    const install = (require) => {
      if (typeof require.ir !== "function") throw new Error("原生模块加载接口未找到");
      runtimeRequire = require;
      syncEnabledEntries();
      const rawModules = require.m;
      const registry = new Map();
      let pendingLoads = 0;
      let routeModules;
      let router;
      let stopRouter;
      let scheduled = false;

      const defineConfigurable = (target, getters, values) => {
        for (const [k, get] of Object.entries(getters ?? {})) {
          if (!Object.hasOwn(target, k)) defineGetter(target, k, get);
        }
        for (const [k, val] of Object.entries(values ?? {})) {
          if (!Object.hasOwn(target, k)) defineValue(target, k, val);
        }
      };
      const configurableRequire = new Proxy(require, {
        get: (target, prop, receiver) =>
          prop === "d" ? defineConfigurable : Reflect.get(target, prop, receiver),
      });

      const schedule = () => {
        if (!scheduled) {
          scheduled = true;
          queueMicrotask(publish);
        }
      };

      const inspect = () => {
        const ids =
          router?.state.matches.map(({ route }) => route.id) ??
          (routeModules ? Object.keys(routeModules) : []);
        if (!ids.length) {
          return {
            delivered: false,
            pending: ["原生路由入口"],
            loading: false,
            errors: [],
            refresh: [],
          };
        }
        const page = getPage(router?.state.location.pathname);
        const items = getActiveItems(page);
        const activeEntries = entries.filter(
          (e) => (e.page === undefined || e.page === page) && (!e.use || e.use(items, page)),
        );
        const pending = ids.filter((id) => !routeModules?.[id]);
        const loading = pendingLoads > 0 && activeEntries.some((e) => e.id === undefined);
        if (pending.length || loading) {
          return { delivered: false, pending, loading, errors: [], refresh: [] };
        }
        const errors = [];
        const refresh = [];
        const unseen = [];
        for (const entry of activeEntries) {
          const feature = entry.use?.(items, page);
          const prefix = feature ? `${feature}：` : "";
          if (entry.error) errors.push(prefix + entry.error);
          else if (entry.id === undefined) errors.push(`${prefix}${entry.label}匹配到 0 个结果`);
          else if (entry.needsRefresh) refresh.push(feature || entry.label);
          else if (((entry.onExports || entry.imports) && !entry.applied) || entry.pendingImports)
            pending.push(prefix + entry.label);
          else if (entry.rules?.some((rule) => (!rule.use || rule.use(items, page)) && !rule.seen))
            unseen.push(prefix + entry.label);
        }
        return {
          delivered: true,
          pending,
          loading: false,
          errors,
          refresh: [...new Set(refresh)],
          unseen,
        };
      };

      function publish() {
        scheduled = false;
        try {
          moduleState = inspect();
        } catch (error) {
          moduleState = {
            delivered: true,
            pending: [],
            loading: false,
            errors: [String(error)],
            refresh: [],
          };
        }
        for (const error of moduleState.errors) reportFailure(`模块注入失败：${error}`);
        renderInjectionStatus();
      }

      const needsFactory = (entry) => entry.onExports || entry.rules || entry.imports;
      const failed = (entry, error) => {
        entry.error = `${entry.label}挂接失败：${error}`;
        schedule();
      };

      const createRecordRequire = (record, active, source) => {
        const imports = new Map();
        for (const entry of active) {
          if (!entry.imports) continue;
          try {
            const changes = entry.imports(source);
            entry.pendingImports = changes.length;
            for (const [ref, descriptor] of changes) {
              const [id, key] = imported(source, ref, entry.label);
              const list = imports.get(id) ?? [];
              imports.set(id, list);
              list.push({ key, descriptor, entry });
            }
          } catch (error) {
            failed(entry, error);
          }
        }
        const views = new Map();
        return new Proxy(configurableRequire, {
          apply(target, receiver, args) {
            const ns = Reflect.apply(target, receiver, args);
            const id = args[0];
            if (views.has(id)) return views.get(id);
            const rules = record.componentHooks && isElementFactoryHost(ns);
            if (!rules && !imports.has(id)) return ns;
            const view = Object.create(ns);
            if (rules) {
              for (const key of ["jsx", "jsxs", "createElement"]) {
                const raw = ns[key];
                if (typeof raw === "function")
                  defineValue(view, key, (type, ...rest) =>
                    raw(resolveRecordComponent(record, type), ...rest),
                  );
              }
            }
            for (const { key, descriptor, entry } of imports.get(id) ?? []) {
              try {
                if (!Object.hasOwn(ns, key)) throw new Error(`原生导出未找到：${key}`);
                Object.defineProperty(view, key, descriptor(ns[key]));
                if (!--entry.pendingImports && !entry.onExports) entry.applied = true;
                schedule();
              } catch (error) {
                failed(entry, error);
              }
            }
            views.set(id, view);
            return view;
          },
        });
      };

      const wrapFactory = (record) => {
        record.wrapped ??= function (module, exports) {
          const active = record.entries.filter((e) => !e.multi && isEntryEnabled(e));
          record.componentHooks = active.some((e) => e.rules);
          const source = record.factory.toString();
          const req =
            record.componentHooks || active.some((e) => e.imports)
              ? createRecordRequire(record, active, source)
              : configurableRequire;
          const result = record.factory.call(this, module, exports, req);
          if (record.componentHooks) {
            for (const [key, val] of readExports(module.exports)) {
              if (isComponentLike(val))
                defineGetter(module.exports, key, () => resolveRecordComponent(record, val));
            }
          }
          for (const entry of active) {
            if (!entry.onExports || entry.error) continue;
            try {
              entry.onExports(module.exports, source);
              entry.applied = true;
            } catch (error) {
              failed(entry, error);
            }
          }
          schedule();
          return result;
        };
        return record.wrapped;
      };

      const multiError = (entry) => `${entry.label}挂接失败：Error: ${entry.label}匹配到多个模块`;

      const discover = (id, factory) => {
        if (registry.get(id)?.factory === factory) return rawModules[id];
        const source = factory.toString();
        const matched = entries.filter((e) => e.predicate(source));
        if (!matched.length) return factory;
        const record = { factory, entries: matched, components: new WeakMap(), schedule };
        registry.set(id, record);
        let needsIntercept = false;
        for (const entry of matched) {
          if (entry.id === undefined) entry.id = id;
          else if (entry.id !== id) {
            entry.multi = true;
            if (isEntryEnabled(entry)) entry.error = multiError(entry);
          }
          if (needsFactory(entry) && isEntryEnabled(entry)) needsIntercept = true;
          if (entry.onDiscover && !entry.multi) queueMicrotask(entry.onDiscover);
        }
        schedule();
        return needsIntercept ? wrapFactory(record) : factory;
      };

      refreshModuleState = () => {
        const previous = enabledRules;
        syncEnabledEntries();
        for (const [id, record] of registry) {
          if (
            record.entries.some((e) =>
              e.rules?.some((r) => previous.has(r) !== enabledRules.has(r)),
            )
          ) {
            record.components = new WeakMap();
          }
          const cached = Object.hasOwn(require.c, id);
          let enabled = false;
          for (const entry of record.entries) {
            const active = isEntryEnabled(entry) && needsFactory(entry);
            if (active && entry.multi) entry.error = multiError(entry);
            if (!active || entry.multi) {
              entry.needsRefresh = false;
              continue;
            }
            enabled = true;
            entry.needsRefresh = cached && (entry.rules ? !record.componentHooks : !entry.applied);
          }
          if (!cached) rawModules[id] = enabled ? wrapFactory(record) : record.factory;
        }
        schedule();
      };

      for (const [id, factory] of Object.entries(rawModules))
        rawModules[id] = discover(id, factory);
      require.m = new Proxy(rawModules, {
        set(target, id, factory) {
          target[id] = discover(id, factory);
          return true;
        },
      });
      const settleLoad = () => {
        pendingLoads--;
        schedule();
      };
      const importModule = require.ir;
      require.ir = function (...args) {
        const promise = importModule.apply(this, args);
        pendingLoads++;
        schedule();
        promise.then(settleLoad, settleLoad);
        return promise;
      };
      const observe = (name, receive) => {
        let value;
        const set = (next) => {
          value = next;
          try {
            value = receive(next);
          } catch (error) {
            reportInjectionFailure(`原生入口接入失败：${name}：${error}`);
          }
          schedule();
        };
        const current = pageWindow[name];
        Object.defineProperty(pageWindow, name, {
          configurable: true,
          enumerable: true,
          get: () => value,
          set,
        });
        if (current !== undefined) set(current);
      };
      observe("__reactRouterRouteModules", (value) => {
        routeModules = new Proxy(value, {
          set(target, id, ns) {
            target[id] = ns;
            schedule();
            return true;
          },
        });
        return routeModules;
      });
      observe("__reactRouterDataRouter", (value) => {
        stopRouter?.();
        router = value;
        stopRouter = router.subscribe(schedule);
        return value;
      });
      schedule();
    };

    const hookCall = new Proxy(original, {
      apply(target, factory, args) {
        const [receiver, module, exports, require] = args;
        if (
          !runtimeRequire &&
          typeof require === "function" &&
          typeof require.C === "function" &&
          require.m?.[module?.id] === factory &&
          require.c?.[module.id] === module &&
          receiver === exports &&
          exports === module.exports
        ) {
          if (prototype.call === hookCall) prototype.call = original;
          try {
            install(require);
          } catch (error) {
            reportInjectionFailure(error);
          }
          return Reflect.apply(require.m[module.id], receiver, args.slice(1));
        }
        return Reflect.apply(target, factory, args);
      },
    });
    prototype.call = hookCall;
  }

  const moduleInjection = defineToggleFeature({
    id: "chatgpt-module-injection",
    key: "checker-next-chatgpt-module-injection-enabled",
    defaultValue: true,
    tooltip: "正在检查 ChatGPT 模块补丁。",
    renderHtml: (ui) => `
      <div id="chatgpt-module-injection-container" class="checker-next-row">
        <span>模块注入：<span id="chatgpt-injection-status" style="color:#bbbbbb;">检查中</span>${ui.help("chatgpt-module-injection-tooltip")}</span>
        ${ui.toggleSwitch("chatgpt-module-injection")}
      </div>`,
  });

  {
    const { location } = pageWindow;
    const origins = new Map();
    const customModels = new Map();
    const controls = new Set();
    let modelState = null;
    let homeOrigin;
    let scheduled = false;
    let lastState;

    const getModelSelects = () => {
      const origin = document.getElementById("chatgpt-runtime-origin");
      const model = document.getElementById("chatgpt-runtime-model");
      const thinking = document.getElementById("chatgpt-runtime-thinking");
      return origin instanceof HTMLSelectElement &&
        model instanceof HTMLSelectElement &&
        thinking instanceof HTMLSelectElement
        ? { origin, model, thinking }
        : null;
    };

    const renderModelOptions = (nextModel, nextThinking) => {
      const selects = getModelSelects();
      if (!selects) return;
      const modelVal =
        typeof nextModel === "string"
          ? nextModel
          : selects.model.value === CUSTOM_OPTION
            ? ""
            : selects.model.value;
      const thinkingVal =
        typeof nextThinking === "string"
          ? nextThinking
          : selects.thinking.value === CUSTOM_OPTION
            ? ""
            : selects.thinking.value;
      const models = selects.origin.value === modelState?.origin ? modelState.models : [];
      const placeholder =
        !modelState || modelState.loading
          ? "读取中…"
          : modelState.origin === "dot"
            ? "Dot 默认"
            : "默认";

      const modelOpts = modelVal ? [] : [createOption("", placeholder, true)];
      for (const m of models) {
        modelOpts.push(
          createOption(m.slug, m.title === m.slug ? m.slug : `${m.slug}（${m.title}）`),
        );
      }
      if (modelVal && !models.some((m) => m.slug === modelVal)) {
        modelOpts.push(createOption(modelVal));
      }
      modelOpts.push(createOption(CUSTOM_OPTION, "自定义…"));
      selects.model.replaceChildren(...modelOpts);
      selects.model.value = modelVal;

      const efforts = [
        ...new Set(
          models.find((m) => m.slug === modelVal)?.thinkingEfforts ??
            (modelState?.origin === "dot" && !modelVal
              ? models.flatMap((m) => m.thinkingEfforts)
              : []),
        ),
      ].map(String);
      const thinkingOpts = [
        modelState?.available ? createOption("", "未指定") : createOption("", placeholder, true),
        ...efforts.map((e) => createOption(e)),
      ];
      if (thinkingVal && !efforts.includes(thinkingVal)) {
        thinkingOpts.push(createOption(thinkingVal));
      }
      thinkingOpts.push(createOption(CUSTOM_OPTION, "自定义…"));
      selects.thinking.replaceChildren(...thinkingOpts);
      selects.thinking.value = thinkingVal;
    };

    const renderModelControls = () => {
      if (!isChatgptMode) return;
      renderInjectionStatus();
      const selects = getModelSelects();
      if (!selects) return;
      const pageKey = location.pathname + location.search;
      const pageChanged = selects.model.dataset.page !== pageKey;
      selects.model.dataset.page = pageKey;
      const isDot = modelState?.origin === "dot";
      const disabled = !injectionStarted || !modelState?.available;
      selects.origin.disabled = disabled || isDot;
      selects.origin.querySelector('[value="dot"]').hidden = !isDot;
      selects.model.disabled = disabled;
      selects.thinking.disabled = disabled;
      if (modelState && (pageChanged || document.activeElement !== selects.origin)) {
        selects.origin.value = modelState.origin;
      }
      const errorEl = document.getElementById("chatgpt-runtime-error");
      if (errorEl) {
        errorEl.textContent = modelState?.error ?? "";
        errorEl.hidden = !modelState?.error;
      }
      const pick = (el, val) =>
        modelState && (pageChanged || document.activeElement !== el)
          ? val
          : pageChanged
            ? ""
            : undefined;
      renderModelOptions(
        pick(selects.model, modelState?.model ?? ""),
        pick(
          selects.thinking,
          typeof modelState?.thinkingEffort === "string" ? modelState.thinkingEffort : "",
        ),
      );
    };

    const activeControl = () =>
      [...controls].findLast(
        (c) =>
          c.active &&
          c.route.pathname === location.pathname &&
          (c.route.search ?? "") === location.search,
      );

    const scheduleState = () => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        const active = activeControl();
        const isDot = active?.kind === "dot";
        const model = active?.selectedModel;
        const state = {
          ready: true,
          pathname: location.pathname,
          search: location.search,
          available: Boolean(
            active && !active.loading && (isDot || (model?.slug && active.onModelChange)),
          ),
          loading: active?.loading ?? true,
          origin: isDot ? "dot" : active?.isWorkConversation ? "work" : "chat",
          model: model?.slug?.trim() || null,
          thinkingEffort: model?.thinkingEffort ?? null,
          models: active?.models ?? [],
          error: active?.error ?? active?.sourceError ?? null,
        };
        const serialized = JSON.stringify(state);
        if (serialized === lastState) return;
        lastState = serialized;
        modelState = state;
        if (state.error) reportFailure(`ChatGPT 运行时模型出错：${state.error}`);
        renderModelControls();
      });
    };

    const requestModelState = () => {
      if (!isChatgptMode || !injectionStarted) return;
      lastState = undefined;
      scheduleState();
    };

    const useControl = (scope, value) => {
      const control = native.useRef({}).current;
      const route = scope.getOwnValue(native.routeScope);
      native.useLayoutEffect(() => {
        if (control.route !== route || control.conversationId !== value.conversationId) {
          control.error = null;
        }
        Object.assign(control, value, { scope, route });
        controls.add(control);
        scheduleState();
        return () => {
          controls.delete(control);
          scheduleState();
        };
      }, [control, scope, route, value]);
    };

    const applyOrigin = (conv) => {
      const origin = origins.get(conv?.conversation_id);
      return origin === undefined ? conv : { ...conv, conversation_origin: origin };
    };

    const modelOptions = (data) => [
      ...(data?.options ?? []),
      ...(data?.chatAlphaOptions ?? []),
      ...(data?.internalOptions ?? []),
      ...(data?.versionOptions?.flatMap((v) => v.options) ?? []),
    ];

    const extendModels = (data) => {
      if (!data || customModels.size === 0) return data;
      let modelConfigBySlug = data.modelConfigBySlug;
      let internalOptions = data.internalOptions;
      const options = modelOptions(data);
      for (const [slug, efforts] of customModels) {
        const model = modelConfigBySlug?.[slug] ?? { title: slug };
        const additions = [...efforts].filter(
          (e) => e !== null && !model.thinkingEfforts?.some((item) => item.thinking_effort === e),
        );
        if (!modelConfigBySlug?.[slug] || additions.length) {
          if (modelConfigBySlug === data.modelConfigBySlug) {
            modelConfigBySlug = { ...modelConfigBySlug };
          }
          modelConfigBySlug[slug] = additions.length
            ? {
                ...model,
                thinkingEfforts: [
                  ...(model.thinkingEfforts ?? []),
                  ...additions.map((thinking_effort) => ({ thinking_effort })),
                ],
              }
            : model;
        }
        for (const thinkingEffort of efforts) {
          if (
            options.some((o) => o.slug === slug && (o.thinkingEffort ?? null) === thinkingEffort)
          ) {
            continue;
          }
          const option = options.find((item) => item.slug === slug);
          const title = model.title ?? option?.modelTitle ?? slug;
          if (internalOptions === data.internalOptions) {
            internalOptions = [...(internalOptions ?? [])];
          }
          internalOptions.push({
            ...option,
            slug,
            thinkingEffort,
            title: thinkingEffort ?? title,
            modelTitle: title,
            selectedLabel: thinkingEffort === null ? title : `${title} ${thinkingEffort}`,
          });
        }
      }
      return modelConfigBySlug === data.modelConfigBySlug &&
        internalOptions === data.internalOptions
        ? data
        : { ...data, modelConfigBySlug, internalOptions };
    };

    const applyModelDetail = async (detail) => {
      if (!injectionStarted) return;
      const active = activeControl();
      const conversationId = active?.conversationId;
      try {
        if (active) active.error = null;
        scheduleState();
        if (!active) throw new Error("当前页面的模型控件尚未载入");
        if (active.kind === "dot") {
          const settings = {};
          if (typeof detail.model === "string" && detail.model) settings.model = detail.model;
          if (Object.hasOwn(detail, "thinkingEffort")) settings.effort = detail.thinkingEffort;
          if (!Object.keys(settings).length) return;
          const applied = await native
            .threadClient(active.scope, active.hostId)
            .updateThreadSettingsForNextTurn(active.conversationId, settings);
          if (!applied) throw new Error("线程模型设置未应用");
          return;
        }
        if (detail.origin === "chat" || detail.origin === "work") {
          if (getPage() === "chat") {
            const conv = shared.conversations.get(conversationId);
            if (!conv || !shared.appScope) throw new Error("当前会话状态尚未载入");
            const origin = detail.origin === "work" ? "tpp" : null;
            origins.set(conv.id, origin);
            const serverId = shared.appScope.get(native.serverId, conv.id);
            if (serverId) origins.set(serverId, origin);
            native.setOrigin(shared.appScope, conv.id, origin);
            shared.appScope.queryClient.setQueryData(
              ["chatgpt-conversation", serverId ?? conv.id],
              applyOrigin,
            );
          } else {
            if (shared.homeScope?.pathname !== location.pathname) {
              throw new Error("新会话状态尚未载入");
            }
            homeOrigin = detail.origin;
            native.setHome(shared.homeScope.scope, detail.origin);
          }
        }
        let model;
        if (typeof detail.model === "string" && detail.model) {
          const versions = active.catalog?.versionOptions ?? [];
          const version =
            versions.find((v) => v.id === "latest" && v.slugs?.includes(detail.model)) ??
            versions.find((v) => v.slugs?.includes(detail.model));
          const defaultEffort =
            active.catalog?.defaultThinkingEffortByModelSlug?.[detail.model] ?? null;
          const options = modelOptions(active.catalog);
          const opt =
            options.find(
              (o) => o.slug === detail.model && (o.thinkingEffort ?? null) === defaultEffort,
            ) ?? options.find((o) => o.slug === detail.model);
          model = {
            slug: detail.model,
            thinkingEffort: defaultEffort ?? opt?.thinkingEffort ?? null,
            versionId: version?.id ?? null,
          };
        }
        if (Object.hasOwn(detail, "thinkingEffort")) {
          model = { ...(model ?? active.selectedModel), thinkingEffort: detail.thinkingEffort };
        }
        if (model) {
          let efforts = customModels.get(model.slug);
          if (!efforts) {
            efforts = new Set();
            customModels.set(model.slug, efforts);
          }
          const effort = model.thinkingEffort ?? null;
          if (!efforts.has(effort)) {
            efforts.add(effort);
            active.scope.queryClient.setQueriesData(
              {
                predicate: ({ queryKey }) =>
                  ["chatgpt-models", "chatgpt-tpp-models"].includes(queryKey[0]),
              },
              (data) => {
                const extended = extendModels(data);
                return extended === data ? undefined : extended;
              },
            );
          }
          if (
            !detail.model &&
            Object.hasOwn(detail, "thinkingEffort") &&
            active.onThinkingEffortChange
          ) {
            await active.onThinkingEffortChange(detail.thinkingEffort);
          } else await active.onModelChange(model);
        }
        scheduleState();
      } catch (error) {
        if (active && activeControl() === active && active.conversationId === conversationId) {
          active.error = String(error);
          scheduleState();
        } else reportOperationFailure("切换模型", error);
      }
    };

    const modelPicker = (s) =>
      [...s.matchAll(/\{([^{}]*\bonThinkingEffortChange:[^{}]*)\}=[\w$]+/g)].some(([, props]) =>
        ["models:", "selectedModel:", "onModelChange:", "isTppConversation:"].every((p) =>
          props.includes(p),
        ),
      );
    wrap("模型控件模块", modelPicker, modelPicker, (fn) =>
      observeComponent(fn, (props) => {
        const scope = native.useScope(native.composerScope);
        const models = native.useMemo(() => {
          const catalog = new Map();
          for (const [slug, m] of Object.entries(props.models?.modelConfigBySlug ?? {})) {
            catalog.set(slug, {
              slug,
              title: m.title ?? slug,
              thinkingEfforts: (m.thinkingEfforts ?? []).map((e) => e.thinking_effort),
            });
          }
          for (const opt of modelOptions(props.models)) {
            let m = catalog.get(opt.slug);
            if (!m) {
              m = {
                slug: opt.slug,
                title: opt.modelTitle ?? opt.title ?? opt.slug,
                thinkingEfforts: [],
              };
              catalog.set(opt.slug, m);
            }
            if (opt.thinkingEffort != null && !m.thinkingEfforts.includes(opt.thinkingEffort)) {
              m.thinkingEfforts.push(opt.thinkingEffort);
            }
          }
          return [...catalog.values()];
        }, [props.models]);
        useControl(scope, {
          kind: "chat",
          active: true,
          conversationId: props.conversationId,
          selectedModel: props.selectedModel,
          isWorkConversation: props.isTppConversation,
          catalog: props.models,
          models,
          loading: Boolean(props.isLoading),
          sourceError: props.isError ? "模型目录读取失败" : null,
          onModelChange: props.onModelChange,
          onThinkingEffortChange: props.onThinkingEffortChange,
        });
        return null;
      }),
    );

    const threadSettingsRe = /([\w$]+)=\(0,[\w$]+\.[\w$]+\)\("modelSettings"\)/;
    hook(
      "任务模型状态模块",
      (s) => threadSettingsRe.test(s),
      (exportsObject, source) => {
        const settings = source.match(threadSettingsRe)[1];
        const hostPattern = new RegExp(
          `${RegExp.escape(settings)},\\{hostId:[^{}]*?\\(([\\w$.]+),[\\w$]+\\),threadId:`,
          "g",
        );
        const host = single([...source.matchAll(hostPattern)], "任务宿主状态")[1];
        const getters = parseExportGetters(source);
        native.threadHost = findExportBySymbol(exportsObject, getters, host, "threadHost 原生导出");
        native.threadSettings = findExportBySymbol(
          exportsObject,
          getters,
          settings,
          "threadSettings 原生导出",
        );
      },
      { page: "dot", provides: ["threadHost", "threadSettings"] },
    );

    bind(
      "threadClient",
      "任务客户端模块",
      (s) => s.includes(".forHost(") && s.includes(".rpc.dup()") && s.includes(".onRpcBroken("),
      (s) => s.includes(".forHost(") && s.includes(".rpc.dup()"),
      { page: "dot" },
    );

    bind(
      "useThreadModels",
      "任务模型目录模块",
      (s) => s.includes('"model/list"') && s.includes("additionalAvailableModels"),
      (s) =>
        s.includes("additionalAvailableModels") && s.includes(".hostId") && s.includes(".enabled"),
      { page: "dot" },
    );

    wrap(
      "Dot 会话模块",
      (s) => s.includes("AeonMessagingRoomView:"),
      "AeonMessagingRoomView",
      (fn) =>
        observeComponent(fn, (props) => {
          const scope = native.useScope(native.routeScope);
          const conversationId = props.conversationId ?? null;
          const active = props.active && conversationId !== null;
          const hostId = native.useValue(native.threadHost, conversationId);
          const key = native.useMemo(
            () => (active ? { hostId, threadId: conversationId } : null),
            [active, hostId, conversationId],
          );
          const settings = native.useValue(native.threadSettings, key);
          const model = settings?.model?.trim() || null;
          const additionalAvailableModels = native.useMemo(
            () => new Set(model ? [model] : []),
            [model],
          );
          const catalog = native.useThreadModels({
            hostId,
            enabled: active,
            additionalAvailableModels,
          });
          const models = native.useMemo(
            () =>
              (catalog.data?.models ?? []).map((item) => ({
                slug: item.model,
                title: item.displayName,
                thinkingEfforts: item.supportedReasoningEfforts.map((e) => e.reasoningEffort),
              })),
            [catalog.data],
          );
          useControl(scope, {
            kind: "dot",
            active,
            conversationId,
            hostId,
            selectedModel: { slug: model, thinkingEffort: settings?.reasoningEffort },
            models,
            loading: catalog.isPending,
            sourceError: catalog.error ? String(catalog.error) : null,
          });
          return null;
        }),
      { page: "dot" },
    );

    const convOriginRe =
      /function(?: [\w$]+)?\([\w$]+,[\w$]+,([\w$]+)\)\{[^{}]*\{[^{}]*conversationOrigin:\1\?\?null\}/;
    bind("setOrigin", "会话状态模块", (s) => convOriginRe.test(s), (s) => convOriginRe.test(s));

    const convStoreRe = /\.set\([\w$.]+,[\w$.]+,[\w$]+\.conversationOrigin\)/;
    wrap(
      "会话存储模块",
      (s) => convStoreRe.test(s),
      (s) => convStoreRe.test(s),
      (fn, source) => {
        const [, serverRef] = single(
          [...source.matchAll(/previousConversationId:[\w$]+\.get\(([\w$]+\.[\w$]+),[\w$]+\)/g)],
          "会话 ID 状态",
        );
        bindModuleRef("serverId", imported(source, serverRef, "会话 ID 状态导入"));
        return (scope, conv, ...args) => {
          const origin = origins.get(conv.conversationId);
          return fn(
            scope,
            origin === undefined ? conv : { ...conv, conversationOrigin: origin },
            ...args,
          );
        };
      },
      { provides: ["serverId"] },
    );

    wrap(
      "会话查询模块",
      (s) =>
        s.includes('queryKey:["chatgpt-conversation",') &&
        s.includes('queryKey:["chatgpt-shared-conversation",'),
      (s) => s.includes('queryKey:["chatgpt-conversation",'),
      (fn) =>
        function (...args) {
          const query = fn.apply(this, args);
          return {
            ...query,
            queryFn: async (...qArgs) => applyOrigin(await query.queryFn(...qArgs)),
          };
        },
    );

    bind(
      "setHome",
      "首页模式模块",
      (s) =>
        s.includes('"codex_composer_mode"') &&
        s.includes('"oai-chat-surface-mode"') &&
        s.includes("persistedMode:"),
      (s) => s.includes('"chat"===') && s.includes(".set("),
    );

    hook(
      "工作区权限模块",
      (s) =>
        s.includes('"chatgpt.workspace.feature.chat.disable"') &&
        s.includes('Unrestricted:"unrestricted"'),
      (exportsObject, source) => {
        const [, symbol] = single(
          [
            ...source.matchAll(
              /([\w$]+)=\(0,[\w$.]+\)\([\w$.]+,[\w$]+=>\{let\{get:[\w$]+\}=[\w$]+;return [\w$]+\([\w$]+\)!==[\w$]+\.Unrestricted\}\)/g,
            ),
          ],
          "工作区限制选择器",
        );
        const selector = findExportBySymbol(
          exportsObject,
          parseExportGetters(source),
          symbol,
          "工作区限制导出",
        );
        if (typeof selector?.resolve !== "function") {
          throw new Error("工作区限制解析接口未识别");
        }
        const patched = new WeakSet();
        const rawResolve = selector.resolve;
        selector.resolve = function (...args) {
          const signal = rawResolve.apply(this, args);
          if (signal && !patched.has(signal)) {
            patched.add(signal);
            const rawGet = signal.get.bind(signal);
            const rawLatest = signal.latest.bind(signal);
            signal.get = () => (homeOrigin === "chat" ? false : rawGet());
            signal.latest = (sentinel) => (homeOrigin === "chat" ? false : rawLatest(sentinel));
          }
          return signal;
        };
      },
    );

    wrap(
      "模型解析模块",
      (s) => s.includes("workspace_model_policy") && s.includes("modelConfigBySlug"),
      (s) =>
        s.includes("modelConfigBySlug:") &&
        s.includes("internalOptions:") &&
        s.includes("workspaceModelPolicy:"),
      (fn) =>
        function (...args) {
          return extendModels(fn.apply(this, args));
        },
    );

    wrap(
      "模型额度模块",
      (s) => s.includes("using_default_model_slug") && s.includes("showAccountUsageBanner:"),
      (s) => s.includes("using_default_model_slug") && s.includes("versionId:"),
      (fn) =>
        function (catalog, model, ...rest) {
          return customModels.has(model?.slug) ? model : fn.call(this, catalog, model, ...rest);
        },
    );

    if (isChatgptMode) pageWindow.navigation?.addEventListener("currententrychange", scheduleState);

    defineFeature({
      itemKey: "model",
      active: () => "运行时模型切换",
      onPanelOpen: requestModelState,
      mount() {
        const selects = isChatgptMode ? getModelSelects() : null;
        if (!selects) return;
        const bindCustom = (select, promptLabel, onPick) => {
          let prev = select.value;
          select.addEventListener("focus", () => {
            prev = select.value;
          });
          select.addEventListener("blur", renderModelControls);
          select.addEventListener("change", () => {
            if (select.value === CUSTOM_OPTION) {
              const custom = pageWindow.prompt(promptLabel, prev)?.trim();
              if (!custom) {
                select.value = prev;
                return;
              }
              if (![...select.options].some((o) => o.value === custom)) {
                select.insertBefore(createOption(custom), select.lastElementChild);
              }
              select.value = custom;
            }
            prev = select.value;
            onPick(select.value);
          });
        };
        selects.origin.addEventListener("change", () => {
          selects.model.value = "";
          selects.thinking.value = "";
          renderModelOptions();
          void applyModelDetail({ origin: selects.origin.value });
        });
        bindCustom(selects.model, "输入模型 slug", (model) => {
          renderModelOptions();
          if (model) void applyModelDetail({ model });
        });
        bindCustom(selects.thinking, "输入思考强度", (effort) => {
          void applyModelDetail({ thinkingEffort: effort || null });
        });
        renderModelControls();
        requestModelState();
      },
    });
  }

  {
    const copyButton = defineToggleFeature({
      id: "chatgpt-copy-button",
      label: "复制按钮",
      key: "checker-next-chatgpt-copy-button-enabled",
      defaultValue: true,
      tooltip: "在右上角显示复制全文按钮。",
      itemKey: "copy",
      activeLabel: "复制全文",
      pages: ["chat", "dot"],
    });
    const copyRaw = defineToggleFeature({
      id: "chatgpt-copy-raw",
      label: "- 复制原始格式",
      key: "checker-next-chatgpt-copy-raw",
      defaultValue: false,
      tooltip: "复制呈现 <Link>、<Cite> 等标签的原始格式。",
      itemKey: "raw",
      activeLabel: "复制原始格式",
      pages: ["chat"],
    });
    const copyDetails = defineToggleFeature({
      id: "chatgpt-copy-details",
      label: "- 复制思考内容",
      key: "checker-next-chatgpt-copy-details",
      defaultValue: false,
      tooltip: "复制时包含思考与工具调用内容。",
      itemKey: "details",
      activeLabel: "复制思考内容",
      pages: ["chat"],
    });

    const usesCopy = (items) => items.copy;
    const usesCopyOptions = (items) => items.raw || items.details;
    const usesRawCopy = (items) => items.raw;
    const dotControllers = new Map();
    const useCopyEnabled = useSignal(copyButton.signal);
    const dotMessageCtx = createLazyContext();
    const userCopyCtx = createLazyContext();
    let pendingUserCopy = null;

    const COPY_ICON_NODES = {
      copied: [["path", { d: "M20 6 9 17l-5-5" }]],
      copyError: [
        ["circle", { cx: 12, cy: 12, r: 9 }],
        ["path", { d: "M12 8v5M12 16h.01" }],
      ],
      copy: [
        ["rect", { x: 9, y: 9, width: 11, height: 11, rx: 2 }],
        ["path", { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" }],
      ],
    };

    const formatDotConversation = (controller) => {
      const { messages } = controller.services.conversations.get(controller.roomId);
      const { room } = controller.state.getSnapshot();
      const sections = messages
        .filter((m) => !m.deletedAt && m.text)
        .map((m) => {
          const sender = m.self
            ? "用户"
            : (room?.members.find((member) => member.id === m.senderId)?.name ??
              m.senderName ??
              "助手");
          return `「${sender}」\n${m.text}`;
        });
      if (!sections.length) throw new Error("会话中没有可复制的正文");
      return sections.join("\n\n========\n\n");
    };

    const formatLink = (ref) => {
      const url = native.referenceUrl(ref);
      const title = native.referenceText(ref);
      return url ? native.markdownLink(title ?? url, url) : (title ?? "");
    };

    const formatMessageMarkdown = (item, sources = []) => {
      const references = item.contentReferences;
      const parts = [];
      const nodes = [{ node: native.parseMarkdown(item.content), prefix: "" }];
      for (const { node, prefix, end: parentEnd } of nodes) {
        const start = node.position?.start.offset;
        const end = node.position?.end.offset;
        if (start == null || end == null) continue;
        if (
          ["leafDirective", "textDirective"].includes(node.type) &&
          node.name === "chatgpt-content-reference"
        ) {
          const match = native.resolveReference(node.attributes, references);
          if (match) parts.push({ start, end, prefix, reference: match.reference });
        } else if (node.type === "text") {
          for (const match of item.content
            .slice(start, parentEnd)
            .matchAll(/\uE200[^\uE200\uE201]*\uE201/g)) {
            const offset = start + match.index;
            if (offset >= end) break;
            const marker = match[0];
            const reference = native.resolveReference({ marker_text: marker }, references)
              ?.reference ?? {
              type: marker.slice(1, -1).split("\uE202")[0],
              matched_text: marker,
            };
            parts.push({ start: offset, end: offset + marker.length, prefix, reference });
          }
        } else if (node.children) {
          let continuation = prefix;
          if (node.type === "blockquote") continuation += "> ";
          else if (node.type === "listItem") {
            const first = node.children[0]?.position?.start.offset;
            if (first != null) {
              continuation = item.content
                .slice(item.content.lastIndexOf("\n", first - 1) + 1, first)
                .replace(/>(?![ \t])/g, "> ")
                .replace(/[^> \t]/g, " ");
            }
          }
          nodes.push(
            ...node.children.map((child) => ({ node: child, prefix: continuation, end })),
          );
        }
      }
      let content = "";
      let offset = 0;
      for (const part of parts.sort((a, b) => a.start - b.start)) {
        const { reference } = part;
        let text;
        if (reference.model_dil_v2) {
          const markdown = native.fallbackMarkdown(reference);
          if (markdown == null) throw new Error("富文本消息的 Markdown 尚未载入");
          text = formatMessageMarkdown(
            { content: markdown, contentReferences: reference.source_content_references ?? [] },
            Object.values(
              reference.model_dil_v2.appData?.opGenui?.componentResults ?? {},
            ).flatMap((c) => (c.componentName === "Cite" ? (c.state?.items ?? []) : [])),
          );
        } else if (reference.category === "code_block") {
          text = native
            .markdown({
              type: "code",
              lang: reference.data.language,
              value: native.codeContent(reference.data),
            })
            .trimEnd();
        } else if (reference.category !== "visualization") {
          const links = native.referenceSources(reference);
          const [type, ...values] = reference.matched_text?.startsWith("\uE200")
            ? reference.matched_text.slice(1, -1).split("\uE202")
            : [];
          if (links.length) text = links.map(formatLink).filter(Boolean).join(" ");
          else if (type === "url" && values.length === 2) {
            text = formatLink({ title: values[0], url: values[1] });
          } else if (type === "cite") {
            text = values
              .map((id) => sources.find((s) => s.ref_id === id))
              .filter(Boolean)
              .map(formatLink)
              .filter(Boolean)
              .join(" ");
          } else {
            text =
              reference.link_markdown ??
              reference.data?.content ??
              native.referenceText(reference) ??
              native.markerText(reference);
          }
        }
        content += item.content.slice(offset, part.start);
        content +=
          typeof text === "string"
            ? text.replaceAll("\n", `\n${part.prefix}`)
            : item.content.slice(part.start, part.end);
        offset = part.end;
      }
      content += item.content.slice(offset);
      return native.messageText({ ...item, content, contentReferences: references });
    };

    const getMessageText = (item, conversationId) => {
      if (item.source) {
        const message = item.source;
        const { content, metadata = {} } = message;
        if (content.content_type === "thoughts") {
          return content.thoughts
            .map((t) => t.content || t.summary)
            .filter(Boolean)
            .join("\n\n");
        }
        if (content.content_type === "reasoning_recap") return content.content;
        const tool =
          message.author.role === "tool"
            ? message.author.name
            : message.recipient !== "all"
              ? message.recipient
              : null;
        if (tool) {
          let text = native.messageContent(message);
          if (text) {
            try {
              const val = JSON.parse(text);
              text = typeof val?.text === "string" ? val.text : JSON.stringify(val, null, 2);
            } catch {}
          } else {
            const groups =
              metadata.inline_cot_expandable_content?.search_result_groups ??
              metadata.search_result_groups ??
              [];
            text = [
              native.searchQueries(metadata).join("\n"),
              ...groups
                .flatMap((g) => g.entries ?? [])
                .map((e) => [e.title, e.url, e.snippet].filter(Boolean).join("\n")),
            ]
              .filter(Boolean)
              .join("\n\n");
          }
          return text ? `${tool}\n${text}` : "";
        }
        if (copyRaw.get()) return native.messageContent(message);
        const rendered = native.renderMessage(message);
        return rendered
          ? formatMessageMarkdown({
              content: rendered.markdown,
              contentReferences: rendered.contentReferences,
            })
          : "";
      }
      if (copyRaw.get() && ["user-message", "assistant-message"].includes(item.type)) {
        const mapping = shared.appScope?.get(native.mapping, conversationId);
        return (item.sourceMessageIds ?? [item.messageId])
          .map((id) => {
            const message = mapping?.[id]?.message;
            if (!message) throw new Error("原始消息尚未载入");
            return native.messageContent(message);
          })
          .filter(Boolean)
          .join("\n\n");
      }
      if (item.type === "user-message") return item.message;
      if (item.type === "assistant-message") {
        if (!native.messageText) throw new Error("原生复制接口尚未载入");
        return formatMessageMarkdown(item);
      }
      return "";
    };

    const formatChatgptConversation = (turns, conversationId) => {
      const sections = [];
      let role;
      let text = "";
      const flush = () => {
        if (text) sections.push(`「${role}」\n${text}`);
        text = "";
      };
      for (const { turn } of turns ?? []) {
        for (const item of turn.items) {
          const messageText = getMessageText(item, conversationId);
          if (!messageText) continue;
          const nextRole = item.type === "user-message" ? "用户" : "助手";
          if (role !== nextRole) flush();
          role = nextRole;
          text = text ? `${text}\n\n${messageText}` : messageText;
        }
        flush();
      }
      if (!sections.length) throw new Error("会话中没有可复制的正文");
      return sections.join("\n\n========\n\n");
    };

    const getTurns = (conversationId, includeDetails = false) => {
      const conv = shared.conversations.get(conversationId);
      const scope = shared.appScope;
      if (!conv) throw new Error("当前会话尚未载入");
      if (!scope && (includeDetails || !conv.turns)) throw new Error("当前会话状态尚未载入");
      if (!includeDetails) return conv.turns ?? native.turns(scope.get, conv.id);
      const messages = native.messages({
        current_node: scope.get(native.currentNode, conv.id),
        mapping: scope.get(native.mapping, conv.id),
      });
      const turns = [];
      for (const message of messages) {
        const role = message.author.role;
        if (!["user", "assistant", "tool"].includes(role)) continue;
        if (role === "user" || !turns.length) turns.push({ turn: { items: [] } });
        turns.at(-1).turn.items.push({
          type: role === "user" ? "user-message" : "assistant-message",
          source: message,
        });
      }
      return turns;
    };

    const copyMessage = ({ item, assistantItem, conversationId, favoriteSourceMessageIds }) => {
      if (
        (!item && !assistantItem) ||
        (!copyRaw.get() && !(assistantItem && copyDetails.get()))
      ) {
        return;
      }
      try {
        if (!assistantItem || !copyDetails.get()) {
          return getMessageText(item ?? assistantItem, conversationId);
        }
        const mapping = shared.appScope.get(native.mapping, conversationId);
        const id =
          favoriteSourceMessageIds?.findLast((itemId) => mapping?.[itemId]) ??
          assistantItem.latestMessageId ??
          assistantItem.messageId;
        if (!mapping?.[id]) throw new Error("本轮消息尚未载入");
        const items = [];
        for (let node = mapping[id]; node; node = mapping[node.parent]) {
          const source = node.message;
          if (source?.author.role === "user") break;
          if (["assistant", "tool"].includes(source?.author.role)) {
            items.push(getMessageText({ source }, conversationId));
          }
        }
        return items.reverse().filter(Boolean).join("\n\n") || undefined;
      } catch (error) {
        reportOperationFailure("复制消息", error);
      }
    };

    function CopyButton({ getText, message = false, disabled = false }) {
      const [state, setState] = native.useState("idle");
      const copying = native.useRef(false);
      const timer = native.useRef();
      native.useLayoutEffect(() => () => clearTimeout(timer.current), []);
      const icon = state === "success" ? "copied" : state === "error" ? "copyError" : "copy";
      const label =
        state === "loading"
          ? "正在复制"
          : state === "success"
            ? "已复制"
            : state === "error"
              ? "复制失败"
              : message
                ? "复制消息"
                : "复制全文";
      const size = message ? 16 : 20;
      return native.createElement(
        message ? "button" : native.button,
        {
          ...(message
            ? { type: "button", className: "button ghost icon-button message-action-button" }
            : { color: "toolbar", size: "toolbar", uniform: true }),
          disabled,
          "aria-label": label,
          title: label,
          onClick: async (event) => {
            event.stopPropagation();
            if (copying.current) return;
            copying.current = true;
            clearTimeout(timer.current);
            setState("loading");
            try {
              await pageWindow.navigator.clipboard.writeText(getText());
              setState("success");
            } catch (error) {
              reportOperationFailure(message ? "复制消息" : "复制全文", error);
              setState("error");
            } finally {
              copying.current = false;
            }
            timer.current = setTimeout(() => setState("idle"), 1000);
          },
        },
        native.createElement(
          "svg",
          {
            width: size,
            height: size,
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 1.8,
            strokeLinecap: "round",
            strokeLinejoin: "round",
            "aria-hidden": true,
          },
          ...COPY_ICON_NODES[icon].map(([tag, attrs]) => native.createElement(tag, attrs)),
        ),
      );
    }

    function CopyHeader({ dot = false, allowsThreadContentOverlap, ...props }) {
      if (
        !useCopyEnabled() ||
        !native.shell?.HeaderAction ||
        !native.shell?.HeaderToolbar?.Actions
      ) {
        return null;
      }
      return native.createElement(
        native.ErrorBoundary,
        null,
        native.createElement(
          native.shell.HeaderAction,
          {
            actionId: "checker-next-copy-conversation",
            align: "end",
            order: 1,
            unifiedSlotPosition: dot ? "thread" : undefined,
            allowsThreadContentOverlap,
          },
          native.createElement(
            native.shell.HeaderToolbar.Actions,
            null,
            native.createElement(CopyButton, props),
          ),
        ),
      );
    }

    function DotCopy({ controller, header = false }) {
      const timeline = native.useMemo(
        () => controller.services.conversations.timeline(controller.roomId),
        [controller],
      );
      const state = native.useSyncExternalStore(
        timeline.subscribe,
        timeline.getSnapshot,
        timeline.getSnapshot,
      );
      return useCopyEnabled()
        ? native.createElement(header ? CopyHeader : CopyButton, {
            dot: header,
            disabled: state.messages.length === 0,
            getText: () => formatDotConversation(controller),
          })
        : null;
    }

    shared.headerExtensions.push((id, conv) =>
      native.createElement(CopyHeader, {
        key: "checker-next-copy-header",
        allowsThreadContentOverlap: !conv?.isWorkConversation,
        disabled: !conv?.copyReady,
        getText: () => formatChatgptConversation(getTurns(id, copyDetails.get()), id),
      }),
    );

    shared.getAssistantCopy = (context, getFallback) =>
      context && (copyRaw.get() || copyDetails.get())
        ? () => copyMessage(context) ?? getFallback()
        : null;

    bind(
      "resolveReference",
      "引用解析模块",
      (s) => s.includes("firstPhoto:1/0") && s.includes("markers:new Map"),
      (s) => s.includes("reference:") && s.includes("index:"),
      { page: "chat", use: usesFormattedCopy },
    );

    hook(
      "Markdown 解析配置模块",
      (s) => s.includes('":codex-resource"') && s.includes("mdastExtensions:"),
      (_, source) => {
        const [, ...refs] = single(
          [
            ...source.matchAll(
              /\(0,([\w$]+\.[\w$]+)\)\([\w$]+,\{extensions:\[\(0,([\w$]+\.[\w$]+)\)\(\{singleTilde:!1\}\),\(0,([\w$]+\.[\w$]+)\)\(\)\],mdastExtensions:\[\(0,([\w$]+\.[\w$]+)\)\(\),\(0,([\w$]+\.[\w$]+)\)\(\)\]\}\)/g,
            ),
          ],
          "Markdown 解析依赖",
        );
        const [fromMd, gfm, dir, gfmMd, dirMd] = refs.map((ref) => {
          const [modId, key] = imported(source, ref, "Markdown 解析导入");
          return () => runtimeRequire(modId)[key];
        });
        native.parseMarkdown = (content) =>
          fromMd()(content, {
            extensions: [gfm()({ singleTilde: false }), dir()()],
            mdastExtensions: [gfmMd()(), dirMd()()],
          });
      },
      { page: "chat", use: usesFormattedCopy, provides: ["parseMarkdown"] },
    );

    bind(
      "button",
      "按钮组件模块",
      (s) => s.includes("uniformAtMobile:") && s.includes("sizingLabels:"),
      (s) => !s.includes(".to"),
      { use: usesCopy },
    );

    bind(
      "shell",
      "页面布局模块",
      (s) => s.includes("HeaderAction:") && s.includes("HeaderToolbar:"),
      (v) => Boolean(v?.HeaderAction && v?.HeaderToolbar),
      { raw: true, use: usesCopy },
    );

    const dotControllerRe = /\{[^{}]*\bsubscribeToUpdates:[^{}]*\}=[\w$]+/;
    wrap(
      "Dots 消息状态模块",
      (s) => dotControllerRe.test(s),
      (s) => dotControllerRe.test(s),
      (fn) =>
        afterCall(fn, (_, controller) => {
          dotControllers.set(controller.roomId, controller);
          controller.dispose = afterCall(controller.dispose, () => {
            if (dotControllers.get(controller.roomId) === controller) {
              dotControllers.delete(controller.roomId);
            }
          });
          queueMicrotask(() => copyButton.signal.notify());
        }),
      { page: "dot", use: usesCopy },
    );

    wrapComponent(
      "Dots 消息组件模块",
      (s) =>
        s.includes("message-inline-actions--orbit") && s.includes("className:`message-row ${"),
      [
        [
          (s) => s.includes("className:`message-row ${"),
          (fn) => (props) => dotMessageCtx.provide(props.message, native.createElement(fn, props)),
        ],
        [
          (s) => s.includes("`message-inline-actions${"),
          (fn) => (props) => {
            const message = dotMessageCtx.use();
            const enabled = useCopyEnabled();
            const actions = fn(props);
            if (!message || !enabled) return actions;
            const copy = native.createElement(
              native.ErrorBoundary,
              { key: "checker-next-copy" },
              native.createElement(CopyButton, {
                message: true,
                getText: () => {
                  if (!message.text) throw new Error("消息中没有可复制的正文");
                  return message.text;
                },
              }),
            );
            return native.cloneElement(
              actions,
              {},
              ...(message.self
                ? [copy, ...actions.props.children]
                : [...actions.props.children, copy]),
            );
          },
        ],
      ],
      { page: "dot", use: usesCopy },
    );

    wrapComponent(
      "Dot 顶栏模块",
      (s) => s.includes('actionId:"orbit-messaging-actions"') && s.includes("shareableDot:"),
      [
        (s) => s.includes('actionId:"orbit-messaging-actions"'),
        (fn) => (props) => {
          const getCtrl = () => dotControllers.get(props.roomId);
          const controller = native.useSyncExternalStore(
            copyButton.signal.subscribe,
            getCtrl,
            getCtrl,
          );
          const result = fn(props);
          if (!controller) return result;
          const copy = native.createElement(
            native.ErrorBoundary,
            { key: "checker-next-copy" },
            native.createElement(DotCopy, { controller }),
          );
          let inserted = false;
          const children = result.props.children.map((child) => {
            if (child?.props?.actionId !== "orbit-messaging-actions") return child;
            const group = child.props.children;
            const actions = group.props.children.flatMap((action) => {
              if (!action?.props || !("shareableDot" in action.props)) return [action];
              inserted = true;
              return [action, copy];
            });
            return native.cloneElement(child, {}, native.cloneElement(group, {}, ...actions));
          });
          return native.createElement(
            native.Fragment,
            null,
            native.cloneElement(result, {}, ...children),
            !inserted &&
              native.createElement(
                native.ErrorBoundary,
                null,
                native.createElement(DotCopy, { controller, header: true }),
              ),
          );
        },
      ],
      { page: "dot", use: usesCopy },
    );

    hook(
      "消息数据模块",
      (s) =>
        s.includes("is_visually_hidden_from_conversation") && s.includes(".search_model_queries"),
      (exportsObject, source) => {
        const walk = single(
          [
            ...source.matchAll(
              /function ([\w$]+)\([^)]*\)\{[^{}]*\.current_node[^{}]*\.mapping\[/g,
            ),
          ],
          "会话消息遍历",
        )[1];
        const fullBranch = new RegExp(`return ${RegExp.escape(walk)}\\([\\w$]+\\)`);
        for (const [name, pred] of [
          ["messages", (s) => fullBranch.test(s)],
          ["messageContent", (s) => s.includes(".parts.map(") && s.includes(".text")],
          ["searchQueries", (s) => s.includes(".search_model_queries")],
        ]) {
          native[name] = findExport(exportsObject, name, matchFunction(pred))[1];
        }
      },
      { use: usesCopyOptions, provides: ["messages", "messageContent", "searchQueries"] },
    );

    bind(
      "renderMessage",
      "消息文本模块",
      (s) =>
        s.includes("hasUserAttachmentPreview:") &&
        s.includes("sourceMarkdown:") &&
        s.includes("codex_file_citation_authoritative"),
      (s) => s.includes("hasUserAttachmentPreview:") && s.includes("sourceMarkdown:"),
      { use: (items) => !items.raw && items.details },
    );

    bind(
      "fallbackMarkdown",
      "富文本正文模块",
      (s) => s.includes("fallbackMarkdownVersion:"),
      (s) => s.includes(".fallbackMarkdown"),
      { use: usesFormattedCopy },
    );

    hook(
      "内容引用模块",
      (s) =>
        s.includes('"chatgpt-content-reference"') && s.includes("content_references_by_file:"),
      (exportsObject) => {
        for (const [name, pred] of [
          ["referenceSources", (s) => s.includes(".fallback_items") && s.includes(".sources")],
          [
            "referenceText",
            (s) =>
              s.includes(".alt") &&
              s.includes(".prompt_text") &&
              s.indexOf(".alt") < s.indexOf(".title"),
          ],
          ["referenceUrl", (s) => s.includes(".cloud_doc_url") && s.includes(".source_url")],
          ["markerText", (s) => s.includes(".payload.length")],
        ]) {
          native[name] = findExport(exportsObject, name, matchFunction(pred))[1];
        }
      },
      {
        use: usesFormattedCopy,
        provides: ["referenceSources", "referenceText", "referenceUrl", "markerText"],
      },
    );

    bind(
      "codeContent",
      "代码块正文模块",
      (s) => s.includes("has_redundant_fences:") && s.includes(".children"),
      (s) => s.includes("has_redundant_fences:"),
      { page: "chat", use: usesFormattedCopy },
    );

    const serializeLink = /\(0,([\w$]+\.[\w$]+)\)\(\{type:"link"/;
    const isMarkdownLink = (s) => s.includes("resourceLink:!0") && serializeLink.test(s);
    hook(
      "Markdown 序列化模块",
      isMarkdownLink,
      (exportsObject, source) => {
        const [, link] = findExport(exportsObject, "Markdown 链接", matchFunction(isMarkdownLink));
        native.markdownLink = link;
        const [, serialize] = single(
          [...link.toString().matchAll(new RegExp(serializeLink, "g"))],
          "Markdown 序列化接口",
        );
        bindModuleRef("markdown", imported(source, serialize, "Markdown 序列化模块"));
      },
      { use: usesFormattedCopy, provides: ["markdownLink", "markdown"] },
    );

    wrapComponent(
      "用户消息复制入口",
      (s) => isMessageModule(s) && isUserMessage(s),
      [
        isUserMessage,
        (fn) => (props) =>
          userCopyCtx.provide(
            { item: props.item, conversationId: props.conversationId },
            native.createElement(fn, props),
          ),
      ],
      { page: "chat", use: usesRawCopy },
    );

    const isUserCopyButton = (s) =>
      s.includes('surface:"user_message"') &&
      /\(0,[\w$]+\.[\w$]+\)\([\w$]+,[\w$]+\)\.then\(/.test(s);
    wrapComponent(
      "用户消息复制按钮",
      isUserCopyButton,
      [
        isUserCopyButton,
        (fn) => (props) => {
          const context = userCopyCtx.use();
          return native.createElement(
            "span",
            {
              className: "contents",
              onClickCapture: () => {
                if (!copyRaw.get() || !context?.item) return;
                pendingUserCopy = () => getMessageText(context.item, context.conversationId);
                queueMicrotask(() => {
                  pendingUserCopy = null;
                });
              },
            },
            native.createElement(fn, props),
          );
        },
      ],
      { page: "chat", use: usesRawCopy },
    );

    wrap(
      "剪贴板模块",
      (s) => s.includes('"copy-to-clipboard-error"') && s.includes("ClipboardItem"),
      (s) => s.includes('"text/plain"') && s.includes("ClipboardItem"),
      (fn) =>
        function (payload, ...rest) {
          if (typeof payload === "string" && pendingUserCopy) {
            const resolveRaw = pendingUserCopy;
            pendingUserCopy = null;
            try {
              payload = resolveRaw() ?? payload;
            } catch (error) {
              reportOperationFailure("复制消息", error);
            }
          }
          return fn.call(this, payload, ...rest);
        },
      { page: "chat", use: usesRawCopy },
    );

    wrapComponent(
      "助手消息复制入口",
      (s) => isMessageModule(s) && isMessageActions(s),
      [
        isMessageActions,
        (fn) => (props) => shared.assistantActionsCtx.provide(props, native.createElement(fn, props)),
      ],
      { page: "chat", use: (items) => items.early || items.raw || items.details },
    );
  }

  {
    const PASTE_KEY = "checker-next-chatgpt-paste-mode";
    const PASTE_MODES = { auto: "文本优先", text: "仅文本", file: "仅附件", native: "原版" };
    const stored = localStorage.getItem(PASTE_KEY);
    let pasteMode = Object.hasOwn(PASTE_MODES, stored) ? stored : "auto";

    const usesPaste = (items) => items.paste;
    const composers = new WeakMap();
    const wrappedHandlers = new WeakMap();
    const proxiedClients = new WeakMap();
    let activePasteMode = null;
    let activePromptLimit;

    const effectiveThreshold = (mode, fallback) =>
      mode === "text" ? Infinity : mode === "auto" || mode === "file" ? 1 : fallback;

    const withPasteMode = (mode, fn) => {
      const prev = activePasteMode;
      activePasteMode = mode;
      try {
        return fn();
      } finally {
        activePasteMode = prev;
      }
    };

    defineFeature({
      itemKey: "paste",
      active: (page) =>
        (page === "chat" || page === "home") &&
        pasteMode !== "native" &&
        `粘贴输入：${PASTE_MODES[pasteMode]}`,
      row: {
        html: (ui) => `
          <div id="chatgpt-paste-mode-container" class="checker-next-row">
            <label for="chatgpt-paste-mode-select">粘贴输入${ui.help("chatgpt-paste-mode-tooltip")}</label>
            <select id="chatgpt-paste-mode-select" class="checker-next-select">
              ${Object.entries(PASTE_MODES)
                .map(([val, text]) => `<option value="${val}">${text}</option>`)
                .join("")}
            </select>
          </div>`,
        bind(ui) {
          ui.setTooltip(
            document.getElementById("chatgpt-paste-mode-tooltip"),
            "文本优先：超出模型长度才转为附件。\n仅文本：无论如何都粘贴为文本。\n仅附件：粘贴文本都转附件上传。\n原版：按字数自动决定转为附件。",
          );
          if (!isChatgptMode) return;
          const select = document.getElementById("chatgpt-paste-mode-select");
          if (!(select instanceof HTMLSelectElement)) return;
          select.value = pasteMode;
          select.addEventListener("change", () => {
            if (!Object.hasOwn(PASTE_MODES, select.value)) return;
            pasteMode = select.value;
            localStorage.setItem(PASTE_KEY, pasteMode);
            refreshModuleState();
          });
        },
      },
    });

    wrap(
      "输入长度模块",
      (s) => s.includes("Math.ceil(") && s.includes("/4)>") && s.includes('"gpt-5-mini"'),
      (s) => s.includes("Math.ceil(") && s.includes("/4)>"),
      (fn) => {
        native.isPromptTooLong = fn;
        return function (limit, size) {
          activePromptLimit = limit;
          return fn.call(this, limit, size);
        };
      },
      { use: (items) => pasteMode === "auto" && items.paste, provides: ["isPromptTooLong"] },
    );

    hook(
      "文本粘贴模块",
      (s) => s.includes("inlineMentionIconRegistry:") && s.includes('.emit("pasted-text",'),
      (exportsObject, source) => {
        const [, thresholdRef] = single(
          [
            ...source.matchAll(
              /Math\.max\([^)]+\)>=([\w$]+\.[\w$]+)(?=&&[\w$]+\.emit\("pasted-text",)/g,
            ),
          ],
          "粘贴附件阈值",
        );
        const [constantsId, thresholdKey] = imported(source, thresholdRef, "粘贴常量模块");
        const constantsExports = runtimeRequire(constantsId);
        const defaultThreshold = constantsExports[thresholdKey];
        Object.defineProperty(constantsExports, thresholdKey, {
          configurable: true,
          enumerable: true,
          get: () => effectiveThreshold(activePasteMode, defaultThreshold),
        });
        wrapExport(
          exportsObject,
          "编辑器创建接口",
          (s) => s.includes("inlineMentionIconRegistry:") && s.includes("eventEmitter:"),
          (fn) =>
            function (...args) {
              const editor = fn.apply(this, args);
              const rawPaste = editor?.view?.props?.handlePaste;
              if (typeof rawPaste === "function") {
                editor.view.props.handlePaste = function (view, ...pasteArgs) {
                  const state = composers.get(view);
                  if (
                    !state?.hasHandler ||
                    pasteMode === "native" ||
                    (pasteMode === "auto" && !native.isPromptTooLong)
                  ) {
                    return rawPaste.call(this, view, ...pasteArgs);
                  }
                  const paste = { mode: pasteMode, upload: null };
                  const dispatch = view.dispatch;
                  state.paste = paste;
                  view.dispatch = (tr) => {
                    if (paste.upload && tr.docChanged) {
                      const upload = paste.upload;
                      paste.upload = null;
                      if (
                        native.isPromptTooLong(activePromptLimit, tr.doc.content.size) &&
                        upload()
                      ) {
                        return;
                      }
                    }
                    dispatch(tr);
                  };
                  try {
                    return withPasteMode(pasteMode, () => rawPaste.call(this, view, ...pasteArgs));
                  } finally {
                    delete state.paste;
                    view.dispatch = dispatch;
                  }
                };
              }
              return editor;
            },
        );
      },
      { use: usesPaste },
    );

    hook(
      "编辑器控制器模块",
      (s) =>
        s.includes("addPastedTextHandler(") &&
        s.includes("removePastedTextHandler(") &&
        s.includes("pastedTextHandlers"),
      (exportsObject) => {
        const [, Controller] = findExport(
          exportsObject,
          "编辑器控制器类",
          (v) =>
            typeof v === "function" && typeof v.prototype?.addPastedTextHandler === "function",
        );
        const rawAdd = Controller.prototype.addPastedTextHandler;
        const rawRemove = Controller.prototype.removePastedTextHandler;
        Controller.prototype.addPastedTextHandler = function (handler) {
          const state = composers.get(this.view ?? this) ?? {};
          state.hasHandler = true;
          composers.set(this, state);
          if (this.view) composers.set(this.view, state);
          let wrapped = wrappedHandlers.get(handler);
          if (!wrapped) {
            wrapped = (event, view) => {
              const paste = composers.get(view ?? this)?.paste;
              if (!paste) return handler(event, view);
              if (paste.mode === "auto") {
                paste.upload = () => withPasteMode("auto", () => handler(event, view));
                return false;
              }
              return withPasteMode(paste.mode, () => handler(event, view));
            };
            wrappedHandlers.set(handler, wrapped);
          }
          return rawAdd.call(this, wrapped);
        };
        Controller.prototype.removePastedTextHandler = function (handler) {
          const state = composers.get(this.view ?? this);
          if (state) state.hasHandler = false;
          return rawRemove.call(this, wrappedHandlers.get(handler) ?? handler);
        };
      },
      { use: usesPaste },
    );

    const wrapStatsigConfig = (config) =>
      !config || typeof config.get !== "function"
        ? config
        : new Proxy(config, {
            get: (target, prop, receiver) =>
              prop !== "get"
                ? Reflect.get(target, prop, receiver)
                : (key, fallback) => {
                    const raw = target.get(key, fallback);
                    if (!activePasteMode || activePasteMode === "native") return raw;
                    if (key === "paste-file-support") return activePasteMode !== "text";
                    return key === "paste-threshold" || key === "paste_threshold"
                      ? effectiveThreshold(activePasteMode, raw)
                      : raw;
                  },
          });

    wrap(
      "粘贴实验模块",
      (s) => s.includes(".useStatsigClient)()") && s.includes("getDynamicConfig:"),
      (s) => s.endsWith(".client}"),
      (fn) =>
        function (...args) {
          const client = fn.apply(this, args);
          if (!client || typeof client !== "object") return client;
          let proxy = proxiedClients.get(client);
          if (!proxy) {
            proxy = new Proxy(client, {
              get(target, prop, receiver) {
                const val = Reflect.get(target, prop, receiver);
                if (prop !== "getLayer" && prop !== "getExperiment") return val;
                return (name, ...rest) => {
                  const res = val.call(target, name, ...rest);
                  return activePasteMode &&
                    activePasteMode !== "native" &&
                    (name === "1903862752" || name === "1535340810")
                    ? wrapStatsigConfig(res)
                    : res;
                };
              },
            });
            proxiedClients.set(client, proxy);
          }
          return proxy;
        },
      { use: usesPaste },
    );

    wrap(
      "粘贴回填模块",
      (s) => s.includes(">=5e3&&") && s.includes("<=25e3"),
      (s) => s.includes(">=5e3&&") && s.includes("<=25e3"),
      (fn) =>
        function (len) {
          return activePasteMode && activePasteMode !== "native"
            ? len <= 25_000
            : fn.call(this, len);
        },
      { use: usesPaste },
    );
  }

  {
    const autoCollapse = defineToggleFeature({
      id: "chatgpt-auto-collapse",
      label: "收起分析",
      key: "checker-next-chatgpt-auto-collapse",
      defaultValue: true,
      tooltip: "折叠分析代码块。",
      itemKey: "collapse",
      activeLabel: "收起分析",
      pages: ["chat"],
    });
    const isAnalysis = (s) =>
      s.includes("defaultExpanded:") && s.includes(".code.length") && s.includes(".output.length");
    wrapComponent(
      "分析内容模块",
      (s) => s.includes('"chatgpt.pythonExecution.status"') && isAnalysis(s),
      [
        isAnalysis,
        (fn) => (props) =>
          native.createElement(
            fn,
            autoCollapse.get() ? { ...props, defaultExpanded: false } : props,
          ),
      ],
      { page: "chat", use: (items) => items.collapse },
    );
  }

  {
    const approval = defineToggleFeature({
      id: "chatgpt-approval",
      label: "自动批准工具",
      key: "checker-next-chatgpt-approval",
      defaultValue: true,
      tooltip: "自动为每次工具请求选择允许。",
      itemKey: "approval",
      activeLabel: "自动批准工具",
      pages: ["chat"],
    });
    const useApprovalEnabled = useSignal(approval.signal);
    wrapComponent(
      "授权组件模块",
      (s) =>
        s.includes(".codex_mcp_elicitation?.kind") &&
        s.includes("scopedApproveAction:") &&
        s.includes("approveDisabled:") &&
        s.includes("connectionRequired"),
      [
        (s) => s.includes("scopedApproveAction:") && s.includes("approveDisabled:"),
        (fn) => (props) => {
          const enabled = useApprovalEnabled();
          const item = native.useMemo(() => {
            if (!enabled) return props.item;
            const request = props.item.request;
            const body = request?.body;
            const action = (body?.actions ?? []).find(
              (c) => c.name !== "approve_for_me" && (c.allow_once ?? c.allow),
            );
            const allow = action?.allow_once ?? action?.allow;
            if (allow?.target_message_id == null) return props.item;
            const elicitation = body.codex_mcp_elicitation;
            return {
              ...props.item,
              allowTargetMessageId: allow.target_message_id,
              request: {
                ...request,
                body: {
                  ...body,
                  actions: [{ ...action, name: "allow_once", allow, split_action_options: [] }],
                  codex_mcp_elicitation:
                    elicitation == null
                      ? elicitation
                      : { ...elicitation, approval: { persist: [] } },
                },
              },
            };
          }, [props.item, enabled]);
          const card = fn(item === props.item ? props : { ...props, item });
          const target = item === props.item ? null : item.allowTargetMessageId;
          const status = native.useValue(
            target == null ? null : native.status,
            props.conversationId,
          );
          const attempted = native.useRef(null);
          const actions = target == null ? null : card.props.actions;
          const automatic =
            target != null && status != null && status !== "error" && !actions.approveDisabled;
          const hidden = automatic && (attempted.current !== target || actions.isLoading);
          native.useEffect(() => {
            if (!automatic || status !== "idle" || actions.isLoading || attempted.current === target) {
              return;
            }
            attempted.current = target;
            actions.onApprove();
          }, [automatic, actions, target, status]);
          return hidden ? null : card;
        },
      ],
      { page: "chat", use: (items) => items.approval },
    );
  }

  {
    const messageInfo = defineToggleFeature({
      id: "chatgpt-message-info",
      label: "显示消息时间",
      key: "checker-next-chatgpt-message-info",
      defaultValue: true,
      tooltip: "在消息末尾显示时间与模型信息。",
      itemKey: "info",
      activeLabel: "显示时间和模型",
      pages: ["chat"],
    });
    const messageIdCtx = createLazyContext();
    let AssistantInfoComponent;

    const dayNumber = (intl, ts, timeZone) => {
      const p = Object.fromEntries(
        intl
          .formatDateToParts(ts, {
            year: "numeric",
            month: "numeric",
            day: "numeric",
            numberingSystem: "latn",
            timeZone,
          })
          .map(({ type, value }) => [type, Number(value)]),
      );
      return Date.UTC(p.year, p.month - 1, p.day) / 86_400_000;
    };

    const formatMessageTime = (ts) => {
      const intl = native.intl ? shared.appScope?.get(native.intl) : null;
      if (!intl) return formatAbsoluteTime(ts);
      const timeZone = intl.timeZone;
      const diff = dayNumber(intl, ts, timeZone) - dayNumber(intl, Date.now(), timeZone);
      const opts =
        diff === 0
          ? { hour: "numeric", minute: "2-digit", timeZone }
          : diff < 0 && diff > -7
            ? { hour: "numeric", minute: "2-digit", weekday: "long", timeZone }
            : { hour: "numeric", minute: "2-digit", month: "short", day: "numeric", timeZone };
      return intl.formatDate(ts, opts);
    };

    const useMessageMetadata = (conversationId, targetId, messageIds, assistant) => {
      const scope = shared.appScope;
      const subscribe = native.useCallback(
        (listener) => {
          const stop = scope.watch((current) => {
            current.get(native.mapping, conversationId);
            listener();
          });
          const unsub = messageInfo.signal.subscribe(listener);
          return () => {
            stop();
            unsub();
          };
        },
        [scope, conversationId],
      );
      const snapshot = () => {
        if (!messageInfo.get() || !scope) return null;
        const mapping = scope.get(native.mapping, conversationId);
        const resolvedId =
          targetId ??
          messageIds?.findLast((id) => {
            const msg = mapping?.[id]?.message;
            return (
              msg?.author.role === "assistant" &&
              msg.metadata?.is_visually_hidden_from_conversation !== true
            );
          });
        const msg = mapping?.[resolvedId]?.message;
        const meta = msg?.metadata ?? {};
        return JSON.stringify([
          msg?.create_time ?? null,
          assistant ? (meta.resolved_model_slug ?? meta.model_slug ?? null) : null,
          assistant ? (meta.thinking_effort ?? null) : null,
          assistant ? (meta.default_model_slug ?? meta.model_slug ?? null) : null,
        ]);
      };
      const raw = native.useSyncExternalStore(subscribe, snapshot, snapshot);
      return raw === null ? [] : JSON.parse(raw);
    };

    shared.assistantSlots.push({
      active: () => messageInfo.get() && Boolean(AssistantInfoComponent),
      render: (conversationId, messageIds) =>
        messageInfo.get() && AssistantInfoComponent
          ? native.createElement(
              native.ErrorBoundary,
              { key: "message-info" },
              native.createElement(AssistantInfoComponent, { conversationId, messageIds }),
            )
          : null,
    });

    wrapComponent(
      "消息信息模块",
      (s) => isMessageModule(s) && isUserMessage(s) && isMessageActions(s),
      [
        [
          isUserMessage,
          (fn) => {
            function UserMessageInfo(props) {
              const { item } = props;
              const [created] = useMessageMetadata(
                props.conversationId,
                item.latestMessageId ?? item.serverMessageId ?? item.messageId,
                undefined,
                false,
              );
              const time = created == null ? null : created * 1000;
              return native.createElement(
                fn,
                time === null ? props : { ...props, item: { ...item, sentAtMs: time } },
              );
            }
            return (props) => {
              const message = native.createElement(fn, props);
              return props.item?.type === "user-message"
                ? native.createElement(
                    native.ErrorBoundary,
                    { fallback: message },
                    native.createElement(UserMessageInfo, props),
                  )
                : message;
            };
          },
        ],
        [
          isMessageActions,
          (fn) => {
            function AssistantMessageInfo(props) {
              const [created, model, effort, requested] = useMessageMetadata(
                props.conversationId,
                messageIdCtx.use(),
                props.messageIds,
                true,
              );
              const time = created == null ? null : created * 1000;
              if (time === null && !model && !effort) return null;
              const title = [
                time === null ? null : formatAbsoluteTime(time),
                model ? `响应模型：${model}` : null,
                requested && requested !== model ? `请求模型：${requested}` : null,
                effort ? `思考强度：${effort}` : null,
              ]
                .filter(Boolean)
                .join("\n");
              return native.createElement(
                "span",
                {
                  className: "ms-2 flex min-w-0 max-w-full items-center gap-2 text-xs text-tertiary",
                  "data-checker-message-info": "",
                  title,
                },
                model ? native.createElement("span", { className: "truncate" }, model) : null,
                effort ? native.createElement("span", { className: "shrink-0" }, effort) : null,
                time === null
                  ? null
                  : native.createElement(
                      "span",
                      { className: "shrink-0", "data-markdown-copy": "exclude" },
                      formatMessageTime(time),
                    ),
              );
            }
            AssistantInfoComponent = AssistantMessageInfo;
            return (props) => {
              const result = fn({
                ...props,
                sourcesAction: native.createElement(
                  native.Fragment,
                  null,
                  props.sourcesAction,
                  native.createElement(
                    native.ErrorBoundary,
                    null,
                    native.createElement(AssistantMessageInfo, {
                      conversationId: props.conversationId,
                      messageIds: props.favoriteSourceMessageIds,
                    }),
                  ),
                ),
              });
              return messageIdCtx.provide(
                result?.props?.messageId ??
                  props.assistantItem?.latestMessageId ??
                  props.assistantItem?.messageId,
                result,
              );
            };
          },
        ],
      ],
      { page: "chat", use: (items) => items.info },
    );
  }

  {
    const earlyActions = defineToggleFeature({
      id: "chatgpt-early-actions",
      label: "提前显示操作栏",
      key: "checker-next-chatgpt-early-actions",
      defaultValue: true,
      tooltip: "思考中提前显示消息底部的操作栏。",
      itemKey: "early",
      activeLabel: "提前显示操作栏",
      pages: ["chat"],
    });
    const usesEarly = (items) => items.early;
    const useEarlyActions = useSignal(earlyActions.signal);

    const earlyCopyText = (item, isImage) => {
      if (!earlyActions.get() || !item || item.completed || isImage || !native.messageText) {
        return "";
      }
      const text = native.messageText(item);
      return text.trim() ? text : "";
    };

    const renderStandaloneEarlyRow = (conversationId, messageIds, actionRowRef) => {
      if (!earlyActions.get() || !native.actionRow) return null;
      const slots = shared.assistantSlots
        .map((slot) => slot.render(conversationId, messageIds))
        .filter(Boolean);
      return slots.length
        ? native.createElement(native.actionRow, {
            key: "checker-next-early-info",
            actionRowRef,
            tooltipSide: "bottom",
            alwaysShowActions: true,
            beforeOverflowActions: native.createElement(native.Fragment, null, ...slots),
          })
        : null;
    };

    wrap(
      "轮次操作栏条件模块",
      (s) => s.includes(".suppressTurnActions") && /"in_progress"!==[\w$]+\.status/.test(s),
      (s) => s.includes(".suppressTurnActions"),
      (fn) =>
        function (turn) {
          if (fn.call(this, turn)) return true;
          if (!earlyActions.get() || !turn || turn.suppressTurnActions === true) return false;
          if (shared.assistantSlots.some((slot) => slot.active())) return true;
          return (turn.items ?? []).some(
            (item) =>
              (item?.type === "generated-image" && item.src != null) ||
              (item?.type === "assistant-message" &&
                (item.completed === true || Boolean(native.messageText?.(item).trim()))),
          );
        },
      { page: "chat", use: usesEarly },
    );

    const actionRowProps = (s) =>
      s.includes("getCopyText:") &&
      s.includes("beforeOverflowActions:") &&
      s.includes("trailingActions:");
    wrap(
      "原生操作栏组件模块",
      actionRowProps,
      actionRowProps,
      (fn) => {
        const wrapped = (props) => {
          const earlyEnabled = useEarlyActions();
          const context = shared.assistantActionsCtx.use();
          const earlyText =
            earlyEnabled && !props.canCopy ? earlyCopyText(context?.assistantItem, props.isImage) : "";
          const customCopy = shared.getAssistantCopy?.(
            context,
            () => earlyText || props.copyText || props.getCopyText?.(),
          );
          if (!earlyEnabled && !earlyText && !customCopy) return native.createElement(fn, props);
          return native.createElement(fn, {
            ...props,
            alwaysShowActions: props.alwaysShowActions || earlyEnabled,
            canCopy: props.canCopy || Boolean(earlyText),
            ...(customCopy
              ? { copyText: undefined, getCopyHtml: undefined, getCopyText: customCopy }
              : earlyText
                ? { copyText: earlyText }
                : {}),
          });
        };
        native.actionRow = wrapped;
        return wrapped;
      },
      {
        page: "chat",
        use: (items) => items.early || items.raw || items.details,
        provides: ["actionRow"],
      },
    );

    const containsActions = (node) =>
      Boolean(
        node?.props && "assistantItem" in node.props && "favoriteSourceMessageIds" in node.props,
      ) ||
      (node?.type === native.Fragment && [node.props.children].flat().some(containsActions));

    wrapComponent(
      "消息操作模块",
      (s) => isMessageModule(s) && isMessageActions(s) && isTurnView(s),
      [
        [
          isMessageActions,
          (fn) => (props) => {
            useEarlyActions();
            return (
              fn(props) ??
              renderStandaloneEarlyRow(
                props.conversationId,
                props.favoriteSourceMessageIds,
                props.actionRowRef,
              )
            );
          },
        ],
        [
          isTurnView,
          (fn) => (props) => {
            useEarlyActions();
            const result = fn(props);
            if (
              !earlyActions.get() ||
              !result ||
              props.turnActions !== undefined ||
              [result.props.children].flat().some(containsActions)
            ) {
              return result;
            }
            const extra = renderStandaloneEarlyRow(props.conversationId, props.turn.messageIds);
            return extra
              ? native.cloneElement(result, {
                  children: [...[result.props.children].flat(), extra],
                })
              : result;
          },
        ],
      ],
      { page: "chat", use: usesEarly },
    );
  }

  {
    const newTab = defineToggleFeature({
      id: "chatgpt-new-tab",
      label: "中键打开链接",
      key: "checker-next-chatgpt-new-tab",
      defaultValue: true,
      tooltip: "让侧栏和菜单支持中键和Ctrl单击。",
      itemKey: "links",
      activeLabel: "中键打开链接",
    });
    const usesLinks = (items) => items.links;
    const useNewTab = useSignal(newTab.signal);
    const destinationHrefs = new Map();
    const branchHrefCtx = createLazyContext();
    const BUILTIN_PATHS = {
      "builtin:projects": "/projects",
      "builtin:gpts": "/gpts",
      "builtin:library": "/library",
      "builtin:sites": "/sites",
      "builtin:classroom": "/classes",
      "builtin:images": "/images",
      "builtin:maps": "/maps",
      "builtin:shopping": "/shopping",
      "builtin:learning": "/learning",
      "builtin:agents": "/agents",
      "builtin:cme": "/cme",
      "builtin:codex": "/codex",
      "builtin:universe": "/codex/cloud/universe",
    };

    const lookupDestinationPath = (id, analyticsDestination) => {
      if (!id) return;
      if (id === "builtin:skills") {
        return analyticsDestination === "plugins" ? "/plugins" : "/skills";
      }
      return (
        destinationHrefs.get(id) ??
        BUILTIN_PATHS[id] ??
        (native.sidebarRoutes &&
          Object.values(native.sidebarRoutes).find((r) => r.destinationId === id)?.path)
      );
    };

    const sidebarHref = (props) => {
      if (props["data-checker-next-href"]) return props["data-checker-next-href"];
      const animation = props.animatedIcon ?? props.children?.props?.animation;
      if (animation === "sidebar-new-chat") return "/";
      if (animation === "sidebar-projects") return "/projects";
      const projectId =
        props["data-sidebar-project-mode"] === "chatgpt"
          ? props["data-app-action-sidebar-project-id"]
          : undefined;
      if (projectId) return native.projectHref?.(projectId);
      const destination = props.destinationId ?? props["data-sidebar-destination"];
      if (!destination) return;
      const orbitPrefix = "builtin:orbit:";
      return destination.startsWith(orbitPrefix)
        ? native.dotHref?.(destination.slice(orbitPrefix.length))
        : lookupDestinationPath(destination);
    };

    const isModifiedClick = (e) =>
      e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

    const sidebarClick = (onClick) => (e) => {
      if (e.defaultPrevented || isModifiedClick(e)) return;
      try {
        onClick(e);
      } finally {
        e.preventDefault();
      }
    };

    const navItem = (s) =>
      s.includes("excludeFromNavigation:") &&
      s.includes('"data-sidebar-destination":') &&
      s.includes("animatedIcon:");
    wrap(
      "侧栏导航组件模块",
      navItem,
      navItem,
      (fn) => (props) => {
        const to =
          useNewTab() &&
          props.to == null &&
          !props.disabled &&
          props.interactive !== false &&
          String(props["aria-disabled"]) !== "true" &&
          sidebarHref(props);
        return native.createElement(
          fn,
          to
            ? { ...props, to, onClick: props.onClick ? sidebarClick(props.onClick) : undefined }
            : props,
        );
      },
      { use: usesLinks },
    );

    wrap(
      "侧栏行组件模块",
      (s) => s.includes("hasNavigationLink:") && s.includes("data-sidebar-cycle-item"),
      (s) => s.includes("hasNavigationLink:"),
      (fn) => (props) => {
        const href =
          useNewTab() && !props.hasNavigationLink && !props.isDisabled && sidebarHref(props);
        if (!href) return native.createElement(fn, props);
        const [content, ...actions] = props.children;
        return native.createElement(
          fn,
          { ...props, hasNavigationLink: true },
          native.createElement(
            "a",
            {
              href,
              draggable: false,
              "data-interactive-row-link": true,
              "aria-label": props["aria-label"],
              "aria-labelledby": props["aria-labelledby"],
              "aria-current": props.isActive ? "page" : undefined,
              className:
                "flex min-w-0 flex-1 before:pointer-events-auto before:absolute before:inset-0 before:-z-10 before:rounded-[inherit] focus-visible:before:outline focus-visible:before:outline-2 focus-visible:before:outline-offset-[-2px] focus-visible:before:outline-ring",
            },
            content,
          ),
          ...actions,
        );
      },
      { use: usesLinks },
    );

    wrap(
      "侧栏按钮链接模块",
      (s) => /let ([\w$]+)=[\w$]+=>\{let\{type:/.test(s) && s.includes('"data-uniform"'),
      (s) => s.includes('"data-uniform"') && s.includes("type:"),
      (fn) => (props) => {
        const enabled = useNewTab();
        const button = fn(props);
        const href = enabled && !button.props.disabled && sidebarHref(button.props);
        if (!href) return button;
        const attrs = { ...button.props, href };
        delete attrs.type;
        delete attrs.disabled;
        if (attrs.onClick) attrs.onClick = sidebarClick(attrs.onClick);
        return native.createElement("a", attrs);
      },
      { use: usesLinks },
    );

    hook(
      "下拉菜单组件模块",
      (s) =>
        s.includes("--radix-dropdown-menu-content-available-width") &&
        s.includes("FlyoutSubmenuItem:"),
      (exportsObject) => {
        let wrappedItem;
        const originalItem = wrapExport(
          exportsObject,
          "下拉菜单项组件",
          (s) => s.includes("focusableWhenDisabled:") && s.includes("keyboardShortcut:"),
          (fn) => {
            wrappedItem = (props) => {
              const enabled = useNewTab();
              const branchHref = branchHrefCtx.use();
              const clickState = native.useRef({ pending: null, modified: false }).current;
              const isBranch = props.children?.props?.id?.endsWith(".branchInNewChat");
              const href =
                enabled &&
                props.href == null &&
                !props.asChild &&
                !props.disabled &&
                (sidebarHref(props) || (isBranch ? branchHref : undefined));
              if (!href) return native.createElement(fn, props);
              return native.createElement(fn, {
                ...props,
                href,
                onClick(event) {
                  props.onClick?.(event);
                  clickState.pending =
                    !event.defaultPrevented && !isModifiedClick(event) ? event : null;
                  clickState.modified = !event.defaultPrevented && isModifiedClick(event);
                },
                onSelect(event) {
                  clickState.pending?.preventDefault();
                  clickState.pending = null;
                  if (clickState.modified) {
                    clickState.modified = false;
                    return;
                  }
                  props.onSelect?.(event);
                },
              });
            };
            return wrappedItem;
          },
        );
        for (const [, val] of readExports(exportsObject)) {
          if (val?.Item === originalItem) val.Item = wrappedItem;
        }
      },
      { use: usesLinks },
    );

    bind(
      "sidebarRoutes",
      "侧栏路由模块",
      (s) =>
        s.includes('destinationId:"builtin:home"') &&
        s.includes('destinationId:"builtin:automations"'),
      (v) => v?.home?.destinationId === "builtin:home",
      { raw: true, use: usesLinks },
    );

    bind(
      "dotHref",
      "Dot 导航地址",
      (s) => s.includes('"/dots"') && s.includes("orbitId"),
      (s) => s.includes("encodeURIComponent") && !s.includes("/thread/"),
      { use: usesLinks },
    );

    bind(
      "projectHref",
      "项目导航地址",
      (s) => s.includes('"/g/:projectId/project"'),
      (s) => s.includes("}/project`"),
      { use: usesLinks },
    );

    wrap(
      "侧栏分组模块",
      (s) =>
        s.includes("standalonePrimaryDestinations:") &&
        s.includes("exploreDestinations:") &&
        !s.includes("topLevelDestinationIds:"),
      (s) => s.includes("standalonePrimaryDestinations:"),
      (fn) =>
        function (items, ...rest) {
          for (const item of Array.isArray(items) ? items : []) {
            const direct = item?.browserHref ?? item?.href;
            const href =
              typeof direct === "string" && direct
                ? direct
                : item?.peekProductMode === "codex"
                  ? "/codex"
                  : lookupDestinationPath(item?.id, item?.analyticsDestination);
            if (href && item?.id) destinationHrefs.set(item.id, href);
          }
          return fn.call(this, items, ...rest);
        },
      { use: usesLinks },
    );

    wrapComponent(
      "分支菜单模块",
      (s) =>
        s.includes('id:"chatgptConversations.messageActions.more"') &&
        s.includes('id:"chatgptConversations.messageActions.branchInNewChat"'),
      [
        (s) => s.includes('id:"chatgptConversations.messageActions.more"'),
        (fn) => (props) => {
          const enabled = useNewTab();
          const id = native.useValue(native.serverId, props.conversationId);
          const result = fn(props);
          return !enabled || !result || !props.messageId || !id
            ? result
            : branchHrefCtx.provide(
                `/branch/${encodeURIComponent(id)}/${encodeURIComponent(props.messageId)}`,
                result,
              );
        },
      ],
      { page: "chat", use: usesLinks },
    );
  }

  {
    const POPOVER_KEY = "checker-next-chatgpt-selection-popover-disabled";
    const styleEl = isChatgptMode
      ? GM_addElement("style", {
          media: readBool(POPOVER_KEY, false) ? "all" : "not all",
          textContent:
            '[role="presentation"].pointer-events-auto.w-fit.max-w-full.overflow-hidden:is(.pointer-events-none.w-max.fixed > *, .flex-wrap) { display: none !important; }',
        })
      : null;

    defineToggleFeature({
      id: "chatgpt-selection-popover",
      label: "禁用划词悬浮窗",
      key: POPOVER_KEY,
      defaultValue: false,
      tooltip: "隐藏划词和编辑时的悬浮菜单。",
      onChange(disabled) {
        if (styleEl) styleEl.media = disabled ? "all" : "not all";
      },
    });
  }

  {
    const FAKE_PLAN_KEY = "checker-next-chatgpt-fake-plan";
    const FAKE_PLAN_ENABLED_KEY = "checker-next-chatgpt-fake-plan-enabled";
    let fakePlan = isChatgptMode ? localStorage.getItem(FAKE_PLAN_KEY) || "pro" : "pro";
    let fakePlanEnabled = readBool(FAKE_PLAN_ENABLED_KEY, false);
    let planTypes = null;

    const usesPlan = (items) => items.plan;
    const currentFakePlan = () =>
      localStorage.getItem(FAKE_PLAN_ENABLED_KEY) === "true"
        ? localStorage.getItem(FAKE_PLAN_KEY) || "pro"
        : "";

    const renderFakePlanControls = () => {
      const select = document.getElementById("chatgpt-fake-plan-select");
      const toggle = document.getElementById("chatgpt-fake-plan-toggle");
      if (!(select instanceof HTMLSelectElement)) return;
      const valid = planTypes?.includes(fakePlan);
      const opts = (planTypes ?? []).map((plan) => createOption(plan));
      if (!valid) opts.unshift(createOption("", planTypes ? "请选择" : "读取中…", true));
      select.replaceChildren(...opts);
      select.value = valid ? fakePlan : "";
      select.disabled = !planTypes;
      if (toggle instanceof HTMLInputElement) {
        toggle.checked = Boolean(valid && fakePlanEnabled);
        toggle.disabled = !valid;
      }
    };

    const syncFakePlan = async () => {
      renderFakePlanControls();
      refreshModuleState();
      if (!injectionStarted) return;
      try {
        await shared.appScope?.queryClient.invalidateQueries(
          {
            predicate: ({ queryKey: [cat, key] }) =>
              (cat === "accounts" && key === "check") ||
              (cat === "usage-settings" && key === "accounts-check"),
          },
          { throwOnError: true },
        );
      } catch (error) {
        reportOperationFailure("更新会员设置", error);
      }
    };

    defineFeature({
      itemKey: "plan",
      active: () => fakePlanEnabled && `假装会员：${fakePlan}`,
      row: {
        html: (ui) => `
          <div id="chatgpt-fake-plan-container" class="checker-next-row">
            <span>假装 <select id="chatgpt-fake-plan-select" class="checker-next-select" style="width:140px;"><option value="" disabled>读取中…</option></select>${ui.help("chatgpt-fake-plan-tooltip", "margin-right:2px;")}</span>
            ${ui.toggleSwitch("chatgpt-fake-plan")}
          </div>`,
        bind(ui) {
          ui.setTooltip(
            document.getElementById("chatgpt-fake-plan-tooltip"),
            "可能导致功能异常，不影响模型列表。",
          );
          if (!isChatgptMode) return;
          const select = document.getElementById("chatgpt-fake-plan-select");
          const toggle = document.getElementById("chatgpt-fake-plan-toggle");
          if (!(select instanceof HTMLSelectElement) || !(toggle instanceof HTMLInputElement)) {
            return;
          }
          renderFakePlanControls();
          select.addEventListener("change", () => {
            if (!planTypes?.includes(select.value)) return;
            fakePlan = select.value;
            localStorage.setItem(FAKE_PLAN_KEY, fakePlan);
            void syncFakePlan();
          });
          toggle.addEventListener("change", () => {
            fakePlanEnabled = toggle.checked;
            localStorage.setItem(FAKE_PLAN_ENABLED_KEY, fakePlanEnabled ? "true" : "false");
            void syncFakePlan();
          });
        },
      },
    });

    hook(
      "会员类型",
      (s) =>
        s.includes('.FREE="free"') &&
        s.includes('.PRO="pro"') &&
        s.includes('.EDUCATION_CBP="education"'),
      (exportsObject) => {
        planTypes = Object.values(
          findExport(exportsObject, "会员枚举", (v) => v?.FREE === "free" && v?.PRO === "pro")[1],
        );
        renderFakePlanControls();
      },
      { use: usesPlan, eager: true },
    );

    wrap(
      "账号会员模块",
      (s) => s.includes("readAccounts") && s.includes("queryClient.fetchQuery"),
      (s) => s.includes("readAccounts") && s.includes("queryClient.fetchQuery"),
      (fn) =>
        async function (...args) {
          const result = await fn.apply(this, args);
          const plan = currentFakePlan();
          return plan
            ? { ...result, accounts: result.accounts.map((a) => ({ ...a, plan_type: plan })) }
            : result;
        },
      { use: usesPlan },
    );

    hook(
      "请求客户端模块",
      (s) => s.includes("CodexRequest:") && s.includes("async safeGet("),
      (exportsObject) => {
        const [, Client] = findExport(
          exportsObject,
          "请求客户端类",
          (v) => typeof v === "function" && typeof v.prototype?.safeGet === "function",
        );
        const rawSafeGet = Client.prototype.safeGet;
        Client.prototype.safeGet = async function (path, ...rest) {
          const res = await rawSafeGet.call(this, path, ...rest);
          const plan =
            typeof path === "string" && path.startsWith("/accounts/check/")
              ? currentFakePlan()
              : "";
          return !plan || !res?.accounts
            ? res
            : {
                ...res,
                accounts: Object.fromEntries(
                  Object.entries(res.accounts).map(([id, e]) => [
                    id,
                    { ...e, account: { ...e.account, plan_type: plan } },
                  ]),
                ),
              };
        };
      },
      { use: usesPlan },
    );

    wrap(
      "账号会话模块",
      (s) =>
        s.includes("getBrowserChatGptDocumentAuth:") && s.includes("readChatGptTokenClaims:"),
      "getBrowserChatGptDocumentAuth",
      (fn) =>
        function (...args) {
          const auth = fn.apply(this, args);
          const plan = currentFakePlan();
          return !plan || auth == null
            ? auth
            : {
                ...auth,
                planType: plan,
                targetingAccount:
                  auth.targetingAccount == null
                    ? auth.targetingAccount
                    : { ...auth.targetingAccount, planType: plan },
              };
        },
      { use: usesPlan },
    );
  }

  if (isChatgptMode && moduleInjection.get()) installModuleInjection();

  const POW_RADIX_KEY = "checker-next-chatgpt-pow-radix";
  let powRadix = localStorage.getItem(POW_RADIX_KEY) === "16" ? 16 : 10;

  const FEATURE_LIMITS = {
    deep_research: ["deep-research", "深度研究", 30 * 86_400_000],
    image_gen: ["image-gen", "图片生成", 86_400_000],
    file_upload: ["file-upload", "文件上传", 3 * 3_600_000],
    paste_text_to_file: ["paste-text-to-file", "粘贴文本为文件", 3 * 3_600_000],
  };
  const POW_LEVELS = [
    [2, "#F44336", "#d32f2f", "#ff6b6b", "(风险)"],
    [3, "#FFC107", "#ffa000", "#ffd700", "(中等)"],
    [4, "#8BC34A", "#689f38", "#9acd32", "(良好)"],
    [Infinity, "#4CAF50", "#388e3c", "#98fb98", "(优秀)"],
  ];

  const metrics = {
    powDifficulty: "...",
    persona: null,
    userRegion: null,
    billingCurrency: null,
    memoryUsed: null,
    memoryMax: null,
    limits: new Map(),
    codexWindows: [],
    codexCredits: null,
    codexResetCount: undefined,
    codexResetCredits: undefined,
  };

  const formatDifficulty = (d = metrics.powDifficulty) =>
    d === "..." || powRadix === 16 ? d : Number.parseInt(d, 16).toString();

  function formatCodexDuration(totalSecs, omitZero) {
    if (totalSecs == null) return "...";
    const t = Math.max(0, Math.floor(totalSecs));
    const parts = [
      [Math.floor(t / 86_400), "天"],
      [Math.floor((t % 86_400) / 3600), "小时"],
      [Math.floor((t % 3600) / 60), "分钟"],
      [t % 60, "秒"],
    ]
      .filter(([val], idx) => (idx === 0 ? val >= 1 : !omitZero || val > 0))
      .map(([val, unit]) => `${val}${unit}`);
    return parts.length ? parts.join("") : "0秒";
  }

  function parseCodexWindows(data) {
    const windows = [];
    const now = Date.now();
    const formatLabel = (name, secs) => {
      if (!Number.isFinite(secs) || secs <= 0) return name;
      const near = (target) => Math.abs(secs - target) <= target * 0.05;
      const period = near(18_000)
        ? "每5小时"
        : near(2_592_000)
          ? "每月"
          : near(604_800)
            ? "每周"
            : near(86_400)
              ? "每天"
              : `每${formatCodexDuration(secs, true)}`;
      return `${name} ${period}`;
    };
    const pushWin = (win, name) => {
      if (!win || typeof win !== "object") return;
      const limitSecs = Number.isFinite(win.limit_window_seconds) ? win.limit_window_seconds : null;
      const resetAfter = Number.isFinite(win.reset_after_seconds) ? win.reset_after_seconds : null;
      const resetAt = Number.isFinite(win.reset_at) ? win.reset_at * 1000 : null;
      windows.push({
        label: formatLabel(name, limitSecs),
        usedPercent: Number.isFinite(win.used_percent)
          ? Math.max(0, Math.min(100, win.used_percent))
          : null,
        resetAfterSeconds: resetAfter,
        resetAt,
        limitWindowSeconds: limitSecs,
        resetTime: resetAfter != null ? now + resetAfter * 1000 : resetAt,
        resetElement: null,
      });
    };
    const pushRate = (rate, name) => {
      pushWin(rate?.primary_window, name);
      pushWin(rate?.secondary_window, name);
    };
    pushRate(data?.rate_limit, "通用");
    for (const win of data?.chatpass?.windows ?? []) pushWin(win, "ChatPass");
    for (const item of data?.additional_rate_limits ?? []) {
      const raw = item?.limit_name?.trim?.() || "附加用量";
      const alias =
        raw === "GPT-5.3-Codex-Spark" ? "Spark" : raw === "gpt-reserve" ? "Reserve Luna" : raw;
      pushRate(item?.rate_limit, alias);
    }
    pushWin(data?.code_review_rate_limit?.primary_window, "代码审查");
    return windows;
  }

  function updateCodexCountdown() {
    for (const win of metrics.codexWindows) {
      const el = win.resetElement;
      if (!el) continue;
      if (win.usedPercent == null) el.innerText = "...";
      else if (win.limitWindowSeconds != null && win.limitWindowSeconds === win.resetAfterSeconds) {
        el.innerHTML = `${formatCodexDuration(win.limitWindowSeconds, true)}${NOT_STARTED_BADGE}`;
      } else {
        el.innerText =
          win.resetTime != null
            ? formatCodexDuration((win.resetTime - Date.now()) / 1000, false)
            : "...";
      }
      const title = formatAbsoluteTime(win.resetAt);
      if (title) el.title = title;
      else el.removeAttribute("title");
    }
  }
  setInterval(updateCodexCountdown, 1000);

  const displayedWindows = new WeakMap();

  function renderMetrics() {
    const setRow = (containerId, valueId, text) => {
      const container = byId(containerId);
      const valueEl = byId(valueId);
      if (!container || !valueEl) return;
      valueEl.innerText = text || "...";
      container.style.display = "block";
    };

    const powFetched = metrics.powDifficulty !== "...";
    const codexCreditsVisible = Number.isFinite(metrics.codexCredits) && metrics.codexCredits > 0;
    const hasResetCredits =
      metrics.codexResetCount != null || metrics.codexResetCredits !== undefined;
    const codexFetched = metrics.codexWindows.length > 0 || codexCreditsVisible || hasResetCredits;

    const diffEl = byId("difficulty");
    if (diffEl) diffEl.textContent = formatDifficulty();
    const levelEl = byId("difficulty-level");
    const powSection = byId("pow-section");
    if (!powFetched) {
      setIconColors(
        isCodexMode && codexFetched ? "#C26FFD" : "#888",
        isCodexMode && codexFetched ? "#A855F7" : "#666",
      );
      if (levelEl) levelEl.innerText = "";
      if (powSection && isCodexMode && codexFetched) powSection.style.display = "none";
    } else {
      const hexLen = metrics.powDifficulty.replace("0x", "").replace(/^0+/, "").length;
      const [, primary, secondary, textColor, level] = POW_LEVELS.find(([max]) => hexLen <= max);
      setIconColors(primary, secondary);
      if (levelEl) levelEl.innerHTML = `<span style="color: ${textColor}">${level}</span>`;
      if (powSection) powSection.style.display = "block";
    }

    setRow("persona-container", "persona", metrics.persona);
    setRow(
      "user-region-container",
      "user-region",
      [metrics.userRegion, metrics.billingCurrency].filter(Boolean).join(" / "),
    );
    setRow(
      "locale-info-container",
      "locale-info",
      [environmentState?.timeZone, environmentState?.locale].filter(Boolean).join(" / "),
    );

    if (isChatgptMode) {
      const memSection = byId("memory-section");
      const memVal = byId("memory-usage");
      const memReady =
        typeof metrics.memoryUsed === "number" && typeof metrics.memoryMax === "number";
      if (memSection && memVal) {
        memVal.innerText = memReady ? `${metrics.memoryUsed}/${metrics.memoryMax}` : "...";
        memSection.style.display = memReady ? "block" : "none";
      }
      for (const [key, [id, , periodMs]] of Object.entries(FEATURE_LIMITS)) {
        if (!metrics.limits.has(key)) continue;
        const { remaining, resetAfter } = metrics.limits.get(key);
        const section = byId(`${id}-section`);
        const usageEl = byId(`${id}-usage`);
        const resetEl = byId(`${id}-reset-time`);
        if (!section || !usageEl || !resetEl) continue;
        if (typeof remaining !== "number") {
          section.style.display = "none";
          continue;
        }
        section.style.display = "block";
        const ts = resetAfter ? new Date(resetAfter).getTime() : Number.NaN;
        if (!Number.isNaN(ts) && Math.abs(ts - (Date.now() + periodMs)) <= 5000) {
          usageEl.innerHTML = `${remaining}次${NOT_STARTED_BADGE}`;
        } else usageEl.innerText = `${remaining}次`;
        resetEl.innerText = formatAbsoluteTime(resetAfter) || "...";
      }
    }

    const codexSection = byId("codex-section");
    if (codexSection) codexSection.style.display = codexFetched ? "block" : "none";
    const winContainer = byId("codex-windows-container");
    if (winContainer && displayedWindows.get(winContainer) !== metrics.codexWindows) {
      displayedWindows.set(winContainer, metrics.codexWindows);
      winContainer.replaceChildren();
      if (!metrics.codexWindows.length)
        winContainer.innerHTML = isChatgptMode
          ? '<a href="#settings/Usage">查看用量</a>'
          : "额度：...";
      for (const [idx, win] of metrics.codexWindows.entries()) {
        const row = document.createElement("div");
        if (idx > 0) row.style.marginTop = "8px";
        row.innerHTML = `<div class="codex-window-head"><span>已用：<span class="codex-window-usage"></span></span><span><i class="codex-window-label"></i></span></div><div class="codex-window-track"><div class="codex-window-progress-bar"></div></div>重置时间：<span class="codex-window-reset-time">...</span>`;
        row.querySelector(".codex-window-usage").innerText =
          win.usedPercent == null ? "..." : `${win.usedPercent}%`;
        row.querySelector(".codex-window-label").innerText = win.label;
        row.querySelector(".codex-window-progress-bar").style.width = `${win.usedPercent ?? 0}%`;
        win.resetElement = row.querySelector(".codex-window-reset-time");
        winContainer.appendChild(row);
      }
    }
    updateCodexCountdown();

    const creditsBox = byId("codex-credits-container");
    const creditsVal = byId("codex-credits-value");
    if (creditsBox && creditsVal) {
      creditsVal.innerText = codexCreditsVisible
        ? Math.ceil(metrics.codexCredits).toLocaleString(
            environmentState?.locale || document.documentElement.lang || undefined,
          )
        : "...";
      creditsBox.style.display = codexCreditsVisible ? "block" : "none";
    }

    const resetBox = byId("codex-reset-credits-container");
    const resetCount = byId("codex-reset-credits-count");
    const resetExp = byId("codex-reset-credits-expirations");
    const resetLink = byId("codex-reset-credits-link");
    if (hasResetCredits && resetBox && resetCount && resetExp && resetLink) {
      const available = metrics.codexResetCredits ?? [];
      resetCount.innerText = `${metrics.codexResetCount ?? available.length}次`;
      resetExp.innerText = available
        .map((c, i) => `第${i + 1}次到期：${formatAbsoluteTime(c.expires_at) || "..."}`)
        .join("\n");
      resetLink.style.display = !available.length && metrics.codexResetCount > 0 ? "block" : "none";
      resetBox.style.display = "block";
    }
  }

  const ingestResetCredits = (rc) => {
    if (!rc || typeof rc !== "object") return;
    if (Number.isFinite(rc.available_count)) {
      metrics.codexResetCount = Math.max(0, Math.floor(rc.available_count));
    }
    if (Array.isArray(rc.credits)) {
      metrics.codexResetCredits = rc.credits.filter((c) => c?.status === "available");
    }
  };

  defineFeature({
    mount() {
      if (!isChatgptMode) return;
      const diffBtn = byId("difficulty");
      diffBtn?.addEventListener("click", () => {
        powRadix = powRadix === 10 ? 16 : 10;
        localStorage.setItem(POW_RADIX_KEY, String(powRadix));
        diffBtn.textContent = formatDifficulty();
      });
    },
  });

  const API_OBSERVERS = [
    {
      method: "POST",
      chatgptOnly: true,
      match: (p) =>
        p.includes("/backend-api/sentinel/chat-requirements/prepare") ||
        p.includes("/backend-anon/sentinel/chat-requirements/prepare"),
      onError() {
        metrics.powDifficulty = "...";
        renderMetrics();
      },
      handle(data) {
        if (typeof data?.persona === "string" && data.persona) metrics.persona = data.persona;
        metrics.powDifficulty = data?.proofofwork ? data.proofofwork.difficulty : "...";
        renderMetrics();
      },
    },
    {
      method: "GET",
      chatgptOnly: true,
      match: (p) => p.endsWith("/backend-api/me"),
      handle(data) {
        if (typeof data?.country !== "string" || !data.country.trim()) return;
        metrics.userRegion = [data.country.trim(), data.region?.trim?.()]
          .filter(Boolean)
          .join(" / ");
        renderMetrics();
      },
    },
    {
      method: "GET",
      chatgptOnly: true,
      match: (p) => /\/backend-api\/accounts\/check\/[^/?#]+/.test(p),
      handle(data) {
        const id = data?.account_ordering?.[0];
        const currency = ((id && data?.accounts?.[id]) || data?.accounts?.default)?.entitlement
          ?.billing_currency;
        if (typeof currency === "string" && currency.trim()) {
          metrics.billingCurrency = currency.trim().toUpperCase();
          renderMetrics();
        }
      },
    },
    {
      method: "GET",
      chatgptOnly: true,
      match: (p) => p.includes("/backend-api/memories"),
      handle(data) {
        if (typeof data?.memory_num_tokens === "number" && data?.memory_max_tokens > 0) {
          metrics.memoryUsed = data.memory_num_tokens;
          metrics.memoryMax = data.memory_max_tokens;
          renderMetrics();
        }
      },
    },
    {
      method: "POST",
      chatgptOnly: false,
      ignoreAbort: true,
      match: (p) => p.includes("/backend-api/conversation/init"),
      handle(data) {
        for (const item of data?.limits_progress ?? []) {
          if (FEATURE_LIMITS[item.feature_name]) {
            metrics.limits.set(item.feature_name, {
              remaining: item.remaining,
              resetAfter: item.reset_after,
            });
          }
        }
        renderMetrics();
      },
    },
    {
      method: "GET",
      chatgptOnly: false,
      match: (p) => /\/backend-api\/wham\/usage\/?$/.test(p),
      handle(data) {
        metrics.codexWindows = parseCodexWindows(data);
        const bal = data?.credits?.balance;
        metrics.codexCredits = Number(typeof bal === "string" ? bal.trim() : bal);
        ingestResetCredits(data?.rate_limit_reset_credits);
        renderMetrics();
      },
    },
    {
      method: "GET",
      chatgptOnly: false,
      match: (p) => /\/backend-api\/wham\/rate-limit-reset-credits\/?$/.test(p),
      handle(data) {
        ingestResetCredits(data);
        renderMetrics();
      },
    },
  ];

  if (isChatgptMode) {
    pageWindow.addEventListener("message", (event) => {
      const persona =
        event.origin === pageWindow.location.origin
          ? event.data?.result?.cachedChatReq?.persona
          : null;
      if (typeof persona === "string" && persona) {
        metrics.persona = persona;
        renderMetrics();
      }
    });
  }

  const observeResponse = async (resource, options, response) => {
    if (!response.ok) return;
    const path = new URL(resource?.url ?? resource, pageWindow.location.href).pathname;
    const method = (options?.method ?? resource?.method ?? "GET").toUpperCase();
    const rule = API_OBSERVERS.find(
      (item) => item.method === method && (!item.chatgptOnly || isChatgptMode) && item.match(path),
    );
    if (!rule) return;
    try {
      rule.handle(await response.clone().json());
    } catch (error) {
      const signal = options?.signal ?? resource?.signal;
      if (
        rule.ignoreAbort &&
        signal?.aborted &&
        (error === signal.reason || error?.name === "AbortError")
      )
        return;
      rule.onError?.();
      throw error;
    }
  };
  const originalFetch = pageWindow.fetch.bind(pageWindow);
  pageWindow.fetch = async function (resource, options) {
    const response = await originalFetch(resource, options);
    observeResponse(resource, options, response).catch((error) =>
      reportOperationFailure("读取响应信息", error),
    );
    return response;
  };

  let isPanelVisible = false;
  let iconPrimary = "#888";
  let iconSecondary = "#666";
  let panelHoverCheck = null;
  let activeTooltipTrigger = null;

  window.addEventListener("mousemove", (event) => panelHoverCheck?.(event), true);

  function setIconColors(primary, secondary) {
    iconPrimary = primary;
    iconSecondary = secondary;
    const gradient = document.querySelector("#gradient");
    if (gradient) {
      gradient.innerHTML = `<stop offset="0%" style="stop-color:${primary};stop-opacity:1" /><stop offset="100%" style="stop-color:${secondary};stop-opacity:1" />`;
    }
  }

  function setTooltip(trigger, text) {
    if (!trigger) return;
    trigger.dataset.tooltip = text;
    if (activeTooltipTrigger === trigger) {
      const box = byId("checker-next-tooltip-box");
      if (box) box.textContent = text;
    }
  }

  function renderInjectionStatus() {
    if (!isChatgptMode) return;
    const statusEl = byId("chatgpt-injection-status");
    const trigger = byId("chatgpt-module-injection-tooltip");
    if (!statusEl) return;

    const items = Object.values(getActiveItems(getPage()))
      .filter(Boolean)
      .map((item) => `• ${item}`)
      .join("\n");
    const errors = [
      ...(injectionFailure ? [injectionFailure] : []),
      ...(moduleState?.errors ?? []),
    ];
    const loading = Boolean(moduleState?.loading);
    const pending = moduleState?.pending ?? ["原生路由入口"];
    const unseen = moduleState?.unseen ?? [];
    const refreshList = moduleState?.refresh ?? [];
    const enabled = moduleInjection.get();
    const refreshNote =
      enabled !== injectionStarted
        ? enabled
          ? `刷新页面后启用模块注入：\n${items}`
          : "刷新页面后关闭模块注入。"
        : refreshList.length
          ? `刷新页面后启用：\n${refreshList.map((item) => `• ${item}`).join("\n")}`
          : null;

    let [label, color] = ["未完成", "#bbbbbb"];
    if (errors.length) [label, color] = ["注入失败", "#ff6b6b"];
    else if (refreshNote) [label, color] = ["刷新生效", "#ffd700"];
    else if (!enabled) [label, color] = ["注入关闭", "#bbbbbb"];
    else if (loading) [label, color] = ["加载中", "#bbbbbb"];
    else if (moduleState?.delivered && !pending.length)
      [label, color] = [unseen.length ? "已就绪" : "注入成功", "#98fb98"];

    const notes = [...errors];
    if (refreshNote) notes.push(refreshNote);
    if (label === "注入关闭") notes.push("模块注入已关闭。");
    if (injectionStarted) {
      if (loading) notes.push("正在加载页面模块。");
      if (pending.length) notes.push(`待接入：\n${pending.map((p) => `• ${p}`).join("\n")}`);
      if (unseen.length) notes.push(`待组件匹配：\n${unseen.map((p) => `• ${p}`).join("\n")}`);
      if (label === "注入成功") notes.push(`当前页面已注入：\n${items}`);
    }
    statusEl.innerText = label;
    statusEl.style.color = color;
    setTooltip(trigger, notes.join("\n\n"));
  }

  const PANEL_CSS = `
    #checker-next-displayBox {
      position: fixed; top: 50%; right: 20px; width: 248px; padding: 0; height: auto;
      max-height: calc(100vh - 20px); overflow-x: hidden; overflow-y: auto; scrollbar-width: thin;
      background-color: rgba(0, 0, 0, 0.7); color: #fff; font-size: 14px; border-radius: 8px;
      box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3); z-index: 10000; pointer-events: none; opacity: 0;
      transform: translateY(-50%) translateX(4px) scale(0.98);
      transition: height 0.2s ease, opacity 0.06s ease-out, transform 0.06s ease-out;
    }
    #checker-next-displayBox[data-open="true"] {
      opacity: 1; transform: translateY(-50%) translateX(0) scale(1); pointer-events: auto;
    }
    #checker-next-collapsed-indicator {
      position: fixed; top: 50%; right: 28px; transform: translateY(-50%); width: 32px;
      height: 32px; border-radius: 50%; cursor: pointer; z-index: 10000; padding: 4px;
      display: flex; align-items: center; justify-content: center; transition: all 0.3s ease;
    }
    #checker-next-tooltip-box {
      position: fixed; background-color: rgba(0, 0, 0, 0.8); color: #fff; padding: 8px 12px;
      border-radius: 5px; font-size: 12px; z-index: 10001; width: 240px;
      line-height: 1.4; white-space: pre-line; pointer-events: none;
    }
    #checker-next-tooltip-box:empty { display: none; }
    #checker-next-displayBox[data-mode="codex"] :is(
      #pow-section, #chatgpt-runtime-model-section, #deep-research-section,
      #file-upload-section, #paste-text-to-file-section, #image-gen-section, #features-section
    ) { display: none !important; }
    #checker-next-displayBox[data-mode="codex"] #codex-section,
    #checker-next-displayBox[data-mode="chatgpt"] #features-section {
      display: block !important; margin-top: 0 !important;
    }
    #checker-next-displayBox[data-mode="chatgpt"] #codex-section { display: block !important; }
    #checker-next-displayBox[data-mode="chatgpt"] .codex-section-title { margin-bottom: 2px !important; }
    #difficulty { border: 0; padding: 0; background: none; color: inherit; font: inherit; cursor: pointer; }
    #chatgpt-runtime-model-grid { display: grid; grid-template-columns: 44px minmax(0, 1fr); gap: 4px; align-items: center; }
    #chatgpt-runtime-error { margin-top: 4px; font-size: 11px; color: #ff6b6b; overflow-wrap: anywhere; }
    .codex-window-head { display: flex; justify-content: space-between; align-items: center; margin-right: 4px; }
    .codex-window-track { margin: 4px 0; width: 100%; height: 8px; background: #555; border-radius: 4px; }
    .codex-window-progress-bar { height: 100%; width: 0%; background: #C26FFD; border-radius: 4px; }
    #codex-section a { color: #8ab4f8; text-decoration: none; }
    #codex-section a:hover { text-decoration: underline; }
    .checker-next-section { margin-top: 10px; }
    .checker-next-title { margin-bottom: 2px; }
    .checker-next-row { display: flex; align-items: center; justify-content: space-between; }
    .checker-next-help {
      cursor: pointer; color: #fff; font-size: 12px; display: inline-block; width: 14px;
      height: 14px; line-height: 14px; text-align: center; border-radius: 50%;
      border: 1px solid #fff; margin-left: 3px;
    }
    .checker-next-select, #chatgpt-runtime-model-section select {
      box-sizing: border-box; background-color: #333; color: #fff; border: 0; border-radius: 4px;
      padding: 4px 8px; font-size: 11px; cursor: pointer; outline: none; line-height: 1em;
    }
    #chatgpt-runtime-model-section select { width: 100%; }
    .checker-next-switch {
      position: relative; display: inline-block; width: 28px; height: 16px;
      cursor: pointer; flex-shrink: 0;
    }
    .checker-next-switch input { opacity: 0; width: 0; height: 0; }
    .checker-next-slider {
      position: absolute; inset: 0; background-color: #555; transition: 0.3s; border-radius: 16px;
    }
    .checker-next-slider::before {
      content: ""; position: absolute; height: 10px; width: 10px; left: 3px; bottom: 3px;
      background-color: #fff; transition: 0.3s; border-radius: 50%;
    }
    .checker-next-switch input:checked + .checker-next-slider { background-color: #4caf50; }
    .checker-next-switch input:checked + .checker-next-slider::before { transform: translateX(12px); }
    .checker-next-switch input:disabled + .checker-next-slider { cursor: not-allowed; opacity: 0.6; }
    .checker-next-footer {
      margin-top: 12px; padding-top: 8px; border-top: 0.5px solid rgba(255, 255, 255, 0.15);
      font-size: 10px; color: rgba(255, 255, 255, 0.5); text-align: center; letter-spacing: 0.3px;
    }
    .checker-next-footer a { color: inherit; text-decoration: none; }`;

  const STATIC_TOOLTIPS = {
    "difficulty-tooltip":
      "这个数值越大，相当于 ChatGPT 认为你的 IP 风险越低。点击数值切换十六进制与十进制。",
    "codex-tooltip":
      "首次使用后开始计时，通用额度用于 Codex、Work 等，ChatPass 额度用于授权其他应用使用。",
    "codex-credits-tooltip": "单独购买的积分，可用于 Codex 任务。",
    "features-tooltip": "刷新页面生效。",
    "chatgpt-runtime-model-tooltip": "乱改会触发风控。",
  };

  function mountPanel() {
    if (!document.body) {
      requestAnimationFrame(mountPanel);
      return;
    }
    if (byId("checker-next-displayBox")) return;
    byId("checker-next-collapsed-indicator")?.remove();
    byId("checker-next-tooltip-box")?.remove();

    const displayBox = document.createElement("div");
    displayBox.id = "checker-next-displayBox";
    displayBox.dataset.mode = currentPageMode;
    const version = typeof GM_info === "object" ? (GM_info?.script?.version ?? "") : "";
    const ui = {
      help: (id, style = "") =>
        `<span id="${id}" class="checker-next-help"${style ? ` style="${style}"` : ""}>?</span>`,
      toggleSwitch: (id) =>
        `<label class="checker-next-switch"><input type="checkbox" id="${id}-toggle"><span id="${id}-slider" class="checker-next-slider"></span></label>`,
      setTooltip,
    };
    const quotaHtml = Object.values(FEATURE_LIMITS)
      .map(
        ([id, title]) =>
          `<div id="${id}-section" class="checker-next-section" style="display:none"><div class="checker-next-section checker-next-title"><strong>${title}</strong></div>剩余次数：<span id="${id}-usage">...</span><br>重置时间：<span id="${id}-reset-time">...</span></div>`,
      )
      .join("");

    const wrapper = document.createElement("div");
    wrapper.style.padding = "10px";
    wrapper.innerHTML = `
      <style>${PANEL_CSS}</style>
      <div id="pow-section">
        <div class="checker-next-title"><strong>ChatGPT</strong></div>
        PoW难度：<button type="button" id="difficulty" aria-describedby="checker-next-tooltip-box">...</button><span id="difficulty-level" style="margin-left:3px"></span>${ui.help("difficulty-tooltip")}<br>
        <span id="persona-container" style="display:block">用户类型：<span id="persona">...</span></span>
        <span id="user-region-container" style="display:block">用户地区：<span id="user-region">...</span></span>
        <span id="locale-info-container" style="display:block">时区语言：<span id="locale-info">...</span></span>
      </div>
      <div id="chatgpt-runtime-model-section" class="checker-next-section">
        <div style="margin-bottom:4px;"><strong>模型</strong>${ui.help("chatgpt-runtime-model-tooltip")}</div>
        <div id="chatgpt-runtime-model-grid">
          <label for="chatgpt-runtime-origin">模式</label>
          <select id="chatgpt-runtime-origin"><option value="chat">Chat</option><option value="work">Work</option><option value="dot" hidden>Dot</option></select>
          <label for="chatgpt-runtime-model">模型</label>
          <select id="chatgpt-runtime-model"><option value="" disabled selected>读取中…</option><option value="${CUSTOM_OPTION}">自定义…</option></select>
          <label for="chatgpt-runtime-thinking">思考</label>
          <select id="chatgpt-runtime-thinking"><option value="" disabled selected>读取中…</option><option value="${CUSTOM_OPTION}">自定义…</option></select>
        </div>
        <div id="chatgpt-runtime-error" hidden></div>
      </div>${quotaHtml}
      <div id="memory-section" class="checker-next-section" style="display:none">
        <div class="checker-next-section checker-next-title"><strong>模型记忆</strong></div>
        记忆容量：<span id="memory-usage">...</span>
      </div>
      <div id="codex-section" class="checker-next-section" style="display:none">
        <div class="codex-section-title" style="margin-bottom:8px;"><strong>Codex</strong>${ui.help("codex-tooltip")}</div>
        <div id="codex-windows-container"></div>
        <div id="codex-credits-container" class="checker-next-section" style="display:none;">
          <div class="checker-next-title"><strong>积分</strong>${ui.help("codex-credits-tooltip")}</div>
          剩余积分：<span id="codex-credits-value">...</span>
        </div>
        <div id="codex-reset-credits-container" class="checker-next-section" style="display:none;">
          <div class="checker-next-title"><strong>重置机会</strong></div>
          可用次数：<span id="codex-reset-credits-count">...</span>
          <div id="codex-reset-credits-expirations" style="margin-top:2px;white-space:pre-line;"></div>
          <a id="codex-reset-credits-link" href="${isCodexMode ? "/#settings/Usage" : "#settings/Usage"}" style="display:none;margin-top:2px;">查看到期时间</a>
        </div>
      </div>
      <div id="features-section" class="checker-next-section" style="display:none">
        <div class="checker-next-section checker-next-title"><strong>功能</strong>${ui.help("features-tooltip")}</div>
        ${featureUnits.map((u) => u.row?.html(ui) ?? "").join("")}
      </div>
      <div class="checker-next-footer">
        <a href="https://github.com/zetaloop/chatgpt-checker-next" target="_blank">ChatGPT Checker Next</a>${version ? ` <a href="https://github.com/zetaloop/chatgpt-checker-next/raw/refs/heads/main/chatgpt-checker-next.user.js" target="_blank">v${version}</a>` : ""}
      </div>`;
    displayBox.appendChild(wrapper);
    document.body.appendChild(displayBox);

    let initialized = false;
    new ResizeObserver(() => {
      if (initialized) displayBox.style.height = `${wrapper.offsetHeight}px`;
    }).observe(wrapper);

    const indicator = document.createElement("div");
    indicator.id = "checker-next-collapsed-indicator";
    indicator.style.opacity = isPanelVisible ? "0" : "1";
    indicator.innerHTML = `<svg id="status-icon" width="32" height="32" viewBox="0 0 64 64" style="transition:all 0.3s ease;"><defs><linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" style="stop-color:${iconPrimary};stop-opacity:1" /><stop offset="100%" style="stop-color:${iconSecondary};stop-opacity:1" /></linearGradient><filter id="glow"><feGaussianBlur stdDeviation="2" result="coloredBlur"/><feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g id="icon-group" filter="url(#glow)"><circle cx="32" cy="32" r="28" fill="url(#gradient)" stroke="#fff" stroke-width="2"/><circle cx="32" cy="32" r="20" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="100"><animateTransform attributeName="transform" attributeType="XML" type="rotate" from="0 32 32" to="360 32 32" dur="8s" repeatCount="indefinite"/></circle><circle cx="32" cy="32" r="12" fill="none" stroke="#fff" stroke-width="2"><animate attributeName="r" values="12;14;12" dur="2s" repeatCount="indefinite"/></circle><circle id="center-dot" cx="32" cy="32" r="4" fill="#fff"><animate attributeName="r" values="4;6;4" dur="2s" repeatCount="indefinite"/></circle></g></svg>`;
    document.body.appendChild(indicator);

    const tooltipBox = document.createElement("div");
    tooltipBox.id = "checker-next-tooltip-box";
    document.body.appendChild(tooltipBox);

    const hideTooltip = () => {
      activeTooltipTrigger = null;
      tooltipBox.textContent = "";
    };
    const showPanel = () => {
      displayBox.style.transition = "none";
      displayBox.style.height = `${wrapper.offsetHeight}px`;
      void displayBox.offsetHeight;
      displayBox.style.transition = "";
      displayBox.dataset.open = "true";
      initialized = true;
      isPanelVisible = true;
      indicator.style.opacity = "0";
      for (const unit of featureUnits) unit.onPanelOpen?.();
    };
    const hidePanel = () => {
      hideTooltip();
      delete displayBox.dataset.open;
      initialized = false;
      isPanelVisible = false;
      indicator.style.opacity = "1";
    };
    if (isPanelVisible) showPanel();

    const inRect = (x, y, r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    const isEditingSelect = () =>
      document.activeElement instanceof HTMLSelectElement &&
      displayBox.contains(document.activeElement);
    panelHoverCheck = (e) => {
      const overInd = inRect(e.clientX, e.clientY, indicator.getBoundingClientRect());
      const overBox = inRect(e.clientX, e.clientY, displayBox.getBoundingClientRect());
      if (overInd && !isPanelVisible) showPanel();
      else if (!overInd && !overBox && isPanelVisible && !isEditingSelect()) hidePanel();
    };

    indicator.addEventListener("mouseenter", () => {
      if (!isPanelVisible) showPanel();
    });
    displayBox.addEventListener("mouseleave", () => {
      if (!isEditingSelect()) hidePanel();
    });
    displayBox.addEventListener("mouseover", (e) => {
      const trigger = e.target instanceof Element ? e.target.closest("[data-tooltip]") : null;
      if (!trigger || !displayBox.contains(trigger) || activeTooltipTrigger === trigger) return;
      activeTooltipTrigger = trigger;
      tooltipBox.textContent = trigger.dataset.tooltip;
      tooltipBox.style.left = `${e.clientX - 250 < 10 ? e.clientX + 20 : e.clientX - 250}px`;
      tooltipBox.style.top = `${e.clientY - 40}px`;
    });
    displayBox.addEventListener("mouseout", (e) => {
      if (
        activeTooltipTrigger &&
        (!(e.relatedTarget instanceof Node) || !activeTooltipTrigger.contains(e.relatedTarget))
      ) {
        hideTooltip();
      }
    });
    displayBox.addEventListener("change", (e) => {
      if (e.target instanceof HTMLSelectElement) e.target.blur();
    });
    displayBox.addEventListener(
      "wheel",
      (e) => {
        if (displayBox.scrollHeight <= displayBox.clientHeight) return;
        displayBox.scrollTop += e.deltaY;
        e.preventDefault();
        e.stopPropagation();
      },
      { passive: false },
    );

    for (const [id, text] of Object.entries(STATIC_TOOLTIPS)) {
      setTooltip(byId(id), text);
    }
    for (const unit of featureUnits) {
      unit.row?.bind(ui);
      unit.mount?.();
    }
    renderInjectionStatus();
    renderMetrics();
  }

  mountPanel();
  const domGuard = new MutationObserver(() => {
    if (!byId("checker-next-displayBox")) mountPanel();
  });
  (function observeBody() {
    if (!document.body) requestAnimationFrame(observeBody);
    else domGuard.observe(document.body, { childList: true, subtree: true });
  })();
})();
