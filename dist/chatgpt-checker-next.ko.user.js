// ==UserScript==
// @name         ChatGPT Checker Next (한국어)
// @namespace    https://github.com/hypn4/chatgpt-checker-next
// @homepage     https://github.com/hypn4/chatgpt-checker-next
// @author       zetaloop, hypn4 (한국어 현지화)
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI+PHBhdGggZmlsbD0iIzJjM2U1MCIgZD0iTTMyIDJDMTUuNDMyIDIgMiAxNS40MzIgMiAzMnMxMy40MzIgMzAgMzAgMzAgMzAtMTMuNDMyIDMwLTMwUzQ4LjU2OCAyIDMyIDJ6bTAgNTRjLTEzLjIzMyAwLTI0LTEwLjc2Ny0yNC0yNFMxOC43NjcgOCAzMiA4czI0IDEwLjc2NyAyNCAyNFM0NS4yMzMgNTYgMzIgNTZ6Ii8+PHBhdGggZmlsbD0iIzNkYzJmZiIgZD0iTTMyIDEyYy0xMS4wNDYgMC0yMCA4Ljk1NC0yMCAyMHM4Ljk1NCAyMCAyMCAyMCAyMC04Ljk1NCAyMC0yMFM0My4wNDYgMTIgMzIgMTJ6bTAgMzZjLTguODM3IDAtMTYtNy4xNjMtMTYtMTZzNy4xNjMtMTYgMTYtMTYgMTYgNy4xNjMgMTYgMTZTNDAuODM3IDQ4IDMyIDQ4eiIvPjxwYXRoIGZpbGw9IiMwMGZmN2YiIGQ9Ik0zMiAyMGMtNi42MjcgMC0xMiA1LjM3My0xMiAxMnM1LjM3MyAxMiAxMiAxMiAxMi01LjM3MyAxMi0xMlMzOC42MjcgMjAgMzIgMjB6bTAgMjBjLTQuNDE4IDAtOC0zLjU4Mi04LThzMy41ODItOCA4LTggOCAzLjU4MiA4IDgtMy41ODIgOC04IDh6Ii8+PGNpcmNsZSBmaWxsPSIjZmZmIiBjeD0iMzIiIGN5PSIzMiIgcj0iNCIvPjwvc3ZnPg==
// @version      6.1.1.1
// @description  ChatGPT와 Codex의 계정, 사용량 및 서비스 정보를 확인합니다.
// @match        *://chatgpt.com/*
// @grant        GM_addElement
// @grant        unsafeWindow
// @sandbox      raw
// @run-at       document-start
// @noframes
// @downloadURL  https://github.com/hypn4/chatgpt-checker-next/raw/refs/heads/main/dist/chatgpt-checker-next.ko.user.js
// @updateURL    https://github.com/hypn4/chatgpt-checker-next/raw/refs/heads/main/dist/chatgpt-checker-next.ko.user.js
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
  const NOT_STARTED_BADGE = "<span style=\"color:#9ca3af\"> (시작 전)</span>";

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
    assistantActionsCtx: createLazyContext(),
    messageInfo: null,
    useAssistantCopy: null,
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
      use: () =>
        native.useSyncExternalStore(
          signal.subscribe,
          signal.get,
          spec.getServerSnapshot ?? signal.get,
        ),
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
    enabledEntries = new Set(
      entries.filter((e) => !e.use || pages.some(([page, items]) => e.use(items, page))),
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
    reportFailure(`모듈 주입 실패: ${error}`);
    renderInjectionStatus();
  }

  const reportOperationFailure = (operation, error) =>
    console.error(`[CheckerNext] ${operation} 실패:`, error);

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
    if (items.length !== 1) throw new Error(`${label}에서 일치한 결과: ${items.length} 개`);
    return items[0];
  };

  const singleRef = (source, pattern, label) =>
    single([...new Set(Array.from(source.matchAll(pattern), (m) => m[1]))], label);

  const directCalls = (source) => source.replace(/\(0,([\w$]+\.[\w$]+)\)(?=\()/g, "$1");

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
    const pattern = new RegExp(
      `(?<![\\w$.])${RegExp.escape(ns)}=(?:\\((?:[\\w$]+\\("[^"]+"\\),)+)?[\\w$]+\\("([^"]+)"\\)`,
      "g",
    );
    return [singleRef(source, pattern, label), key];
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

  const read = (label, predicate, onExports, options) =>
    hook(label, predicate, onExports, { ...options, readOnly: true });

  const bind = (name, label, predicate, select, options = {}) =>
    read(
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
    const functions = {};
    for (const [name, select] of Object.entries(selectors)) {
      functions[name] = findExport(exports, name, matchFunction(select))[1];
    }
    Object.assign(native, functions);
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
    for (const [matchComponent, createWrapper] of pairs) {
      entry.rules.push({ matchComponent, createWrapper, wrappers: new WeakMap() });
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
      if (!entry.rules || entry.multi || !isEntryEnabled(entry)) continue;
      for (const rule of entry.rules) {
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
        reportOperationFailure("네이티브 상태 읽기", error);
      }
      return result;
    };

  const observeComponent = (fn, Observer) => (props) =>
    el(native.Fragment, null, el(fn, props), guard(el(Observer, props)));

  let watchedEnvNode;
  let stopWatchingEnv;
  const watchEnvironment = () => {
    const scope = shared.appScope;
    if (!scope || !native.intl || watchedEnvNode === scope.node) return;
    stopWatchingEnv?.();
    try {
      stopWatchingEnv = scope.watch((current) => {
        try {
          const intl = current.get(native.intl);
          if (!intl) return;
          const timeZone = intl
            .formatDateToParts(Date.now(), { timeZoneName: "short" })
            .find((p) => p.type === "timeZoneName")?.value;
          environmentState = { timeZone: timeZone ?? null, locale: intl.locale ?? null };
          renderMetrics();
        } catch (error) {
          reportOperationFailure("지역 및 시간대 읽기", error);
        }
      });
      watchedEnvNode = scope.node;
    } catch (error) {
      reportOperationFailure("지역 및 시간대 변경 구독", error);
    }
  };

  const registerNative = (values) => {
    Object.assign(native, values);
    if (values.Component && !native.ErrorBoundary) {
      native.ErrorBoundary = class extends values.Component {
        state = { failed: false };
        static getDerivedStateFromError = () => ({ failed: true });
        componentDidCatch(error) {
          reportOperationFailure("확장 컴포넌트 렌더링", error);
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
  const isTurnView = (s) => s.includes("favoriteSourceMessageIds:") && s.includes(".messageIds");
  const userMessageModule = (s) => s.includes("copyContentRef:") && isUserMessage(s);

  hook(
    "국제화 상태 모듈",
    (s) => s.includes('locale:"en",messages:{}') && !s.includes(".formatMessage"),
    (exportsObject) =>
      registerNative({
        intl: findExport(
          exportsObject,
          "국제화 상태 인터페이스",
          (v) => v?.scope?.__scopeBrand === "AppScope",
        )[1],
      }),
    { provides: ["intl"] },
  );

  hook(
    "React 모듈",
    (s) => s.includes(".useSyncExternalStore=") && s.includes(".createElement="),
    registerNative,
  );

  const readsScope = (s) => s.includes(".chain=") && s.includes(".value=");
  wrap(
    "상태 스코프 모듈",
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
          scope.value.entrypoint === "home" &&
          native.routeScope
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
    const label = JSON.stringify(brand);
    bind(
      name,
      brand,
      (s) => s.includes(label),
      (v) => v?.__scopeBrand === brand,
      { raw: true },
    );
  }

  bind(
    "useValue",
    "상태 구독 모듈",
    (s) => s.includes(".createSubscriberStore(") && s.includes(".useSyncExternalStore)"),
    (_, fn) => fn.length === 3,
    {
      use: (items, page) =>
        page === "dot"
          ? items.model
          : page === "chat" && (items.info || items.approval || items.links),
    },
  );

  const turnState = (s) => s.includes('"branch"') && s.includes(".renderedTurns");
  const branchState = read(
    "대화 분기 상태",
    turnState,
    (exports, source) => {
      const branch = singleRef(source, /([\w$]+)=[\w$]+\("branch"[,)]/g, "전체 분기");
      native.turns = findExportBySymbol(exports, parseExports(source), branch, "전체 분기 내보내기");
    },
    { page: "chat", use: (items) => !items.details && items.copy, provides: ["turns"] },
  );

  for (const [name, field, use] of [
    ["currentNode", "current_node", (items) => items.details && items.copy],
    ["mapping", "mapping", (items) => items.raw || items.details || items.info],
  ]) {
    read(
      `대화 상태 ${field}`,
      turnState,
      (_, source) => {
        const value = singleRef(source, new RegExp(`${field}:([\\w$]+)`, "g"), field);
        const selector = new RegExp(
          `(?<![\\w$.])${RegExp.escape(value)}=[\\w$]+\\(([\\w$]+\\.[\\w$]+),`,
          "g",
        );
        bindModuleRef(name, imported(source, singleRef(source, selector, field), field));
      },
      { page: "chat", use, provides: [name] },
    );
  }

  read(
    "대화 응답 상태",
    turnState,
    (_, source) => {
      const status = singleRef(
        directCalls(source),
        /isStreaming:[\w$.]+\([\w$]+\(([\w$]+\.[\w$]+),/g,
        "응답 상태",
      );
      bindModuleRef("status", imported(source, status, "응답 상태 가져오기"));
    },
    { page: "chat", use: (items) => items.approval, provides: ["status"] },
  );

  read(
    "대화 ID 모듈",
    (s) => s.includes("serverConversationIds:") && s.includes('"missing_last_completion"'),
    (exportsObject, source) => {
      const [, sym] = single(
        [
          ...source.matchAll(
            /serverConversationIds:[\w$]+\}=[\w$]+[\s\S]*?let [\w$]+=[\w$]+\(([\w$]+),[\w$]+\);return/g,
          ),
        ],
        "대화 ID 선택기",
      );
      native.serverId = findExportBySymbol(
        exportsObject,
        parseExports(source),
        sym,
        "serverId 네이티브 내보내기",
      );
    },
    {
      page: "chat",
      use: (items) => items.model || items.links,
      provides: ["serverId"],
    },
  );

  const dotRoom = registerEntry({
    label: "Dot 메시지 진입점",
    predicate: (s) => s.includes(".DotConversationRoute") && s.includes("MessagingRoomView"),
    page: "dot",
    lazy: "MessagingRoomView",
  });

  function installModuleInjection() {
    injectionStarted = true;
    const prototype = pageWindow.Function.prototype;
    const original = prototype.call;

    const install = (require) => {
      if (typeof require.ir !== "function") throw new Error("네이티브 모듈 로딩 인터페이스를 찾을 수 없음");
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

      const needsBinding = (entry) => entry.onExports || entry.imports || entry.lazy;
      const needsFactory = (entry) => entry.rules || needsBinding(entry);
      const inspect = () => {
        const ids =
          router?.state.matches.map(({ route }) => route.id) ??
          (routeModules ? Object.keys(routeModules) : []);
        if (!ids.length) {
          return {
            delivered: false,
            pending: ["네이티브 라우트 진입점"],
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
        if (pending.length)
          return { delivered: false, pending, loading: pendingLoads > 0, errors: [], refresh: [] };
        const errors = [];
        const refresh = [];
        const unseen = [];
        for (const entry of activeEntries) {
          if (entry.after && !entry.after.applied) continue;
          const feature = entry.use?.(items, page);
          const prefix = feature ? `${feature}：` : "";
          if (entry.error) errors.push(prefix + entry.error);
          else if (entry.id === undefined) errors.push(`${prefix}${entry.label}에서 일치하는 결과 0개`);
          else if (entry.needsRefresh) refresh.push(feature || entry.label);
          else if (entry.loadError)
            pending.push(`${entry.label}（라우트 리소스 로드 실패: ${entry.loadError}）`);
          else if ((needsBinding(entry) && !entry.applied) || entry.pendingImports)
            pending.push(prefix + entry.label);
          else if (entry.rules?.some((rule) => !rule.seen)) unseen.push(prefix + entry.label);
        }
        return {
          delivered: true,
          pending,
          loading: activeEntries.some((e) => e.loading),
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
        for (const error of moduleState.errors) reportFailure(`모듈 주입 실패: ${error}`);
        renderInjectionStatus();
      }

      const failed = (entry, error) => {
        entry.error = `${entry.label} 연결 실패: ${error}`;
        schedule();
      };

      const applyExports = (entry, exports, source) => {
        if (!entry.onExports || entry.error) return;
        try {
          entry.onExports(exports, source);
          entry.applied = true;
        } catch (error) {
          failed(entry, error);
        }
      };

      const observeLoader = (entry, component) => {
        const prefetch = (...args) => {
          const promise = component.prefetch(...args);
          entry.loadError = undefined;
          entry.loading = true;
          schedule();
          // 原生 prefetch 会吸收加载异常，完成后由组件自身确认结果。
          const settle = () => {
            entry.loading = false;
            entry.applied = component.isLoaded();
            entry.error = entry.applied ? undefined : `${entry.label} 로드 실패`;
            schedule();
          };
          promise.then(settle, settle);
          return promise;
        };
        return new Proxy(component, {
          get: (target, key, receiver) =>
            key === "prefetch" ? prefetch : Reflect.get(target, key, receiver),
        });
      };

      const createRecordRequire = (record, active, source) => {
        const loader = active.find((entry) => entry.lazy);
        const imports = new Map();
        for (const entry of active) {
          if (!entry.imports) continue;
          try {
            const changes = entry.imports(source);
            entry.pendingImports = changes.length;
            for (const [ref, descriptor] of changes) {
              const [id, key] = Array.isArray(ref) ? ref : imported(source, ref, entry.label);
              if (id === undefined) throw new Error("의존 모듈을 찾을 수 없음");
              const list = imports.get(id) ?? [];
              imports.set(id, list);
              list.push({ key, descriptor, entry });
            }
          } catch (error) {
            failed(entry, error);
          }
        }
        const views = new Map();
        const loadChunk = (...args) => {
          const promise = require.e(...args);
          promise.catch((error) => {
            reportOperationFailure("라우트 리소스 로드", error);
            if (!loader.applied && !loader.loading) {
              loader.loadError = error;
              schedule();
            }
          });
          return promise;
        };
        return new Proxy(configurableRequire, {
          get: (target, key, receiver) =>
            loader && key === "e" ? loadChunk : Reflect.get(target, key, receiver),
          apply(target, receiver, args) {
            const ns = Reflect.apply(target, receiver, args);
            const id = args[0];
            if (views.has(id)) return views.get(id);
            const rules = record.componentHooks && isElementFactoryHost(ns);
            const component = loader && ns?.[loader.lazy];
            if (!rules && !component && !imports.has(id)) return ns;
            const view = Object.create(ns);
            if (component) defineValue(view, loader.lazy, observeLoader(loader, component));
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
                const keys =
                  typeof key === "function"
                    ? findExport(ns, entry.label, matchFunction(key))[0]
                    : [key];
                for (const name of keys) {
                  if (!Object.hasOwn(ns, name)) throw new Error(`네이티브 내보내기를 찾을 수 없음: ${name}`);
                  Object.defineProperty(view, name, descriptor(ns[name]));
                }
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
            record.componentHooks || active.some((e) => e.imports || e.lazy)
              ? createRecordRequire(record, active, source)
              : configurableRequire;
          const result = record.factory.call(this, module, exports, req);
          if (record.componentHooks) {
            for (const [key, val] of readExports(module.exports)) {
              if (isComponentLike(val))
                defineGetter(module.exports, key, () => resolveRecordComponent(record, val));
            }
          }
          for (const entry of active) applyExports(entry, module.exports, source);
          schedule();
          return result;
        };
        return record.wrapped;
      };

      const multiError = (entry) => `${entry.label} 연결 실패: Error: ${entry.label}에서 여러 모듈이 일치함`;

      const predicates = [...new Set(entries.map((entry) => entry.predicate))];
      const discover = (id, factory) => {
        if (registry.get(id)?.factory === factory) return rawModules[id];
        const source = factory.toString();
        const matches = predicates.filter((predicate) => predicate(source));
        if (!matches.length) return factory;
        const matched = entries.filter((entry) => matches.includes(entry.predicate));
        const record = { factory, entries: matched, components: new WeakMap(), schedule };
        registry.set(id, record);
        let needsIntercept = false;
        for (const entry of matched) {
          if (entry.id === undefined) entry.id = id;
          // JSX 调用方可以有多个，组件包装按实际函数复用。
          else if (entry.id !== id && (!entry.rules || needsBinding(entry))) {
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
        const previous = enabledEntries;
        syncEnabledEntries();
        for (const entry of entries) entry.needsRefresh = false;
        for (const [id, record] of registry) {
          if (record.entries.some((e) => e.rules && previous.has(e) !== isEntryEnabled(e))) {
            record.components = new WeakMap();
          }
          const cached = Object.hasOwn(require.c, id);
          let enabled = false;
          for (const entry of record.entries) {
            const active = isEntryEnabled(entry) && needsFactory(entry);
            if (active && entry.multi) entry.error = multiError(entry);
            if (!active || entry.multi) continue;
            enabled = true;
            if (cached && entry.readOnly && !entry.applied)
              applyExports(entry, require.c[id].exports, record.factory.toString());
            entry.needsRefresh ||=
              cached && !entry.lazy && (entry.rules ? !record.componentHooks : !entry.applied);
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
            reportInjectionFailure(`네이티브 진입점 연결 실패: ${name}：${error}`);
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
    tooltip: "ChatGPT 모듈 패치를 확인하는 중입니다.",
    renderHtml: (ui) => `
      <div id="chatgpt-module-injection-container" class="checker-next-row">
        <span>모듈 주입: <span id="chatgpt-injection-status" style="color:#bbbbbb;">확인 중</span>${ui.help("chatgpt-module-injection-tooltip")}</span>
        ${ui.toggleSwitch("chatgpt-module-injection")}
      </div>`,
  });

  {
    const { location } = pageWindow;
    const origins = new Map();
    const customModels = new Map();
    const controls = new Set();
    let scheduled = false;

    const activeControl = () =>
      [...controls].findLast(
        (c) =>
          c.active &&
          c.route.pathname === location.pathname &&
          (c.route.search ?? "") === location.search,
      );

    const getModelSelects = () => {
      const origin = byId("chatgpt-runtime-origin");
      const model = byId("chatgpt-runtime-model");
      const thinking = byId("chatgpt-runtime-thinking");
      return origin instanceof HTMLSelectElement &&
        model instanceof HTMLSelectElement &&
        thinking instanceof HTMLSelectElement
        ? { origin, model, thinking }
        : null;
    };

    const readView = () => {
      const active = activeControl();
      const isDot = active?.kind === "dot";
      const selected = active?.selectedModel;
      return {
        active,
        isDot,
        origin: isDot ? "dot" : active?.isWorkConversation ? "work" : "chat",
        available: Boolean(
          active && !active.loading && (isDot || (selected?.slug && active.onModelChange)),
        ),
        loading: active?.loading ?? true,
        model: selected?.slug?.trim() || "",
        thinking: typeof selected?.thinkingEffort === "string" ? selected.thinkingEffort : "",
        models: active?.models ?? [],
        error: active?.error ?? active?.sourceError ?? "",
      };
    };

    const fillSelect = (select, val, head, pairs) => {
      const opts = head ? [head] : [];
      for (const [v, text] of pairs) opts.push(createOption(v, text));
      if (val && !pairs.some(([v]) => v === val)) opts.push(createOption(val));
      opts.push(createOption(CUSTOM_OPTION, "사용자 지정…"));
      select.replaceChildren(...opts);
      select.value = val;
    };

    const renderModelOptions = (selects, nextModel, nextThinking, view = readView()) => {
      const keep = (val, sel) =>
        typeof val === "string" ? val : sel.value === CUSTOM_OPTION ? "" : sel.value;
      const modelVal = keep(nextModel, selects.model);
      const thinkingVal = keep(nextThinking, selects.thinking);
      const models = selects.origin.value === view.origin ? view.models : [];
      const placeholder = view.loading ? "불러오는 중…" : view.isDot ? "Dot 기본값" : "기본값";

      fillSelect(
        selects.model,
        modelVal,
        modelVal ? null : createOption("", placeholder, true),
        models.map((m) => [m.slug, m.title === m.slug ? m.slug : `${m.slug}（${m.title}）`]),
      );
      const efforts = [
        ...new Set(
          models.find((m) => m.slug === modelVal)?.thinkingEfforts ??
            (view.isDot && !modelVal ? models.flatMap((m) => m.thinkingEfforts) : []),
        ),
      ].map(String);
      fillSelect(
        selects.thinking,
        thinkingVal,
        createOption("", view.available ? "지정 안 함" : placeholder, !view.available),
        efforts.map((e) => [e, e]),
      );
    };

    const renderModelControls = (selects) => {
      if (!isChatgptMode) return;
      renderInjectionStatus();
      const view = readView();
      if (view.error) reportFailure(`ChatGPT 런타임 모델 오류: ${view.error}`);
      selects ??= getModelSelects();
      if (!selects) return;
      const pageKey = location.pathname + location.search;
      const pageChanged = selects.model.dataset.page !== pageKey;
      selects.model.dataset.page = pageKey;
      const disabled = !injectionStarted || !view.available;
      selects.origin.disabled = disabled || view.isDot;
      selects.origin.querySelector('[value="dot"]').hidden = !view.isDot;
      selects.model.disabled = disabled;
      selects.thinking.disabled = disabled;
      if (view.active && (pageChanged || document.activeElement !== selects.origin)) {
        selects.origin.value = view.origin;
      }
      const errorEl = byId("chatgpt-runtime-error");
      if (errorEl) {
        errorEl.textContent = view.error;
        errorEl.hidden = !view.error;
      }
      const pick = (sel, val) =>
        view.active && (pageChanged || document.activeElement !== sel)
          ? val
          : pageChanged
            ? ""
            : undefined;
      renderModelOptions(
        selects,
        pick(selects.model, view.model),
        pick(selects.thinking, view.thinking),
        view,
      );
    };

    const scheduleState = () => {
      if (!scheduled) {
        scheduled = true;
        queueMicrotask(() => {
          scheduled = false;
          renderModelControls();
        });
      }
    };

    const useControl = (scope, value) => {
      const control = native.useRef({}).current;
      const route = scope.getOwnValue(native.routeScope);
      native.useLayoutEffect(() => {
        if (control.route !== route || control.conversationId !== value.conversationId)
          control.error = null;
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

    const extendModels = (data) => {
      if (!data || customModels.size === 0) return data;
      let changed = false;
      const slugs = { ...data.modelConfigBySlug };
      const internal = [...(data.internalOptions ?? [])];
      const options = native.modelOptions(data);
      for (const [slug, efforts] of customModels) {
        const model = slugs[slug] ?? { title: slug };
        const additions = [...efforts].filter(
          (e) => e !== null && !model.thinkingEfforts?.some((item) => item.thinking_effort === e),
        );
        if (!slugs[slug] || additions.length) {
          changed = true;
          slugs[slug] = additions.length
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
          if (options.some((o) => o.slug === slug && (o.thinkingEffort ?? null) === thinkingEffort))
            continue;
          const option = options.find((item) => item.slug === slug);
          const title = model.title ?? option?.modelTitle ?? slug;
          changed = true;
          internal.push({
            ...option,
            slug,
            thinkingEffort,
            title: thinkingEffort ?? title,
            modelTitle: title,
            selectedLabel: thinkingEffort === null ? title : `${title} ${thinkingEffort}`,
          });
        }
      }
      return changed ? { ...data, modelConfigBySlug: slugs, internalOptions: internal } : data;
    };

    const applyModelDetail = async (detail) => {
      if (!injectionStarted) return;
      const active = activeControl();
      const conversationId = active?.conversationId;
      try {
        if (active) active.error = null;
        scheduleState();
        if (!active) throw new Error("현재 페이지의 모델 컨트롤이 아직 로드되지 않음");
        if (active.kind === "dot") {
          const settings = {};
          if (detail.model) settings.model = detail.model;
          if (Object.hasOwn(detail, "thinkingEffort")) settings.effort = detail.thinkingEffort;
          if (!Object.keys(settings).length) return;
          const applied = await native
            .threadClient(active.scope, active.hostId)
            .updateThreadSettingsForNextTurn(conversationId, settings);
          if (!applied) throw new Error("스레드 모델 설정이 적용되지 않음");
          return;
        }
        if (detail.origin === "chat" || detail.origin === "work") {
          if (getPage() === "chat") {
            if (!conversationId || !shared.appScope) throw new Error("현재 대화 상태가 아직 로드되지 않음");
            const origin = detail.origin === "work" ? "tpp" : null;
            const serverId = shared.appScope.get(native.serverId, conversationId);
            origins.set(conversationId, origin);
            if (serverId) origins.set(serverId, origin);
            native.setOrigin(shared.appScope, conversationId, origin);
            shared.appScope.queryClient.setQueryData(
              ["chatgpt-conversation", serverId ?? conversationId],
              applyOrigin,
            );
          } else {
            if (shared.homeScope?.pathname !== location.pathname)
              throw new Error("새 대화 상태가 아직 로드되지 않음");
            native.setHome(shared.homeScope.scope, detail.origin);
          }
        }
        if (detail.model || Object.hasOwn(detail, "thinkingEffort")) {
          const { catalog } = active;
          const slug = detail.model || active.selectedModel.slug;
          const explicitEffort = Object.hasOwn(detail, "thinkingEffort");
          const selected = native.resolveModel(
            catalog,
            slug,
            explicitEffort ? detail.thinkingEffort : null,
          );
          const known =
            catalog.modelConfigBySlug?.[slug] ||
            native.modelOptions(catalog).some((o) => o.slug === slug);
          if (known && !selected && !native.resolveModel(catalog, slug))
            throw new Error("현재 모델 목록에서 사용할 수 없는 모델");
          const model = {
            slug,
            thinkingEffort: explicitEffort
              ? detail.thinkingEffort
              : (selected?.option.thinkingEffort ??
                catalog.defaultThinkingEffortByModelSlug?.[slug] ??
                null),
            versionId:
              selected?.versionId ?? (detail.model ? null : active.selectedModel.versionId),
          };
          if (
            !selected ||
            (explicitEffort &&
              model.thinkingEffort != null &&
              selected.option.thinkingEffort !== model.thinkingEffort)
          ) {
            const efforts = customModels.get(slug) ?? new Set();
            if (!efforts.has(model.thinkingEffort)) {
              efforts.add(model.thinkingEffort);
              customModels.set(slug, efforts);
              active.scope.queryClient.setQueriesData(
                { predicate: ({ queryKey }) => /^chatgpt-(?:tpp-)?models$/.test(queryKey[0]) },
                extendModels,
              );
            }
          }
          if (!detail.model && active.onThinkingEffortChange)
            await active.onThinkingEffortChange(model.thinkingEffort);
          else await active.onModelChange(model);
        }
        scheduleState();
      } catch (error) {
        if (active && activeControl() === active && active.conversationId === conversationId) {
          active.error = String(error);
          scheduleState();
        } else reportOperationFailure("모델 전환", error);
      }
    };

    const observeModel = (fn, ready, Observer) =>
      observeComponent(fn, (props) =>
        native.useScope && native.routeScope && ready() ? el(Observer, props) : null,
      );

    const modelPicker = (s) =>
      s.includes("onThinkingEffortChange:") &&
      s.includes("selectedModel:") &&
      s.includes("onModelChange:");
    wrap("모델 컨트롤 모듈", modelPicker, modelPicker, (fn) =>
      observeModel(
        fn,
        () => native.composerScope && native.modelOptions && native.resolveModel,
        (props) => {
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
            for (const opt of native.modelOptions(props.models)) {
              let m = catalog.get(opt.slug);
              if (!m) {
                catalog.set(
                  opt.slug,
                  (m = {
                    slug: opt.slug,
                    title: opt.modelTitle ?? opt.title ?? opt.slug,
                    thinkingEfforts: [],
                  }),
                );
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
            sourceError: props.isError ? "모델 목록 불러오기 실패" : null,
            onModelChange: props.onModelChange,
            onThinkingEffortChange: props.onThinkingEffortChange,
          });
          return null;
        },
      ),
    );

    read(
      "작업 모델 상태 모듈",
      (s) => s.includes('("modelSettings"'),
      (exportsObject, source) => {
        const settings = singleRef(
          directCalls(source),
          /([\w$]+)=[\w$.]+\("modelSettings"[,)]/g,
          "작업 모델 설정",
        );
        const host = singleRef(source, /hostId:[\w$]+\(([\w$]+\.[\w$]+),/g, "작업 호스트 상태");
        const hostRef = imported(source, host, "작업 호스트 가져오기");
        native.threadSettings = findExportBySymbol(
          exportsObject,
          parseExports(source),
          settings,
          "threadSettings 네이티브 내보내기",
        );
        bindModuleRef("threadHost", hostRef);
      },
      { page: "dot", provides: ["threadHost", "threadSettings"] },
    );

    bind(
      "threadClient",
      "작업 클라이언트 모듈",
      (s) => s.includes(".forHost(") && s.includes(".rpc.dup()") && s.includes(".onRpcBroken("),
      (s) => s.includes(".forHost(") && s.includes(".rpc.dup()"),
      { page: "dot" },
    );

    bind(
      "useThreadModels",
      "작업 모델 목록 모듈",
      (s) => s.includes('"model/list"') && s.includes("additionalAvailableModels"),
      (s) =>
        s.includes("additionalAvailableModels") && s.includes(".hostId") && s.includes(".enabled"),
      { page: "dot" },
    );

    wrap(
      "Dot 대화 모듈",
      (s) => s.includes("AeonMessagingRoomView:"),
      "AeonMessagingRoomView",
      (fn) =>
        observeModel(
          fn,
          () =>
            native.useValue && native.threadSettings && native.threadHost && native.useThreadModels,
          (props) => {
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
            const extra = native.useMemo(() => new Set(model ? [model] : []), [model]);
            const catalog = native.useThreadModels({
              hostId,
              enabled: active,
              additionalAvailableModels: extra,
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
          },
        ),
      { page: "dot", after: dotRoom },
    );

    const isConvOrigin = (s) =>
      /function(?: [\w$]+)?\([\w$]+,[\w$]+,([\w$]+)\)\{[^{}]*\{[^{}]*conversationOrigin:\1\?\?null\}/.test(
        s,
      );
    bind("setOrigin", "대화 상태 모듈", isConvOrigin, isConvOrigin);

    const isConvStore = (s) => /\.set\([\w$.]+,[\w$.]+,[\w$]+\.conversationOrigin\)/.test(s);
    wrap("대화 스토어 모듈", isConvStore, isConvStore, (fn) => (scope, conv, ...args) => {
      const origin = origins.get(conv.conversationId);
      return fn(
        scope,
        origin === undefined ? conv : { ...conv, conversationOrigin: origin },
        ...args,
      );
    });

    registerEntry({
      label: "대화 쿼리 모듈",
      predicate: (s) =>
        s.includes("chatGptConversationQueryById$:") && s.includes('"chatgpt-conversation"'),
      imports(source) {
        // 页面和响应式查询共用历史加载函数，后者直接调用模块内的查询工厂。
        const load = singleRef(
          directCalls(source),
          /([\w$]+\.[\w$]+)\([^(){};]*\{[^{}]*\binitialResponse:/g,
          "대화 기록 로드",
        );
        return [[load, (fn) => ({ value: (...args) => fn(...args).then(applyOrigin) })]];
      },
    });

    bind(
      "setHome",
      "홈 모드 모듈",
      (s) =>
        s.includes('"codex_composer_mode"') &&
        s.includes('"oai-chat-surface-mode"') &&
        s.includes("persistedMode:"),
      (s) => s.includes('"chat"===') && s.includes(".set("),
      { page: "home", use: (items) => items.model },
    );

    const parsesCatalog = (s) =>
      s.includes("modelConfigBySlug:") &&
      s.includes("internalOptions:") &&
      s.includes("workspaceModelPolicy:");
    hook(
      "모델 목록 모듈",
      parsesCatalog,
      (exports) => {
        bindFunctions(exports, {
          modelOptions: (s) => /return [^;{}]+\.flat\(\)/.test(s),
          resolveModel: (s) => s.includes("option:") && s.includes("versionId:"),
        });
        wrapExport(
          exports,
          "모델 목록 파싱",
          parsesCatalog,
          (fn) =>
            function (...args) {
              return extendModels(fn.apply(this, args));
            },
        );
      },
      {
        use: (items, page) => page !== "dot" && items.model,
        provides: ["modelOptions", "resolveModel"],
      },
    );

    if (isChatgptMode) pageWindow.navigation?.addEventListener("currententrychange", scheduleState);

    defineFeature({
      itemKey: "model",
      active: () => "런타임 모델 전환",
      onPanelOpen: renderModelControls,
      mount() {
        const selects = isChatgptMode ? getModelSelects() : null;
        if (!selects) return;
        const bindCustom = (select, promptLabel, onPick) => {
          let prev = select.value;
          select.addEventListener("focus", () => {
            prev = select.value;
          });
          select.addEventListener("blur", () => renderModelControls(selects));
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
          renderModelOptions(selects);
          void applyModelDetail({ origin: selects.origin.value });
        });
        bindCustom(selects.model, "모델 slug를 입력하세요.", (model) => {
          renderModelOptions(selects);
          if (model) void applyModelDetail({ model });
        });
        bindCustom(selects.thinking, "추론 강도를 입력하세요.", (effort) => {
          void applyModelDetail({ thinkingEffort: effort || null });
        });
        renderModelControls(selects);
      },
    });
  }

  {
    const copyButton = defineToggleFeature({
      id: "chatgpt-copy-button",
      label: "복사 버튼",
      key: "checker-next-chatgpt-copy-button-enabled",
      defaultValue: true,
      tooltip: "오른쪽 위에 전체 대화 복사 버튼을 표시합니다.",
      itemKey: "copy",
      activeLabel: "전체 대화 복사",
      pages: ["chat", "dot"],
    });
    const copyRaw = defineToggleFeature({
      id: "chatgpt-copy-raw",
      label: "- 원본 형식으로 복사",
      key: "checker-next-chatgpt-copy-raw",
      defaultValue: false,
      tooltip: "표시되는 <Link>、<Cite> 등 태그의 원본 형식을 복사합니다.",
      itemKey: "raw",
      activeLabel: "원본 형식으로 복사",
      pages: ["chat"],
    });
    const copyDetails = defineToggleFeature({
      id: "chatgpt-copy-details",
      label: "- 추론 내용 복사",
      key: "checker-next-chatgpt-copy-details",
      defaultValue: false,
      tooltip: "복사 시 추론 내용과 도구 호출 내용을 포함합니다.",
      itemKey: "details",
      activeLabel: "추론 내용 복사",
      pages: ["chat"],
    });

    const usesCopy = (items) => items.copy;
    const usesRawCopy = (items) => items.raw;
    const usesFormattedCopy = (items) => !items.raw && (items.copy || items.details);
    const USER_COPY = Symbol();
    const conversations = new Map();
    const mountedCopy = new Map();
    const dotControllers = new Map();
    const dotMessageCtx = createLazyContext();
    const userCopyCtx = createLazyContext();

    const dotText = (message) =>
      message.role === "system" ? message.text || message.preview : native.dotText(message);

    const formatLink = (reference) => {
      const url = native.referenceUrl(reference);
      const title = native.referenceText(reference);
      return url ? native.markdownLink(title ?? url, url) : (title ?? "");
    };

    const formatMessageMarkdown = (item, sources = []) => {
      const references = item.contentReferences ?? [];
      if (!references.length && !item.content.includes("\uE200"))
        return native.messageText({ ...item, contentReferences: references });
      const nodes = [{ node: native.parseMarkdown(item.content), prefix: "" }];
      const parts = [];
      for (const { node, prefix, end: parentEnd } of nodes) {
        const start = node.position?.start.offset;
        const end = node.position?.end.offset;
        if (start == null || end == null) continue;
        const tokens = native.referenceTokens(
          node,
          item.content,
          start,
          node.type === "text" ? (parentEnd ?? end) : end,
        );
        if (tokens) {
          for (const token of tokens) {
            if (token.start >= end) break;
            const marker = token.attributes.marker_text;
            const reference =
              native.resolveReference(token.attributes, references)?.reference ??
              (marker ? { matched_text: marker } : null);
            if (reference) parts.push({ ...token, prefix, reference });
          }
        } else if (node.children) {
          let continuation = prefix;
          if (node.type === "blockquote") continuation += "> ";
          else if (node.type === "listItem") {
            const first = node.children[0]?.position?.start.offset;
            if (first != null)
              continuation = item.content
                .slice(item.content.lastIndexOf("\n", first - 1) + 1, first)
                .replace(/>(?![ \t])/g, "> ")
                .replace(/[^> \t]/g, " ");
          }
          nodes.push(...node.children.map((node) => ({ node, prefix: continuation, end })));
        }
      }
      let content = "";
      let offset = 0;
      for (const part of parts.sort((a, b) => a.start - b.start)) {
        const { reference } = part;
        let text;
        if (reference.model_dil_v2) {
          const markdown = native.fallbackMarkdown(reference);
          if (typeof markdown !== "string") throw new Error("서식 있는 메시지의 Markdown이 아직 로드되지 않음");
          text = formatMessageMarkdown(
            { content: markdown, contentReferences: reference.source_content_references ?? [] },
            Object.values(reference.model_dil_v2.appData?.opGenui?.componentResults ?? {}).flatMap(
              (item) => (item.componentName === "Cite" ? (item.state?.items ?? []) : []),
            ),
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
              .map((id) => sources.find((source) => source.ref_id === id))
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

    const formatDotConversation = (controller) => {
      const { messages } = controller.services.conversations.get(controller.roomId);
      const { room } = controller.state.getSnapshot();
      const sections = messages
        .filter((m) => !m.deletedAt)
        .map((m) => {
          const text = dotText(m);
          if (!text) return "";
          const sender =
            m.role === "system"
              ? "시스템"
              : m.role === "assistant"
                ? "어시스턴트"
                : m.self
                  ? "사용자"
                  : room?.members.find((member) => member.id === m.senderId)?.name ||
                    m.senderName ||
                    "참여자";
          return `「${sender}」\n${text}`;
        })
        .filter(Boolean);
      if (!sections.length) throw new Error("대화에 복사할 본문이 없음");
      return sections.join("\n\n========\n\n");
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
        return rendered ? formatMessageMarkdown({ ...rendered, content: rendered.markdown }) : "";
      }
      if (copyRaw.get() && (item.type === "user-message" || item.type === "assistant-message")) {
        const mapping = shared.appScope?.get(native.mapping, conversationId);
        return (item.sourceMessageIds ?? [item.messageId])
          .map((id) => {
            const message = mapping?.[id]?.message;
            if (!message) throw new Error("원본 메시지가 아직 로드되지 않음");
            return native.messageContent(message);
          })
          .filter(Boolean)
          .join("\n\n");
      }
      if (item.type === "user-message") return item.message;
      if (item.type === "assistant-message") {
        const getText = mountedCopy.get(`${conversationId}:${item.messageId}`);
        if (getText) return getText();
        if (!native.messageText) throw new Error("네이티브 복사 인터페이스가 아직 로드되지 않음");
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
          const nextRole = item.type === "user-message" ? "사용자" : "어시스턴트";
          if (role !== nextRole) flush();
          role = nextRole;
          text = text ? `${text}\n\n${messageText}` : messageText;
        }
        flush();
      }
      if (!sections.length) throw new Error("대화에 복사할 본문이 없음");
      return sections.join("\n\n========\n\n");
    };

    const getTurns = (conversationId, includeDetails = false) => {
      const conv = conversations.get(conversationId);
      const scope = shared.appScope;
      if (!conv) throw new Error("현재 대화가 아직 로드되지 않음");
      if (!scope && (includeDetails || !conv.turns)) throw new Error("현재 대화 상태가 아직 로드되지 않음");
      if (!includeDetails) return conv.turns ?? scope.get(native.turns, conv.id);
      const mapping = scope.get(native.mapping, conv.id);
      const currentNode = scope.get(native.currentNode, conv.id);
      const turns = [];
      for (const msg of mapping
        ? native.branchMessages({ mapping, current_node: currentNode })
        : []) {
        const { role } = msg.author;
        if (!["user", "assistant", "tool"].includes(role)) continue;
        if (role === "user" || !turns.length) turns.push({ turn: { items: [] } });
        turns.at(-1).turn.items.push({
          type: role === "user" ? "user-message" : "assistant-message",
          source: msg,
        });
      }
      return turns;
    };

    const copyMessage = ({ item, assistantItem, conversationId, favoriteSourceMessageIds }) => {
      if ((!item && !assistantItem) || (!copyRaw.get() && !(assistantItem && copyDetails.get())))
        return;
      try {
        if (!assistantItem || !copyDetails.get())
          return getMessageText(item ?? assistantItem, conversationId);
        const mapping = shared.appScope.get(native.mapping, conversationId);
        const id =
          favoriteSourceMessageIds?.findLast((itemId) => mapping?.[itemId]) ??
          assistantItem.latestMessageId ??
          assistantItem.messageId;
        if (!mapping?.[id]) throw new Error("현재 턴의 메시지가 아직 로드되지 않음");
        return native
          .turnMessages({ mapping, current_node: id })
          .filter((m) => m.author.role === "assistant" || m.author.role === "tool")
          .map((source) => getMessageText({ source }, conversationId))
          .filter(Boolean)
          .join("\n\n");
      } catch (error) {
        reportOperationFailure("메시지 복사", error);
        throw error;
      }
    };

    const copyConversation = (getText) => (event) =>
      native.writeClipboard(
        Promise.resolve()
          .then(getText)
          .catch((error) => {
            reportOperationFailure("전체 대화 복사", error);
            throw error;
          }),
        event,
      );

    function CopyButton({ onCopy, message = false, disabled, renderButton, variant = "compact" }) {
      const label = message ? "메시지 복사" : "전체 대화 복사";
      return guard(
        el(native.copyButton, {
          variant,
          iconOnly: true,
          buttonText: label,
          ariaLabel: label,
          isDisabled: disabled,
          renderButton: message
            ? (props) =>
                el("button", {
                  ...props,
                  type: "button",
                  className: "button ghost icon-button message-action-button",
                })
            : renderButton,
          onCopy,
        }),
      );
    }

    function CopyHeader(props) {
      const Actions = native.shell?.HeaderToolbar?.Actions;
      return copyButton.use() && native.shell?.HeaderAction && Actions
        ? guard(
            el(
              native.shell.HeaderAction,
              {
                actionId: "checker-next-copy-conversation",
                align: "end",
                order: 1,
                unifiedSlotPosition: "thread",
              },
              el(
                Actions,
                null,
                el(CopyButton, { ...props, renderButton: renderToolbar, variant: "blockAction" }),
              ),
            ),
          )
        : null;
    }

    function DotCopy({ controller, renderButton }) {
      const timeline = native.useMemo(
        () => controller.services.conversations.timeline(controller.roomId),
        [controller],
      );
      const state = native.useSyncExternalStore(
        timeline.subscribe,
        timeline.getSnapshot,
        timeline.getSnapshot,
      );
      return el(CopyButton, {
        renderButton,
        disabled: state.messages.length === 0,
        onCopy: copyConversation(() => formatDotConversation(controller)),
      });
    }

    shared.useAssistantCopy = (context) => {
      const raw = copyRaw.use(),
        details = copyDetails.use();
      return context?.assistantItem && (raw || details) ? () => copyMessage(context) : null;
    };

    function ConversationCopy({ id }) {
      const get = () => conversations.get(id);
      const conv = native.useSyncExternalStore(copyButton.signal.subscribe, get, get);
      native.useLayoutEffect(() => () => conversations.delete(id), [id]);
      return el(CopyHeader, {
        disabled: !conv?.copyReady,
        onCopy: copyConversation(() =>
          formatChatgptConversation(getTurns(id, copyDetails.get()), id),
        ),
      });
    }
    const mapsTurns = (s) => s.includes("renderedTurns:") && s.includes("isMostRecentTurn:");
    wrap(
      "대화 턴 모듈",
      mapsTurns,
      mapsTurns,
      (fn) =>
        afterCall(fn, ([props]) => {
          const id = props.conversationId,
            turns = props.isReadOnly || props.isTemporaryChat ? props.renderedTurns : undefined;
          const copyReady = props.renderedTurns.length > 0,
            prev = conversations.get(id);
          if (prev?.turns === turns && prev?.copyReady === copyReady) return;
          conversations.set(id, { id, turns, copyReady });
          queueMicrotask(copyButton.signal.notify);
        }),
      { page: "chat", use: usesCopy },
    );

    const toolbarButton = [
      "toolbarButton",
      /\(([\w$]+\.[\w$]+),\{(?=[^{}]*?\bsize:"toolbar")[^{}]*?\bcolor:"toolbar"/g,
    ];
    const bindButtons =
      (...buttons) =>
      (_, source) => {
        for (const [name, match] of buttons) {
          const ref = singleRef(source, match, name);
          bindModuleRef(name, imported(source, ref, name));
        }
      };
    const isConversationPageView = (s) =>
      /\{[^{}]*\bisInlinePreview:[^{}]*\}=[\w$]+/.test(s) && s.includes("serverConversationId:");
    wrapComponent(
      "대화 페이지 모듈",
      (s) => s.includes("ChatGptConversationPage:") && isConversationPageView(s),
      [
        isConversationPageView,
        (fn) =>
          observeComponent(fn, (props) =>
            !props.isInlinePreview && !props.workspace && getPage() === "chat"
              ? el(ConversationCopy, { id: props.conversationId })
              : null,
          ),
      ],
      { page: "chat", use: usesCopy, onExports: bindButtons(toolbarButton) },
    );

    bind(
      "shell",
      "페이지 레이아웃 모듈",
      (s) => s.includes("HeaderAction:") && s.includes("HeaderToolbar:"),
      (value) => value?.HeaderAction && value.HeaderToolbar,
      { raw: true, page: "chat", use: usesCopy },
    );
    const isCopyButton = (s) =>
      s.includes('"CopyButton.copyTooltip"') && s.includes("renderButton:");
    bind("copyButton", "네이티브 복사 버튼", isCopyButton, isCopyButton, { use: usesCopy });
    const clipboard = (s) => s.includes('"copy-to-clipboard-error"') && s.includes("ClipboardItem");
    const writesClipboard = (s) =>
      s.includes("clipboard.write(") && s.includes("clipboard.writeText(");
    bind("writeClipboard", "메시지 클립보드 인터페이스", clipboard, writesClipboard, { use: usesCopy });

    const isDotController = (s) => /\{[^{}]*\bsubscribeToUpdates:[^{}]*\}=[\w$]+/.test(s);
    wrap(
      "Dots 메시지 상태 모듈",
      isDotController,
      isDotController,
      (fn) =>
        afterCall(fn, (_, controller) => {
          dotControllers.set(controller.roomId, controller);
          controller.dispose = afterCall(controller.dispose, () => {
            if (dotControllers.get(controller.roomId) === controller)
              dotControllers.delete(controller.roomId);
          });
          queueMicrotask(() => copyButton.signal.notify());
        }),
      { page: "dot", use: usesCopy, after: dotRoom },
    );

    wrapComponent(
      "Dots 메시지 컴포넌트 모듈",
      (s) => s.includes("message-inline-actions--orbit") && s.includes("className:`message-row ${"),
      [
        [
          (s) => s.includes("className:`message-row ${"),
          (fn) => (props) => dotMessageCtx.provide(props, el(fn, props)),
        ],
        [
          (s) => s.includes("`message-inline-actions${"),
          (fn) => (props) => {
            const row = dotMessageCtx.use();
            const enabled = copyButton.use();
            const actions = fn(props);
            if (!row || !enabled) return actions;
            const { message, room } = row;
            const copy = el(CopyButton, {
              key: "checker-next-copy",
              message: true,
              onCopy: (event) => {
                const text = dotText(message);
                if (text) return native.writeClipboard(text, event);
                dotControllers.get(room.id).services.notify("이 메시지에는 복사할 텍스트가 없습니다.");
                return false;
              },
            });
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
      { page: "dot", use: usesCopy, after: dotRoom },
    );

    function fillDotSlot(node, fill) {
      if (!node?.props) return node;
      const next = fill(node);
      if (next !== node) return next;
      const { children } = node.props;
      for (const [i, child] of (Array.isArray(children) ? children : [children]).entries()) {
        const filled = fillDotSlot(child, fill);
        if (filled !== child)
          return native.cloneElement(node, {
            children: Array.isArray(children) ? children.with(i, filled) : filled,
          });
      }
      return node;
    }

    const isDotHeader = (s) => s.includes('actionId:"orbit-messaging-actions"');
    wrapComponent(
      "Dot 상단 바 모듈",
      (s) => isDotHeader(s) && s.includes("unifiedSlotPosition:"),
      [
        isDotHeader,
        (fn) => (props) => {
          const getCtrl = () => copyButton.get() && dotControllers.get(props.roomId);
          const controller = native.useSyncExternalStore(
            copyButton.signal.subscribe,
            getCtrl,
            getCtrl,
          );
          const result = fn(props);
          if (!controller) return result;
          const copy = (renderButton) => guard(el(DotCopy, { controller, renderButton }));
          const island = fillDotSlot(result, (node) =>
            "shareAction" in node.props && "leadingActions" in node.props
              ? native.cloneElement(node, {
                  leadingActions: el(
                    native.Fragment,
                    null,
                    copy(renderDotControl),
                    node.props.leadingActions,
                  ),
                })
              : node,
          );
          if (island !== result) return island;
          return fillDotSlot(result, (node) => {
            if (node.props.actionId !== "orbit-messaging-actions") return node;
            const group = node.props.children;
            return native.cloneElement(
              node,
              {},
              native.cloneElement(group, {}, copy(renderToolbar), ...group.props.children),
            );
          });
        },
      ],
      {
        page: "dot",
        after: dotRoom,
        use: usesCopy,
        onExports: bindButtons(toolbarButton, [
          "dotControl",
          /\(([\w$]+\.[\w$]+),\{[^{}]*?"data-thread-summary-panel-toggle":/g,
        ]),
      },
    );
    const renderDotControl = (props) => el(native.dotControl, { uniform: true, ...props });
    const renderToolbar = (props) =>
      el(native.toolbarButton, { uniform: true, size: "toolbar", color: "toolbar", ...props });

    const formatsDotText = (s) =>
      s.includes(".preview") && s.includes(".attachments.filter(") && s.includes(".lex(");
    bind("dotText", "Dot 메시지 본문 모듈", formatsDotText, formatsDotText, {
      page: "dot",
      after: dotRoom,
      use: usesCopy,
    });

    const copyFactory = (s) =>
      s.includes("data-chatgpt-copy-reference") && s.includes("mdastExtensions:");
    bind("messageText", "메시지 복사 모듈", copyFactory, (s) => s.includes('"reply"'), {
      page: "chat",
      use: (items) => items.early || usesFormattedCopy(items),
    });
    read(
      "메시지 참조 파싱 모듈",
      copyFactory,
      (_, source) => {
        const calls = directCalls(source);
        const get = (pattern, label) => {
          const [moduleId, key] = imported(source, singleRef(calls, pattern, label), label);
          return runtimeRequire(moduleId)[key];
        };
        const parse = get(
          /([\w$]+\.[\w$]+)\([\w$]+\.content,\{[^{}]*mdastExtensions:/g,
          "Markdown 파싱",
        );
        const syntax = get(/\bextensions:\[([\w$]+\.[\w$]+)\(\)/g, "지시문 문법");
        const mdast = get(/\bmdastExtensions:\[([\w$]+\.[\w$]+)\(\)/g, "지시문 노드");
        Object.assign(native, {
          referenceTokens: get(
            /([\w$]+\.[\w$]+)\([\w$]+,[\w$]+\.content,[\w$]+,[\w$]+\)/g,
            "참조 노드",
          ),
          resolveReference: get(
            /([\w$]+\.[\w$]+)\([\w$]+\.attributes,[\w$]+\.contentReferences\)/g,
            "참조 파싱",
          ),
          parseMarkdown: (content) =>
            parse(content, { extensions: [syntax()], mdastExtensions: [mdast()] }),
        });
      },
      {
        page: "chat",
        use: usesFormattedCopy,
        provides: ["parseMarkdown", "referenceTokens", "resolveReference"],
      },
    );

    read(
      "콘텐츠 참조 모듈",
      (s) => s.includes('"chatgpt-content-reference"') && s.includes("content_references_by_file:"),
      (exports) =>
        bindFunctions(exports, {
          referenceSources: (s) => s.includes(".fallback_items") && s.includes(".sources"),
          referenceText: (s) =>
            s.includes('"prompt_text"') &&
            s.includes('"alt"') &&
            s.indexOf('"alt"') < s.indexOf('"title"'),
          referenceUrl: (s) => s.includes('"cloud_doc_url"') && s.includes('"source_url"'),
          markerText: (s) => s.includes(".payload.length"),
        }),
      {
        page: "chat",
        use: usesFormattedCopy,
        provides: ["referenceSources", "referenceText", "referenceUrl", "markerText"],
      },
    );

    bind(
      "fallbackMarkdown",
      "서식 있는 메시지 모듈",
      (s) => s.includes("fallbackMarkdownVersion:"),
      (s) => s.includes(".model_dil_v2.fallbackMarkdown"),
      { page: "chat", use: usesFormattedCopy },
    );

    const serializesLink = (s) =>
      s.includes('type:"link"') && s.includes('type:"text"') && s.includes("resourceLink:");
    read(
      "Markdown 직렬화 모듈",
      serializesLink,
      (exports, source) => {
        const [, link] = findExport(exports, "Markdown 링크 직렬화", matchFunction(serializesLink));
        const serializer = singleRef(
          directCalls(link.toString()),
          /([\w$]+\.[\w$]+)\(\{[^{}]*\btype:"link"/g,
          "Markdown 직렬화 함수",
        );
        bindModuleRef("markdown", imported(source, serializer, "Markdown 직렬화 모듈"));
        native.markdownLink = link;
      },
      { page: "chat", use: usesFormattedCopy, provides: ["markdown", "markdownLink"] },
    );

    bind(
      "codeContent",
      "코드 블록 모듈",
      (s) => s.includes("has_redundant_fences:") && s.includes('?.type==="code"'),
      (s) => s.includes("has_redundant_fences:"),
      { page: "chat", use: usesFormattedCopy },
    );

    const messageData = (s) =>
      s.includes(".current_node") &&
      s.includes(".mapping[") &&
      s.includes(".parts") &&
      s.includes(".text");
    bind(
      "messageContent",
      "메시지 본문 인터페이스",
      messageData,
      (s) => s.includes(".content") && s.includes(".parts") && s.includes(".text"),
      { page: "chat", use: (items) => items.raw || items.details },
    );
    read(
      "메시지 분기 순회",
      messageData,
      (exports, source) => {
        const walk = singleRef(
          source,
          /function ([\w$]+)\([^)]*\)\{[^{}]*\.current_node\b/g,
          "대화 분기 순회",
        );
        bindFunctions(exports, {
          branchMessages: (s) => new RegExp(`return ${RegExp.escape(walk)}\\([\\w$]+\\)`).test(s),
          turnMessages: (s) => s.includes('"user"') && s.includes(`return ${walk}(`),
        });
      },
      { page: "chat", use: (items) => items.details, provides: ["branchMessages", "turnMessages"] },
    );
    const readsSearchQueries = (s) => s.includes(".search_model_queries");
    bind("searchQueries", "메시지 검색어", readsSearchQueries, readsSearchQueries, {
      page: "chat",
      use: (items) => items.details,
    });

    bind(
      "renderMessage",
      "메시지 텍스트 모듈",
      (s) =>
        s.includes("hasUserAttachmentPreview:") &&
        s.includes("sourceMarkdown:") &&
        s.includes("codex_file_citation_authoritative"),
      (s) => s.includes("hasUserAttachmentPreview:") && s.includes("sourceMarkdown:"),
      { use: (items) => !items.raw && items.details },
    );

    wrapComponent(
      "사용자 메시지 복사 진입점",
      userMessageModule,
      [
        isUserMessage,
        (fn) => (props) =>
          userCopyCtx.provide(
            { item: props.item, conversationId: props.conversationId },
            el(fn, props),
          ),
      ],
      { page: "chat", use: usesRawCopy },
    );
    wrapComponent(
      "어시스턴트 응답 진입점",
      isTurnView,
      [
        isMessageActions,
        (fn) => (props) => {
          const key = `${props.conversationId}:${props.assistantItem?.messageId}`;
          const getText = props.getCopyText;
          native.useLayoutEffect(() => {
            if (!props.assistantItem || !getText) return;
            mountedCopy.set(key, getText);
            return () => {
              if (mountedCopy.get(key) === getText) mountedCopy.delete(key);
            };
          }, [key, getText, props.assistantItem]);
          const result = fn(props);
          return result && shared.assistantActionsCtx.provide(props, result);
        },
      ],
      {
        page: "chat",
        use: (items) => items.info || items.copy || items.early || items.raw || items.details,
      },
    );

    const isUserCopyButton = (s) =>
      s.includes('surface:"user_message"') && s.includes("copyContentRef:");
    wrapComponent(
      "사용자 메시지 복사 버튼",
      isUserCopyButton,
      [
        isUserCopyButton,
        (fn) => (props) => {
          const context = userCopyCtx.use();
          return el(
            "span",
            {
              className: "contents",
              onClickCapture(event) {
                if (!copyRaw.get() || !context?.item) return;
                const getRaw = () => getMessageText(context.item, context.conversationId);
                event[USER_COPY] = getRaw;
                if (event.nativeEvent) event.nativeEvent[USER_COPY] = getRaw;
              },
            },
            el(fn, props),
          );
        },
      ],
      { page: "chat", use: usesRawCopy },
    );

    wrap(
      "클립보드 모듈",
      clipboard,
      writesClipboard,
      (fn) =>
        function (payload, event, ...rest) {
          const resolve = event?.[USER_COPY];
          if (resolve) {
            try {
              payload = resolve();
            } catch (error) {
              reportOperationFailure("메시지 복사", error);
              return Promise.resolve(false);
            }
          }
          return fn.call(this, payload, event, ...rest);
        },
      { page: "chat", use: usesRawCopy },
    );
  }

  {
    const PASTE_KEY = "checker-next-chatgpt-paste-mode";
    const PASTE_MODES = { auto: "텍스트 우선", text: "텍스트만", file: "첨부파일만", native: "기본 방식" };
    const stored = localStorage.getItem(PASTE_KEY);
    let pasteMode = Object.hasOwn(PASTE_MODES, stored) ? stored : "auto";

    const limits = new WeakMap();
    let filtering = false;
    let attaching = false;

    defineFeature({
      itemKey: "paste",
      active: (page) =>
        (page === "chat" || page === "home") &&
        pasteMode !== "native" &&
        `붙여넣기 방식: ${PASTE_MODES[pasteMode]}`,
      row: {
        html: (ui) => `
          <div id="chatgpt-paste-mode-container" class="checker-next-row">
            <label for="chatgpt-paste-mode-select">붙여넣기 방식${ui.help("chatgpt-paste-mode-tooltip")}</label>
            <select id="chatgpt-paste-mode-select" class="checker-next-select">
              ${Object.entries(PASTE_MODES)
                .map(([val, text]) => `<option value="${val}">${text}</option>`)
                .join("")}
            </select>
          </div>`,
        bind(ui) {
          ui.setTooltip(
            byId("chatgpt-paste-mode-tooltip"),
            "텍스트 우선: 모델 입력 한도를 넘을 때만 첨부파일로 전환합니다.\n텍스트만: 길이에 관계없이 항상 텍스트로 붙여넣습니다.\n첨부파일만: 붙여넣은 텍스트를 항상 첨부파일로 업로드합니다.\n기본 방식: 글자 수에 따라 첨부파일 전환 여부를 자동으로 결정합니다.",
          );
          if (!isChatgptMode) return;
          const select = byId("chatgpt-paste-mode-select");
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

    const editorThreshold = /Math\.max\([^)]+\)>=([\w$.]+)&&[\w$]+\.emit\("pasted-text",/g;
    const usesAttachments = (items) => pasteMode !== "text" && items.paste;
    const settings = registerEntry({
      label: "붙여넣기 설정 인터페이스",
      predicate: (s) => s.includes(".useStatsigClient") && s.includes(".client"),
      use: usesAttachments,
    });

    registerEntry({
      label: "첨부파일 붙여넣기 처리 모듈",
      predicate: (s) =>
        s.includes('"paste-file-support"') &&
        s.includes(".addPastedTextHandler(") &&
        s.includes(".view.state.doc.content.size"),
      use: usesAttachments,
      imports(source) {
        const calls = directCalls(source);
        const observe = singleRef(
          calls,
          /([\w$]+\.[\w$]+)\([\w$]+,[\w$]+=>[\w$.]+\([\w$]+,[\w$]+\.view\.state\.doc\.content\.size\),"document"\)/g,
          "편집기 길이 구독",
        );
        const threshold = singleRef(source, /\.get\("paste-threshold",([\w$.]+)\)/g, "첨부파일 임계값");
        const restore = singleRef(
          calls,
          /pastedText:\{[^;]*?text:([\w$.]+)\(([\w$]+)\.length\)\?\2:void 0/g,
          "붙여넣기 반영",
        );
        let minimum;
        const clients = new WeakMap();
        return [
          [
            observe,
            (fn) => ({
              value(controller, read, ...args) {
                if (
                  controller &&
                  args[0] === "document" &&
                  read.toString().includes(".view.state.doc.content.size")
                )
                  limits.set(controller.view, read);
                return fn(controller, read, ...args);
              },
            }),
          ],
          [
            threshold,
            (value) => {
              minimum = value;
              return { get: () => (attaching ? 1 : value) };
            },
          ],
          [restore, (fn) => ({ value: (len) => fn(attaching ? Math.max(minimum, len) : len) })],
          [
            [settings.id, (s) => s.includes(".client")],
            (useClient) => ({
              value(...args) {
                const raw = useClient(...args);
                if (!raw) return raw;
                let view = clients.get(raw);
                if (!view) {
                  view = new Proxy(
                    {},
                    {
                      get(_, key) {
                        if (key !== "getLayer") {
                          const value = raw[key];
                          return typeof value === "function" ? value.bind(raw) : value;
                        }
                        return (...args) => {
                          const layer = raw.getLayer(...args);
                          if (!attaching) return layer;
                          return Object.create(layer, {
                            get: {
                              value: (key, fallback) =>
                                key === "paste-file-support"
                                  ? true
                                  : key === "paste-threshold"
                                    ? 1
                                    : layer.get(key, fallback),
                            },
                          });
                        };
                      },
                    },
                  );
                  clients.set(raw, view);
                }
                return view;
              },
            }),
          ],
        ];
      },
    });

    wrap(
      "텍스트 붙여넣기 모듈",
      (s) => s.includes("inlineMentionIconRegistry:") && s.includes('.emit("pasted-text",'),
      (s) => s.includes("inlineMentionIconRegistry:") && s.includes("eventEmitter:"),
      (create) =>
        function (...args) {
          const editor = create.apply(this, args);
          const { view, eventEmitter } = editor;
          const handle = view.props.handlePaste;
          view.props.handlePaste = function (view, ...args) {
            const mode = pasteMode;
            const exceeds = limits.get(view);
            if (mode === "native" || (mode === "auto" && !exceeds))
              return handle.call(this, view, ...args);
            const emit = eventEmitter.emit,
              dispatch = view.dispatch;
            const previous = filtering;
            let upload;
            eventEmitter.emit = function (type, ...args) {
              if (type !== "pasted-text") return emit.call(this, type, ...args);
              if (mode === "text") return false;
              const send = () => {
                const before = attaching;
                attaching = true;
                try {
                  return emit.call(this, type, ...args);
                } finally {
                  attaching = before;
                }
              };
              if (mode === "file") return send();
              upload = send;
              return false;
            };
            if (mode === "auto")
              view.dispatch = function (tr) {
                if (upload && tr.docChanged) {
                  const send = upload;
                  upload = null;
                  if (exceeds({ view: { state: { doc: tr.doc } } }) && send()) return;
                }
                return dispatch.call(this, tr);
              };
            try {
              filtering = mode !== "text";
              return handle.call(this, view, ...args);
            } finally {
              filtering = previous;
              eventEmitter.emit = emit;
              if (mode === "auto") view.dispatch = dispatch;
            }
          };
          return editor;
        },
      {
        use: (items) => items.paste,
        imports(source) {
          const [, ref] = single([...source.matchAll(editorThreshold)], "붙여넣기 이벤트 임계값");
          return [[ref, (value) => ({ get: () => (filtering ? 1 : value) })]];
        },
      },
    );
  }

  {
    const autoCollapse = defineToggleFeature({
      id: "chatgpt-auto-collapse",
      label: "분석 내용 접기",
      key: "checker-next-chatgpt-auto-collapse",
      defaultValue: true,
      tooltip: "분석 코드 블록을 접습니다.",
      itemKey: "collapse",
      activeLabel: "분석 내용 접기",
      pages: ["chat"],
    });
    const isAnalysis = (s) =>
      s.includes("defaultExpanded:") && s.includes(".code.length") && s.includes(".output.length");
    wrapComponent(
      "분석 내용 모듈",
      (s) => s.includes('"chatgpt.pythonExecution.status"') && isAnalysis(s),
      [
        isAnalysis,
        (fn) => (props) => {
          const enabled = autoCollapse.use();
          return el(fn, enabled ? { ...props, defaultExpanded: false } : props);
        },
      ],
      { page: "chat", use: (items) => items.collapse },
    );
  }

  {
    const approval = defineToggleFeature({
      id: "chatgpt-approval",
      label: "도구 요청 자동 승인",
      key: "checker-next-chatgpt-approval",
      defaultValue: true,
      tooltip: "각 도구 요청에서 자동으로 허용을 선택합니다.",
      itemKey: "approval",
      activeLabel: "도구 요청 자동 승인",
      pages: ["chat"],
    });
    wrapComponent(
      "승인 컴포넌트 모듈",
      (s) =>
        s.includes(".codex_mcp_elicitation?.kind") &&
        s.includes("scopedApproveAction:") &&
        s.includes("approveDisabled:") &&
        s.includes("connectionRequired"),
      [
        (s) => s.includes("scopedApproveAction:") && s.includes("approveDisabled:"),
        (fn) => (props) => {
          const enabled = approval.use();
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
          const actions = target == null ? null : card?.props?.actions;
          const automatic =
            typeof actions?.onApprove === "function" &&
            status != null &&
            status !== "error" &&
            !actions.approveDisabled;
          const hidden = automatic && (attempted.current !== target || actions.isLoading);
          native.useEffect(() => {
            if (
              !automatic ||
              status !== "idle" ||
              actions.isLoading ||
              attempted.current === target
            ) {
              return;
            }
            attempted.current = target;
            try {
              Promise.resolve(actions.onApprove()).catch((error) =>
                reportOperationFailure("도구 요청 자동 승인", error),
              );
            } catch (error) {
              reportOperationFailure("도구 요청 자동 승인", error);
            }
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
      label: "메시지 시간 표시",
      key: "checker-next-chatgpt-message-info",
      defaultValue: true,
      tooltip: "메시지 끝에 시간과 모델 정보를 표시합니다.",
      itemKey: "info",
      activeLabel: "시간 및 모델 표시",
      pages: ["chat"],
    });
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
      if (!intl) return "";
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
      const enabled = messageInfo.use();
      const mapping = native.useValue(enabled ? native.mapping : null, conversationId);
      if (!enabled || !mapping) return [];
      const resolvedId =
        targetId ??
        messageIds?.findLast((id) => {
          const msg = mapping[id]?.message;
          return (
            msg?.author.role === "assistant" &&
            msg.metadata?.is_visually_hidden_from_conversation !== true
          );
        });
      const msg = mapping[resolvedId]?.message;
      const meta = msg?.metadata ?? {};
      return [
        msg?.create_time ?? null,
        assistant ? (meta.resolved_model_slug ?? meta.model_slug ?? null) : null,
        assistant ? (meta.thinking_effort ?? null) : null,
        assistant ? (meta.default_model_slug ?? meta.model_slug ?? null) : null,
      ];
    };

    function AssistantMessageInfo({ conversationId, targetId, messageIds, sentAtMs }) {
      const [created, model, effort, requested] = useMessageMetadata(
        conversationId,
        targetId,
        messageIds,
        true,
      );
      const time = sentAtMs ?? (created == null ? null : created * 1000);
      if (time === null && !model && !effort) return null;
      const title = [
        time === null ? null : formatAbsoluteTime(time),
        model ? `응답 모델: ${model}` : null,
        requested && requested !== model ? `요청 모델: ${requested}` : null,
        effort ? `추론 강도: ${effort}` : null,
      ]
        .filter(Boolean)
        .join("\n");
      return el(
        "span",
        {
          className: "ms-2 flex min-w-0 max-w-full items-center gap-2 text-xs text-tertiary",
          "data-checker-message-info": "",
          title,
        },
        model ? el("span", { className: "truncate" }, model) : null,
        effort ? el("span", { className: "shrink-0" }, effort) : null,
        time === null
          ? null
          : el(
              "span",
              { className: "shrink-0", "data-markdown-copy": "exclude" },
              formatMessageTime(time),
            ),
      );
    }
    shared.messageInfo = {
      ...messageInfo,
      render: (context, sentAtMs) =>
        guard(
          el(AssistantMessageInfo, {
            conversationId: context.conversationId,
            targetId: context.assistantItem?.latestMessageId ?? context.assistantItem?.messageId,
            messageIds: context.favoriteSourceMessageIds,
            sentAtMs,
          }),
        ),
    };
    wrapComponent(
      "사용자 메시지 시간",
      userMessageModule,
      [
        isUserMessage,
        (fn) => {
          function UserMessageTime(props) {
            const { item } = props;
            const [created] = useMessageMetadata(
              props.conversationId,
              item.latestMessageId ?? item.serverMessageId ?? item.messageId,
              undefined,
              false,
            );
            return el(
              fn,
              created == null ? props : { ...props, item: { ...item, sentAtMs: created * 1000 } },
            );
          }
          return (props) =>
            props.item?.type === "user-message" && props.item.sentAtMs == null
              ? guard(el(UserMessageTime, props), { fallback: el(fn, props) })
              : el(fn, props);
        },
      ],
      { page: "chat", use: (items) => items.info },
    );
  }

  {
    const earlyActions = defineToggleFeature({
      id: "chatgpt-early-actions",
      label: "액션 바 미리 표시",
      key: "checker-next-chatgpt-early-actions",
      defaultValue: true,
      tooltip: "추론 중에도 메시지 하단의 액션 바를 미리 표시합니다.",
      itemKey: "early",
      activeLabel: "액션 바 미리 표시",
      pages: ["chat"],
    });
    const usesEarly = (items) => items.early;

    const earlyCopyText = (item, isImage) => {
      if (!earlyActions.get() || !item || item.completed || isImage || !native.messageText) {
        return "";
      }
      const text = native.messageText(item);
      return text.trim() ? text : "";
    };

    const renderStandaloneEarlyRow = (context) => {
      if (!earlyActions.get() || !native.actionRow) return null;
      if (!shared.messageInfo.get() && !earlyCopyText(context.assistantItem, false)) return null;
      return shared.assistantActionsCtx.provide(
        context,
        el(native.actionRow, {
          key: "checker-next-early-info",
          actionRowRef: context.actionRowRef,
          tooltipSide: "bottom",
          alwaysShowActions: true,
          sentAtMs: context.assistantItem?.sentAtMs,
        }),
      );
    };

    registerEntry({
      label: "턴 액션 바 조건",
      predicate: isTurnView,
      page: "chat",
      use: usesEarly,
      imports: () => [
        [
          [branchState.id, (s) => s.includes(".suppressTurnActions")],
          (fn) => ({
            value(turn) {
              if (fn.call(this, turn)) return true;
              if (!earlyActions.get() || !turn || turn.suppressTurnActions === true) return false;
              if (shared.messageInfo.get()) return true;
              return (turn.items ?? []).some(
                (item) =>
                  (item?.type === "generated-image" && item.src != null) ||
                  (item?.type === "assistant-message" &&
                    (item.completed === true || Boolean(native.messageText?.(item).trim()))),
              );
            },
          }),
        ],
      ],
    });

    const actionRowProps = (s) =>
      s.includes("getCopyText:") &&
      s.includes("beforeOverflowActions:") &&
      s.includes("trailingActions:");
    wrap(
      "네이티브 액션 바 컴포넌트 모듈",
      actionRowProps,
      actionRowProps,
      (fn) => {
        const wrapped = (props) => {
          const earlyEnabled = earlyActions.use();
          const context = shared.assistantActionsCtx.use();
          const earlyText =
            earlyEnabled && !props.canCopy
              ? earlyCopyText(context?.assistantItem, props.isImage)
              : "";
          const customCopy = shared.useAssistantCopy(context);
          const showInfo = shared.messageInfo.use() && context;
          if (!context || (!earlyEnabled && !customCopy && !showInfo)) return el(fn, props);
          return el(fn, {
            ...props,
            ...(showInfo
              ? {
                  sentAtMs: null,
                  beforeOverflowActions: el(
                    native.Fragment,
                    null,
                    props.beforeOverflowActions,
                    shared.messageInfo.render(
                      context,
                      props.sentAtMs ?? context.assistantItem?.sentAtMs,
                    ),
                  ),
                }
              : {}),
            alwaysShowActions: props.alwaysShowActions || earlyEnabled,
            canCopy: props.canCopy || Boolean(earlyText),
            ...(customCopy
              ? {
                  copyText: props.copyText || earlyText,
                  getCopyHtml: undefined,
                  getCopyText: customCopy,
                }
              : earlyText
                ? {
                    copyText: earlyText,
                    getCopyText: context?.getCopyText,
                    getCopyHtml: context?.getCopyHtml,
                  }
                : {}),
          });
        };
        native.actionRow = wrapped;
        return wrapped;
      },
      {
        page: "chat",
        use: (items) => items.info || items.early || items.raw || items.details,
        provides: ["actionRow"],
      },
    );

    const containsActions = (node) =>
      Boolean(
        node?.props && "assistantItem" in node.props && "favoriteSourceMessageIds" in node.props,
      ) ||
      (node?.type === native.Fragment && [node.props.children].flat().some(containsActions));

    wrapComponent(
      "메시지 작업 모듈",
      isTurnView,
      [
        [
          isMessageActions,
          (fn) => (props) => {
            earlyActions.use();
            shared.messageInfo.use();
            return fn(props) ?? renderStandaloneEarlyRow(props);
          },
        ],
        [
          isTurnView,
          (fn) => (props) => {
            earlyActions.use();
            shared.messageInfo.use();
            const result = fn(props);
            if (
              !earlyActions.get() ||
              !result ||
              props.turn.suppressTurnActions ||
              props.turnActions !== undefined ||
              [result.props.children].flat().some(containsActions)
            ) {
              return result;
            }
            const extra = renderStandaloneEarlyRow({
              conversationId: props.conversationId,
              favoriteSourceMessageIds: props.turn.messageIds,
              actionRowRef: props.actionRowRef,
              assistantItem: props.turn.items?.findLast(
                (item) => item.type === "assistant-message",
              ),
            });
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
      label: "가운데 클릭으로 링크 열기",
      key: "checker-next-chatgpt-new-tab",
      defaultValue: true,
      getServerSnapshot: () => false,
      tooltip: "사이드바와 메뉴에서 가운데 클릭 또는 Ctrl+클릭으로 새 탭을 엽니다.",
      itemKey: "links",
      activeLabel: "가운데 클릭으로 링크 열기",
    });
    const usesLinks = (items) => items.links;
    const branchHrefCtx = createLazyContext();

    const valueOf = (source, ref) => {
      const [id, key] = imported(source, ref, "사이드바 탐색 가져오기");
      let value = runtimeRequire(id)[key];
      for (const part of ref.split(".").slice(2)) value = value?.[part];
      return value;
    };

    read(
      "사이드바 라이브러리 탐색 모듈",
      (s) =>
        s.includes('"library"') &&
        s.includes('"sites"') &&
        s.includes('"automations"') &&
        s.includes('"sidebar"'),
      (exports, source) => {
        const find = (name) =>
          directCalls(
            findExport(
              exports,
              name,
              matchFunction((s) => s.includes(`"${name}"`)),
            )[1].toString(),
          );
        const [, format, location] = single(
          [...find("library").matchAll(/([\w$.]+)\([\w$]+\?\?([\w$.]+)\([\w$]+\),"sidebar"\)/g)],
          "라이브러리 브라우저 주소",
        );
        const [, flag, space, base] = single(
          [...find("sites").matchAll(/\.get\(([\w$.]+)\)\)*\?([\w$.]+):"(\/[^"]+)"/g)],
          "사이트 브라우저 주소",
        );
        const automations = singleRef(find("automations"), /([\w$]+\.[\w$]+)\(\)/g, "자동화 주소");
        const formatLibrary = valueOf(source, format);
        const libraryLocation = valueOf(source, location);
        const spaceEnabled = valueOf(source, flag);
        const sitesPath = valueOf(source, space);
        native.sidebarPaths = {
          "builtin:library": (scope) => formatLibrary(libraryLocation(scope), "sidebar"),
          "builtin:sites": (scope) => (scope.get(spaceEnabled) ? sitesPath : base),
          "builtin:automations": valueOf(source, automations),
        };
      },
      { use: usesLinks, provides: ["sidebarPaths"] },
    );

    const navigationTargets = (s) =>
      s.includes("availableDestinations:") && s.includes("browserHref:");
    let sidebarContext;
    const withHref = (item) => {
      if (item.disabled || item.browserHref != null) return item;
      try {
        const app = item.icon?.props?.entry;
        const path = native.sidebarPaths?.[item.id];
        const browserHref =
          app && item.id === `mcp:${app.id}`
            ? app.path
            : path
              ? path(shared.appScope)
              : native.destinationHref?.(item);
        if (browserHref) return { ...item, browserHref };
      } catch (error) {
        reportOperationFailure(`사이드바 주소 읽기 ${item.id}`, error);
      }
      return item;
    };
    wrapComponent(
      "사이드바 진입점 모듈",
      navigationTargets,
      [
        navigationTargets,
        (fn) => (props) => {
          const enabled = newTab.use();
          const provider = fn(props);
          const { value } = provider.props;
          sidebarContext = provider.type;
          return native.useMemo(
            () =>
              enabled
                ? native.cloneElement(provider, {
                    value: {
                      ...value,
                      availableDestinations: value.availableDestinations.map(withHref),
                    },
                  })
                : provider,
            [provider, enabled],
          );
        },
      ],
      {
        use: usesLinks,
        onExports(_, source) {
          const aliases = new Set(
            Array.from(source.matchAll(/(?<![\w$.])([\w$]+)\("\/[^"\\]*"[,)]/g), (m) =>
              RegExp.escape(m[1]),
            ),
          );
          if (!aliases.size) throw new Error("사이드바 탐색 인터페이스를 찾을 수 없음");
          const call = new RegExp(
            `(?<![\\w$.])(?:${[...aliases].join("|")})` +
              '\\((?:"(/[^"\\\\]*)"|([\\w$]+(?:\\.[\\w$]+)+)|`\\$\\{([\\w$.]+)\\}([^`$]*)`)(?=[,)])',
          );
          native.destinationHref = (item) => {
            const handler = item.onSelect?.toString();
            if (!handler || !source.includes(handler)) return;
            const m = call.exec(handler);
            if (!m) return;
            if (m[1]) return m[1];
            const base = valueOf(source, m[2] ?? m[3]);
            if (typeof base === "string" && base.startsWith("/")) return base + (m[4] ?? "");
          };
        },
      },
    );

    const useSidebarHref = (props) => {
      const direct = props.browserHref ?? props.href;
      if (direct) return direct;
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
      if (destination === "builtin:orbit") return native.dotHref?.("home");
      const orbitPrefix = "builtin:orbit:";
      if (destination.startsWith(orbitPrefix))
        return native.dotHref?.(destination.slice(orbitPrefix.length));
      const item =
        sidebarContext &&
        native.use(sidebarContext)?.availableDestinations.find((entry) => entry.id === destination);
      if (item && !item.disabled) return item.browserHref;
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

    wrapComponent(
      "사이드바 탐색 항목",
      (s) => s.includes('"data-sidebar-destination":'),
      [
        [
          (s) =>
            s.includes("destinationId:") &&
            s.includes('"data-sidebar-destination":') &&
            /\.to\b/.test(s),
          (fn) => (props) => {
            const to =
              newTab.use() &&
              props.to == null &&
              !props.disabled &&
              props.interactive !== false &&
              String(props["aria-disabled"]) !== "true" &&
              useSidebarHref(props);
            return el(
              fn,
              to
                ? { ...props, to, onClick: props.onClick ? sidebarClick(props.onClick) : undefined }
                : props,
            );
          },
        ],
        [
          (s) => s.includes("hasNavigationLink:") && s.includes("onPress:"),
          (fn) => (props) => {
            const href =
              newTab.use() &&
              !props.hasNavigationLink &&
              !props.isDisabled &&
              useSidebarHref(props);
            if (!href) return el(fn, props);
            const [content, ...actions] = Array.isArray(props.children)
              ? props.children
              : [props.children];
            return el(
              fn,
              { ...props, hasNavigationLink: true },
              el(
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
        ],
      ],
      { use: usesLinks },
    );

    wrapComponent(
      "새 채팅 버튼",
      (s) => s.includes("onStartChat:") && s.includes('"sidebar-new-chat"'),
      [
        (s) => s.includes('"data-uniform"') && s.includes("type:"),
        (fn) => (props) => {
          const enabled = newTab.use();
          const button = fn(props);
          const href =
            enabled &&
            button.type === "button" &&
            !button.props.disabled &&
            String(button.props["aria-disabled"]) !== "true" &&
            useSidebarHref(props);
          if (!href) return button;
          const attrs = { ...button.props, href };
          delete attrs.type;
          delete attrs.disabled;
          if (attrs.onClick) attrs.onClick = sidebarClick(attrs.onClick);
          return el("a", attrs);
        },
      ],
      { use: usesLinks },
    );

    hook(
      "드롭다운 메뉴 컴포넌트 모듈",
      (s) =>
        s.includes("--radix-dropdown-menu-content-available-width") &&
        s.includes("FlyoutSubmenuItem:"),
      (exportsObject) => {
        let wrappedItem;
        const originalItem = wrapExport(
          exportsObject,
          "드롭다운 메뉴 항목 컴포넌트",
          (s) => s.includes("focusableWhenDisabled:") && s.includes("keyboardShortcut:"),
          (fn) => {
            wrappedItem = (props) => {
              const enabled = newTab.use();
              const branchHref = branchHrefCtx.use();
              const clickState = native.useRef({ pending: null, modified: false }).current;
              const isBranch = props.children?.props?.id?.endsWith(".branchInNewChat");
              const href =
                enabled &&
                props.href == null &&
                !props.asChild &&
                !props.disabled &&
                (useSidebarHref(props) || (isBranch ? branchHref : undefined));
              if (!href) return el(fn, props);
              return el(fn, {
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
      "dotHref",
      "Dot 이동 주소",
      (s) => s.includes('"/dots"') && s.includes("orbitId"),
      (s) => s.includes("encodeURIComponent") && !s.includes("/thread/"),
      { use: usesLinks },
    );

    bind(
      "projectHref",
      "프로젝트 이동 주소",
      (s) => s.includes('"/g/:projectId/project"'),
      (s) => s.includes("}/project`"),
      { use: usesLinks },
    );

    wrapComponent(
      "분기 메뉴 모듈",
      (s) =>
        s.includes('id:"chatgptConversations.messageActions.more"') &&
        s.includes('id:"chatgptConversations.messageActions.branchInNewChat"'),
      [
        (s) => s.includes('id:"chatgptConversations.messageActions.more"'),
        (fn) => (props) => {
          const enabled = newTab.use();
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
      label: "텍스트 선택 메뉴 숨기기",
      key: POPOVER_KEY,
      defaultValue: false,
      tooltip: "텍스트를 선택하거나 편집할 때 나타나는 플로팅 메뉴를 숨깁니다.",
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
    const currentFakePlan = () => (fakePlanEnabled ? fakePlan : "");

    const planEnumEntry = registerEntry({
      label: "플랜 유형",
      predicate: (s) =>
        s.includes('.FREE="free"') &&
        s.includes('.PRO="pro"') &&
        s.includes('.EDUCATION_CBP="education"'),
      use: usesPlan,
      onDiscover: () => {
        if (isPanelVisible) renderFakePlanControls();
      },
    });

    const loadPlanTypes = () => {
      if (planTypes || !runtimeRequire || !planEnumEntry.id || planEnumEntry.multi) return;
      try {
        planTypes = Object.values(
          findExport(
            runtimeRequire(planEnumEntry.id),
            "플랜 열거형",
            (v) => v?.FREE === "free" && v?.PRO === "pro",
          )[1],
        );
      } catch (error) {
        planEnumEntry.error = `플랜 유형 읽기 실패: ${error}`;
      }
    };

    const renderFakePlanControls = () => {
      loadPlanTypes();
      const select = byId("chatgpt-fake-plan-select");
      const toggle = byId("chatgpt-fake-plan-toggle");
      if (!(select instanceof HTMLSelectElement)) return;
      const valid = Boolean(planTypes?.includes(fakePlan));
      const opts = (planTypes ?? []).map((plan) => createOption(plan));
      if (!valid) opts.unshift(createOption("", planTypes ? "선택하세요" : "불러오는 중…", true));
      select.replaceChildren(...opts);
      select.value = valid ? fakePlan : "";
      select.disabled = !planTypes;
      if (toggle instanceof HTMLInputElement) {
        toggle.checked = fakePlanEnabled && (!planTypes || valid);
        toggle.disabled = !valid && !fakePlanEnabled;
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
        reportOperationFailure("플랜 설정 업데이트", error);
      }
    };

    defineFeature({
      itemKey: "plan",
      active: () => fakePlanEnabled && `플랜 표시: ${fakePlan}`,
      onPanelOpen: renderFakePlanControls,
      row: {
        html: (ui) => `
          <div id="chatgpt-fake-plan-container" class="checker-next-row">
            <span>플랜 <select id="chatgpt-fake-plan-select" class="checker-next-select" style="width:140px;"><option value="" disabled>불러오는 중…</option></select>${ui.help("chatgpt-fake-plan-tooltip", "margin-right:2px;")}</span>
            ${ui.toggleSwitch("chatgpt-fake-plan")}
          </div>`,
        bind(ui) {
          ui.setTooltip(byId("chatgpt-fake-plan-tooltip"), "표시되는 플랜만 바꾸며 모델 목록에는 영향을 주지 않습니다. 일부 기능이 오작동할 수 있습니다.");
          if (!isChatgptMode) return;
          const select = byId("chatgpt-fake-plan-select");
          const toggle = byId("chatgpt-fake-plan-toggle");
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
            localStorage.setItem(FAKE_PLAN_ENABLED_KEY, String(fakePlanEnabled));
            void syncFakePlan();
          });
        },
      },
    });

    hook(
      "요청 클라이언트 모듈",
      (s) => s.includes("CodexRequest:") && s.includes("async safeGet("),
      (exportsObject) => {
        const [, Client] = findExport(
          exportsObject,
          "요청 클라이언트 클래스",
          (v) => typeof v === "function" && typeof v.prototype?.safeGet === "function",
        );
        const rawSafeGet = Client.prototype.safeGet;
        Client.prototype.safeGet = async function (path, ...rest) {
          const res = await rawSafeGet.call(this, path, ...rest);
          const plan = typeof path === "string" ? currentFakePlan() : "";
          if (!plan || !res?.accounts) return res;
          if (path.startsWith("/accounts/check/")) {
            return {
              ...res,
              accounts: Object.fromEntries(
                Object.entries(res.accounts).map(([id, e]) => [
                  id,
                  e?.account ? { ...e, account: { ...e.account, plan_type: plan } } : e,
                ]),
              ),
            };
          }
          if (path.startsWith("/wham/accounts/check") && Array.isArray(res.accounts)) {
            return { ...res, accounts: res.accounts.map((a) => ({ ...a, plan_type: plan })) };
          }
          return res;
        };
      },
      { use: usesPlan },
    );

    wrap(
      "계정 세션 모듈",
      (s) => s.includes("getBrowserChatGptDocumentAuth:") && s.includes("readChatGptTokenClaims:"),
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
    deep_research: ["deep-research", "심층 리서치", 30 * 86_400_000],
    image_gen: ["image-gen", "이미지 생성", 86_400_000],
    file_upload: ["file-upload", "파일 업로드", 3 * 3_600_000],
    paste_text_to_file: ["paste-text-to-file", "텍스트 파일 변환", 3 * 3_600_000],
  };
  const POW_LEVELS = [
    [2, "#F44336", "#d32f2f", "#ff6b6b", "(위험)"],
    [3, "#FFC107", "#ffa000", "#ffd700", "(보통)"],
    [4, "#8BC34A", "#689f38", "#9acd32", "(양호)"],
    [Infinity, "#4CAF50", "#388e3c", "#98fb98", "(매우 좋음)"],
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
      [Math.floor(t / 86_400), "일"],
      [Math.floor((t % 86_400) / 3600), "시간"],
      [Math.floor((t % 3600) / 60), "분"],
      [t % 60, "초"],
    ]
      .filter(([val], idx) => (idx === 0 ? val >= 1 : !omitZero || val > 0))
      .map(([val, unit]) => `${val}${unit}`);
    return parts.length ? parts.join("") : "0초";
  }

  function parseCodexWindows(data) {
    const windows = [];
    const now = Date.now();
    const formatLabel = (name, secs) => {
      if (!Number.isFinite(secs) || secs <= 0) return name;
      const near = (target) => Math.abs(secs - target) <= target * 0.05;
      const period = near(18_000)
        ? "5시간마다"
        : near(2_592_000)
          ? "매월"
          : near(604_800)
            ? "매주"
            : near(86_400)
              ? "매일"
              : `매 ${formatCodexDuration(secs, true)}`;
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
    pushRate(data?.rate_limit, "일반");
    for (const win of data?.chatpass?.windows ?? []) pushWin(win, "ChatPass");
    for (const item of data?.additional_rate_limits ?? []) {
      const raw = item?.limit_name?.trim?.() || "추가 사용량";
      const alias =
        raw === "GPT-5.3-Codex-Spark" ? "Spark" : raw === "gpt-reserve" ? "Reserve Luna" : raw;
      pushRate(item?.rate_limit, alias);
    }
    pushWin(data?.code_review_rate_limit?.primary_window, "코드 리뷰");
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
          usageEl.innerHTML = `${remaining}회${NOT_STARTED_BADGE}`;
        } else usageEl.innerText = `${remaining}회`;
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
          ? "<a href=\"#settings/Usage\">사용량 보기</a>"
          : "한도: ...";
      for (const [idx, win] of metrics.codexWindows.entries()) {
        const row = document.createElement("div");
        if (idx > 0) row.style.marginTop = "8px";
        row.innerHTML = `<div class="codex-window-head"><span>사용: <span class="codex-window-usage"></span></span><span><i class="codex-window-label"></i></span></div><div class="codex-window-track"><div class="codex-window-progress-bar"></div></div>초기화 시간: <span class="codex-window-reset-time">...</span>`;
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
      resetCount.innerText = `${metrics.codexResetCount ?? available.length}회`;
      resetExp.innerText = available
        .map((c, i) => `#${i + 1} 만료: ${formatAbsoluteTime(c.expires_at) || "..."}`)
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
      reportOperationFailure("응답 정보 읽기", error),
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
    const pending = moduleState?.pending ?? ["네이티브 라우트 진입점"];
    const unseen = moduleState?.unseen ?? [];
    const refreshList = moduleState?.refresh ?? [];
    const enabled = moduleInjection.get();
    const refreshNote =
      enabled !== injectionStarted
        ? enabled
          ? `페이지를 새로고침하면 모듈 주입이 활성화됩니다:\n${items}`
          : "페이지를 새로고침하면 모듈 주입이 비활성화됩니다."
        : refreshList.length
          ? `새로고침 후 활성화:\n${refreshList.map((item) => `• ${item}`).join("\n")}`
          : null;

    let [label, color] = ["미완료", "#bbbbbb"];
    if (errors.length) [label, color] = ["실패", "#ff6b6b"];
    else if (refreshNote) [label, color] = ["새로고침 필요", "#ffd700"];
    else if (!enabled) [label, color] = ["꺼짐", "#bbbbbb"];
    else if (loading) [label, color] = ["불러오는 중", "#bbbbbb"];
    else if (moduleState?.delivered && !pending.length)
      [label, color] = [unseen.length ? "준비 완료" : "성공", "#98fb98"];

    const notes = [...errors];
    if (refreshNote) notes.push(refreshNote);
    if (label === "꺼짐") notes.push("모듈 주입이 비활성화되어 있습니다.");
    if (injectionStarted) {
      if (loading) notes.push("페이지 모듈을 불러오는 중입니다.");
      if (pending.length) notes.push(`연결 대기:\n${pending.map((p) => `• ${p}`).join("\n")}`);
      if (unseen.length) notes.push(`컴포넌트 일치 대기:\n${unseen.map((p) => `• ${p}`).join("\n")}`);
      if (label === "성공") notes.push(`현재 페이지에 주입됨:\n${items}`);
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
      "값이 클수록 ChatGPT가 현재 IP의 위험도를 낮게 본다는 뜻입니다. 숫자를 클릭하면 16진수와 10진수 표시를 전환합니다.",
    "codex-tooltip":
      "첫 사용 시점부터 주기가 시작됩니다. 일반 한도는 Codex, Work 등에 쓰이며, ChatPass 한도는 연결된 외부 앱에서 사용됩니다.",
    "codex-credits-tooltip": "별도로 구매한 크레딧으로, Codex 작업에 사용할 수 있습니다.",
    "features-tooltip": "페이지를 새로고침하면 적용됩니다.",
    "chatgpt-runtime-model-tooltip": "임의로 변경하면 보안 제한이 걸릴 수 있습니다.",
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
          `<div id="${id}-section" class="checker-next-section" style="display:none"><div class="checker-next-section checker-next-title"><strong>${title}</strong></div>남은 횟수: <span id="${id}-usage">...</span><br>초기화 시간: <span id="${id}-reset-time">...</span></div>`,
      )
      .join("");

    const wrapper = document.createElement("div");
    wrapper.style.padding = "10px";
    wrapper.innerHTML = `
      <style>${PANEL_CSS}</style>
      <div id="pow-section">
        <div class="checker-next-title"><strong>ChatGPT</strong></div>
        PoW 난이도: <button type="button" id="difficulty" aria-describedby="checker-next-tooltip-box">...</button><span id="difficulty-level" style="margin-left:3px"></span>${ui.help("difficulty-tooltip")}<br>
        <span id="persona-container" style="display:block">사용자 유형: <span id="persona">...</span></span>
        <span id="user-region-container" style="display:block">사용자 지역: <span id="user-region">...</span></span>
        <span id="locale-info-container" style="display:block">시간대/언어: <span id="locale-info">...</span></span>
      </div>
      <div id="chatgpt-runtime-model-section" class="checker-next-section">
        <div style="margin-bottom:4px;"><strong>모델</strong>${ui.help("chatgpt-runtime-model-tooltip")}</div>
        <div id="chatgpt-runtime-model-grid">
          <label for="chatgpt-runtime-origin">모드</label>
          <select id="chatgpt-runtime-origin"><option value="chat">Chat</option><option value="work">Work</option><option value="dot" hidden>Dot</option></select>
          <label for="chatgpt-runtime-model">모델</label>
          <select id="chatgpt-runtime-model"><option value="" disabled selected>불러오는 중…</option><option value="${CUSTOM_OPTION}">사용자 지정…</option></select>
          <label for="chatgpt-runtime-thinking">추론</label>
          <select id="chatgpt-runtime-thinking"><option value="" disabled selected>불러오는 중…</option><option value="${CUSTOM_OPTION}">사용자 지정…</option></select>
        </div>
        <div id="chatgpt-runtime-error" hidden></div>
      </div>${quotaHtml}
      <div id="memory-section" class="checker-next-section" style="display:none">
        <div class="checker-next-section checker-next-title"><strong>모델 메모리</strong></div>
        메모리 용량: <span id="memory-usage">...</span>
      </div>
      <div id="codex-section" class="checker-next-section" style="display:none">
        <div class="codex-section-title" style="margin-bottom:8px;"><strong>Codex</strong>${ui.help("codex-tooltip")}</div>
        <div id="codex-windows-container"></div>
        <div id="codex-credits-container" class="checker-next-section" style="display:none;">
          <div class="checker-next-title"><strong>크레딧</strong>${ui.help("codex-credits-tooltip")}</div>
          남은 크레딧: <span id="codex-credits-value">...</span>
        </div>
        <div id="codex-reset-credits-container" class="checker-next-section" style="display:none;">
          <div class="checker-next-title"><strong>초기화 기회</strong></div>
          사용 가능 횟수: <span id="codex-reset-credits-count">...</span>
          <div id="codex-reset-credits-expirations" style="margin-top:2px;white-space:pre-line;"></div>
          <a id="codex-reset-credits-link" href="${isCodexMode ? "/#settings/Usage" : "#settings/Usage"}" style="display:none;margin-top:2px;">만료 시간 보기</a>
        </div>
      </div>
      <div id="features-section" class="checker-next-section" style="display:none">
        <div class="checker-next-section checker-next-title"><strong>기능</strong>${ui.help("features-tooltip")}</div>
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
    else domGuard.observe(document.body, { childList: true });
  })();
})();
