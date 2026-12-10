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

  const MODE_CHATGPT = "chatgpt";
  const MODE_CODEX = "codex";
  const pageWindow = unsafeWindow;
  const currentPageMode = pageWindow.location.pathname.startsWith("/codex")
    ? MODE_CODEX
    : MODE_CHATGPT;
  const isChatgptMode = currentPageMode === MODE_CHATGPT;
  const isCodexMode = currentPageMode === MODE_CODEX;
  const CHATGPT_POW_RADIX_KEY = "checker-next-chatgpt-pow-radix";
  const CHATGPT_FAKE_PLAN_KEY = "checker-next-chatgpt-fake-plan";
  const CHATGPT_FAKE_PLAN_ENABLED_KEY = "checker-next-chatgpt-fake-plan-enabled";
  const CHATGPT_MODULE_INJECTION_ENABLED_KEY = "checker-next-chatgpt-module-injection-enabled";
  const CHATGPT_NEW_TAB_KEY = "checker-next-chatgpt-new-tab";
  const CHATGPT_NEW_TAB_EVENT = "checker-next-new-tab";
  const CHATGPT_COPY_BUTTON_ENABLED_KEY = "checker-next-chatgpt-copy-button-enabled";
  const CHATGPT_COPY_DETAILS_KEY = "checker-next-chatgpt-copy-details";
  const CHATGPT_COPY_RAW_KEY = "checker-next-chatgpt-copy-raw";
  const CHATGPT_COPY_EVENT = "checker-next-copy";
  const CHATGPT_MESSAGE_INFO_KEY = "checker-next-chatgpt-message-info";
  const CHATGPT_MESSAGE_INFO_EVENT = "checker-next-message-info";
  const CHATGPT_EARLY_ACTIONS_KEY = "checker-next-chatgpt-early-actions";
  const CHATGPT_EARLY_ACTIONS_EVENT = "checker-next-early-actions";
  const CHATGPT_PASTE_MODE_KEY = "checker-next-chatgpt-paste-mode";
  const CHATGPT_PASTE_MODES = {
    auto: "文本优先",
    text: "仅文本",
    file: "仅附件",
    native: "原版",
  };
  const CHATGPT_APPROVAL_KEY = "checker-next-chatgpt-approval";
  const CHATGPT_APPROVAL_EVENT = "checker-next-approval";
  const CHATGPT_AUTO_COLLAPSE_KEY = "checker-next-chatgpt-auto-collapse";
  const CHATGPT_SELECTION_POPOVER_DISABLED_KEY = "checker-next-chatgpt-selection-popover-disabled";
  const CHATGPT_RUNTIME_MODEL_STATE_EVENT = "checker-next-runtime-model-state";
  const CHATGPT_RUNTIME_MODEL_REQUEST_EVENT = "checker-next-runtime-model-request";
  const CHATGPT_RUNTIME_MODEL_SET_EVENT = "checker-next-runtime-model-set";
  const CHATGPT_RUNTIME_CUSTOM_VALUE = "__checker_next_custom__";

  function createSignal(initialValue) {
    let value = initialValue;
    const listeners = new Set();
    return {
      get: () => value,
      set(next) {
        if (Object.is(value, next)) return;
        value = next;
        for (const listener of listeners) listener();
      },
      notify() {
        for (const listener of listeners) listener();
      },
      subscribe(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  }

  let powDifficulty = "...";
  let powRadix = localStorage.getItem(CHATGPT_POW_RADIX_KEY) === "16" ? 16 : 10;
  let chatgptModuleInjectionEnabled =
    isChatgptMode && localStorage.getItem(CHATGPT_MODULE_INJECTION_ENABLED_KEY) !== "false";
  let chatgptNewTabEnabled = isChatgptMode && localStorage.getItem(CHATGPT_NEW_TAB_KEY) !== "false";
  let chatgptCopyButtonEnabled =
    isChatgptMode && localStorage.getItem(CHATGPT_COPY_BUTTON_ENABLED_KEY) !== "false";
  let chatgptCopyDetailsEnabled =
    isChatgptMode && localStorage.getItem(CHATGPT_COPY_DETAILS_KEY) === "true";
  let chatgptCopyRawEnabled =
    isChatgptMode && localStorage.getItem(CHATGPT_COPY_RAW_KEY) === "true";
  let chatgptMessageInfoEnabled =
    isChatgptMode && localStorage.getItem(CHATGPT_MESSAGE_INFO_KEY) !== "false";
  let chatgptEarlyActionsEnabled =
    isChatgptMode && localStorage.getItem(CHATGPT_EARLY_ACTIONS_KEY) !== "false";
  let chatgptPasteMode = localStorage.getItem(CHATGPT_PASTE_MODE_KEY);
  if (!Object.hasOwn(CHATGPT_PASTE_MODES, chatgptPasteMode)) chatgptPasteMode = "auto";
  let chatgptApprovalEnabled =
    isChatgptMode && localStorage.getItem(CHATGPT_APPROVAL_KEY) !== "false";
  let chatgptAutoCollapseEnabled =
    isChatgptMode && localStorage.getItem(CHATGPT_AUTO_COLLAPSE_KEY) !== "false";
  let chatgptSelectionPopoverDisabled =
    isChatgptMode && localStorage.getItem(CHATGPT_SELECTION_POPOVER_DISABLED_KEY) === "true";
  let chatgptFakePlanValue = isChatgptMode
    ? localStorage.getItem(CHATGPT_FAKE_PLAN_KEY) || "pro"
    : "pro";
  let chatgptFakePlanEnabled =
    isChatgptMode && localStorage.getItem(CHATGPT_FAKE_PLAN_ENABLED_KEY) === "true";
  const newTabSignal = createSignal(chatgptNewTabEnabled);
  const copySignal = createSignal(chatgptCopyButtonEnabled);
  const messageInfoSignal = createSignal(chatgptMessageInfoEnabled);
  const earlyActionsSignal = createSignal(chatgptEarlyActionsEnabled);
  const approvalSignal = createSignal(chatgptApprovalEnabled);
  let runtimeModelController = null;
  let runtimeBridge = null;
  let chatgptSelectionPopoverStyle;
  let userRegionValue = null;
  let billingCurrency = null;
  let chatgptRuntimeModelState;
  let chatgptRuntimeEnvironmentState;
  let chatgptPlanTypes;
  let chatgptModuleInjectionStarted = false;
  let chatgptModuleState;
  let refreshChatgptModuleState = updateChatgptInjectionStatus;
  let chatgptInjectionFailure;
  const chatgptReportedFailures = new Set();

  if (isChatgptMode) {
    if (chatgptModuleInjectionEnabled) installChatgptModuleInjection();
    chatgptSelectionPopoverStyle = GM_addElement("style", {
      media: chatgptSelectionPopoverDisabled ? "all" : "not all",
      textContent:
        '[role="presentation"].pointer-events-auto.w-fit.max-w-full.overflow-hidden:is(.pointer-events-none.w-max.fixed > *, .flex-wrap) { display: none !important; }',
    });
  }
  const NOT_STARTED_BADGE = '<span style="color:#9ca3af"> (未开始)</span>';

  function compileChatgptModule(source) {
    const script = document.createElement("script");
    script.nonce = document.querySelector("script[nonce]")?.nonce ?? "";
    script.textContent = `"use strict";globalThis.__checkerNextModule=Object.values({${source}})[0];`;
    try {
      document.head.append(script);
      const factory = pageWindow.__checkerNextModule;
      if (typeof factory !== "function") throw new Error("页面未能执行模块补丁");
      return factory;
    } finally {
      script.remove();
      delete pageWindow.__checkerNextModule;
    }
  }

  function installChatgptModuleInjection() {
    chatgptModuleInjectionStarted = true;
    const prototype = pageWindow.Function.prototype;
    const original = prototype.call;
    let runtime;
    const install = (require) => {
      if (typeof require.ir !== "function") throw new Error("原生模块加载接口未找到");
      const rawModules = require.m;
      const rawFactories = new Map();
      const moduleControllers = new Map();
      const bootstrap = new Set(Object.keys(rawModules));
      const chunks = new Map();
      const routes = new Map();
      const loads = new Map();
      const loadErrors = new Map();
      let initialRoutes;
      let router;
      let stopRouter;
      let scheduled = false;

      const defineConfigurable = (exportsObject, getters, values) => {
        if (getters) {
          for (const key of Object.keys(getters)) {
            if (!Object.hasOwn(exportsObject, key)) {
              Object.defineProperty(exportsObject, key, {
                configurable: true,
                enumerable: true,
                get: getters[key],
              });
            }
          }
        }
        if (values) {
          for (const key of Object.keys(values)) {
            if (!Object.hasOwn(exportsObject, key)) {
              Object.defineProperty(exportsObject, key, {
                configurable: true,
                enumerable: true,
                writable: true,
                value: values[key],
              });
            }
          }
        }
      };
      const configurableRequire = new Proxy(require, {
        get(target, prop, receiver) {
          return prop === "d" ? defineConfigurable : Reflect.get(target, prop, receiver);
        },
      });

      const schedule = () => {
        if (scheduled) return;
        scheduled = true;
        queueMicrotask(publish);
      };
      const ALL_PAGES = ["home", "chat", "dot"];
      const isEntryEnabled = (entry) =>
        !entry.use || ALL_PAGES.some((page) => Boolean(entry.use(getChatgptModuleItems(page), page)));
      const { entries, resetComponents } = createChatgptFeatureSystem(require, isEntryEnabled);
      const url = (value) => new URL(value, pageWindow.location.href).href;
      const assetId = (value) => {
        const id = new URL(value, pageWindow.location.href).pathname.match(
          /\/(\d+)\.[^/]+\.js$/,
        )?.[1];
        if (!id) throw new Error(`原生模块资源标识未识别：${value}`);
        return id;
      };
      const remember = (namespace) => {
        if (!namespace?.__webpack_modules__) return;
        try {
          if (!Array.isArray(namespace.__rspack_esm_ids)) throw new Error("原生模块资源标识未提供");
          for (const id of namespace.__rspack_esm_ids) {
            chunks.set(String(id), namespace.__webpack_modules__);
          }
        } catch (error) {
          reportChatgptInjectionFailure(`原生模块登记失败：${error}`);
        }
      };
      const inspect = () => {
        const manifest = pageWindow.__reactRouterManifest;
        const ids = router?.state.matches.map(({ route }) => route.id) ?? initialRoutes;
        if (!ids?.length) {
          return {
            delivered: false,
            pending: ["原生路由入口"],
            loading: [],
            errors: [],
          };
        }
        const files = new Set();
        for (const id of ids) {
          const route = manifest?.routes?.[id];
          if (!route) throw new Error(`原生路由定义未找到：${id}`);
          for (const file of [
            route.module,
            route.clientLoaderModule,
            route.clientActionModule,
            ...(route.imports ?? []),
          ]) {
            if (file) files.add(url(file));
          }
        }
        const pending = ids.filter((id) => !routes.has(id));
        const loading = [...loads.keys()]
          .filter((file) => files.has(file))
          .map((file) => new URL(file).pathname);
        const errors = [...loadErrors]
          .filter(([file]) => files.has(file))
          .map(([file, error]) => `${file} 加载失败：${error}`);
        if (pending.length || loading.length) return { delivered: false, pending, loading, errors };
        const candidates = new Set(bootstrap);
        // 入口清单首项是运行时，其余资源通过 C 登记模块。
        const runtimeUrl = url(manifest.entry.imports[0]);
        for (const file of files) {
          if (file === runtimeUrl) continue;
          for (const id of Object.keys(chunks.get(assetId(file)) ?? {})) candidates.add(id);
        }
        for (const id of ids) {
          const modules = routes.get(id)?.__webpack_modules__;
          if (!modules) throw new Error(`原生路由模块结构未识别：${id}`);
          for (const key of Object.keys(modules)) candidates.add(key);
        }
        const page = getChatgptPage(router?.state.location.pathname);
        const items = getChatgptModuleItems(page);
        const refresh = [];
        for (const entry of entries) {
          if (entry.page !== undefined && entry.page !== page) continue;
          const feature = entry.use?.(items, page);
          if (entry.use && !feature) continue;
          const prefix = feature ? `${feature}：` : "";
          if (entry.error) errors.push(prefix + entry.error);
          else if (entry.id === undefined || !candidates.has(entry.id)) {
            errors.push(`${prefix}${entry.label}匹配到 0 个结果`);
          } else if (entry.needsRefresh) {
            refresh.push(feature || entry.label);
          } else if (!entry.ready) pending.push(prefix + entry.label);
        }
        return { delivered: true, pending, loading, errors, refresh: [...new Set(refresh)] };
      };
      function publish() {
        scheduled = false;
        try {
          chatgptModuleState = inspect();
        } catch (error) {
          chatgptModuleState = {
            delivered: true,
            pending: [],
            loading: [],
            errors: [String(error)],
            refresh: [],
          };
        }
        for (const error of chatgptModuleState.errors) {
          reportChatgptFailure(`模块注入失败：${error}`);
        }
        updateChatgptInjectionStatus();
      }
      const markReady = (entry) => {
        entry.ready = true;
        entry.error = undefined;
        for (const resume of entry.consumers ?? []) resume();
        schedule();
      };
      const activateModule = (id) => {
        let controller = moduleControllers.get(id);
        if (!controller) {
          const factory = rawFactories.get(id);
          const target = { id, source: factory.toString(), factory };
          const matched = entries.filter((entry) => entry.matches?.has(id));
          const applied = new Set();
          const pending = new Set();
          const exportEntries = [];
          const waiting = new Set();
          const advance = (executing = false) => {
            let changed = false;
            for (const entry of pending) {
              const missing = entry.after?.find((dependency) => !dependency.ready);
              if (missing && !executing) continue;
              pending.delete(entry);
              applied.add(entry);
              try {
                if (entry.multi) throw new Error(`${entry.label}匹配到多个模块`);
                if (missing) throw new Error(`${missing.label}尚未挂接`);
                if (entry.transform) {
                  const draft = {
                    id,
                    source: target.source,
                    declarations: target.declarations,
                  };
                  entry.transform(draft);
                  if (draft.source !== target.source) {
                    target.source = draft.source;
                    target.declarations = undefined;
                    changed = true;
                  } else {
                    target.declarations = draft.declarations;
                  }
                }
                if (entry.onExports) exportEntries.push(entry);
                if (entry.eager) {
                  queueMicrotask(() => {
                    try {
                      require(id);
                    } catch (error) {
                      entry.ready = false;
                      entry.error = `读取${entry.label}失败：${error}`;
                      schedule();
                    }
                  });
                }
                markReady(entry);
              } catch (error) {
                entry.ready = false;
                entry.error = `${entry.label}挂接失败：${error}`;
                schedule();
              }
            }
            if (changed) {
              try {
                target.factory = compileChatgptModule(target.source);
              } catch (error) {
                for (const entry of applied) {
                  if (entry.transform && entry.ready) {
                    entry.ready = false;
                    entry.error = `${entry.label}挂接失败：${error}`;
                  }
                }
                schedule();
              }
            }
            if (!pending.size) for (const dep of waiting) dep.consumers.delete(advance);
          };
          function intercepted(module, exports) {
            if (pending.size) advance(true);
            const result = Reflect.apply(target.factory, this, [
              module,
              exports,
              configurableRequire,
            ]);
            for (const entry of exportEntries) {
              if (entry.id !== id || entry.error) continue;
              try {
                entry.onExports(module.exports, id);
              } catch (error) {
                entry.ready = false;
                entry.error = `${entry.label}挂接失败：${error}`;
                schedule();
              }
            }
            return result;
          }
          controller = {
            intercepted,
            sync() {
              for (const entry of matched) {
                if (!(entry.transform || entry.onExports) || !isEntryEnabled(entry)) continue;
                if (applied.has(entry) || pending.has(entry)) continue;
                if (Object.hasOwn(require.c, id)) {
                  entry.needsRefresh = true;
                  continue;
                }
                pending.add(entry);
                for (const dep of entry.after ?? []) {
                  if (!dep.ready) {
                    dep.consumers ??= new Set();
                    dep.consumers.add(advance);
                    waiting.add(dep);
                  }
                }
              }
              if (pending.size) advance();
            },
          };
          moduleControllers.set(id, controller);
        }
        controller.sync();
        return controller.intercepted;
      };
      const discover = (id, factory) => {
        if (rawFactories.get(id) === factory) return rawModules[id];
        rawFactories.set(id, factory);
        const source = factory.toString();
        let needsIntercept = false;
        for (const entry of entries) {
          if (!entry.predicate(source)) continue;
          entry.matches ??= new Set();
          entry.matches.add(id);
          if (entry.id === undefined) entry.id = id;
          else if (entry.id !== id) entry.multi = true;
          if (!entry.transform && !entry.onExports) {
            if (entry.multi) {
              entry.ready = false;
              entry.error = `${entry.label}挂接失败：Error: ${entry.label}匹配到多个模块`;
            } else {
              markReady(entry);
            }
          } else if (isEntryEnabled(entry)) {
            needsIntercept = true;
          }
        }
        return needsIntercept ? activateModule(id) : factory;
      };
      const syncActiveEntries = () => {
        resetComponents();
        for (const entry of entries) {
          if (!isEntryEnabled(entry)) {
            entry.needsRefresh = false;
            continue;
          }
          if (entry.multi) {
            entry.ready = false;
            entry.error = `${entry.label}挂接失败：Error: ${entry.label}匹配到多个模块`;
            continue;
          }
          if (!entry.transform && !entry.onExports) {
            if (entry.id !== undefined) markReady(entry);
            continue;
          }
          if (entry.id === undefined) continue;
          if (!moduleControllers.has(entry.id) && Object.hasOwn(require.c, entry.id)) {
            entry.needsRefresh = true;
          } else {
            entry.needsRefresh = false;
            const intercepted = activateModule(entry.id);
            if (rawModules[entry.id] !== intercepted) rawModules[entry.id] = intercepted;
          }
        }
        schedule();
      };
      refreshChatgptModuleState = syncActiveEntries;
      for (const [id, factory] of Object.entries(rawModules)) rawModules[id] = discover(id, factory);
      require.m = new Proxy(rawModules, {
        set(target, id, factory) {
          target[id] = discover(id, factory);
          return true;
        },
      });
      const register = require.C;
      require.C = function (namespace) {
        const result = register.call(this, namespace);
        remember(namespace);
        return result;
      };
      const importModule = require.ir;
      require.ir = function (resource) {
        const promise = importModule.call(this, resource);
        const manifest = pageWindow.__reactRouterManifest;
        const file = new URL(
          resource,
          manifest ? url(manifest.entry.imports[0]) : pageWindow.location.href,
        ).href;
        loads.set(file, promise);
        loadErrors.delete(file);
        schedule();
        promise.then(
          (namespace) => {
            remember(namespace);
            if (loads.get(file) === promise) {
              loads.delete(file);
              loadErrors.delete(file);
            }
            schedule();
          },
          (error) => {
            if (loads.get(file) === promise) {
              loads.delete(file);
              loadErrors.set(file, String(error));
            }
            schedule();
          },
        );
        return promise;
      };
      const observe = (name, receive) => {
        let value;
        const set = (next) => {
          value = next;
          try {
            value = receive(next);
          } catch (error) {
            reportChatgptInjectionFailure(`原生入口接入失败：${name}：${error}`);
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
        initialRoutes = Object.keys(value);
        routes.clear();
        for (const [id, namespace] of Object.entries(value)) {
          remember(namespace);
          routes.set(id, namespace);
        }
        return new Proxy(value, {
          set(target, id, namespace) {
            target[id] = namespace;
            remember(namespace);
            routes.set(id, namespace);
            schedule();
            return true;
          },
        });
      });
      observe("__reactRouterDataRouter", (value) => {
        stopRouter?.();
        router = value;
        stopRouter = router.subscribe(schedule);
        return value;
      });
      schedule();
    };
    const hook = new Proxy(original, {
      apply(target, factory, args) {
        const [receiver, module, exports, require] = args;
        if (
          !runtime &&
          typeof require === "function" &&
          typeof require.C === "function" &&
          require.m?.[module?.id] === factory &&
          require.c?.[module.id] === module &&
          receiver === exports &&
          exports === module.exports
        ) {
          runtime = require;
          if (prototype.call === hook) prototype.call = original;
          try {
            install(require);
          } catch (error) {
            reportChatgptInjectionFailure(error);
          }
          return Reflect.apply(require.m[module.id], receiver, args.slice(1));
        }
        return Reflect.apply(target, factory, args);
      },
    });
    prototype.call = hook;
  }

  function createChatgptFeatureSystem(require, isEntryEnabled) {
    const api = "globalThis.__checkerNextRuntimeModelBridge";
    const entries = [];
    const componentRules = [];
    let resolvedComponents = new WeakMap();
    const resetComponents = () => {
      resolvedComponents = new WeakMap();
    };
    const bindings = {};
    const native = new Proxy(
      {},
      {
        get(target, name) {
          if (name in target) return target[name];
          return bindings[name]?.();
        },
      },
    );
    const shared = {
      appScope: null,
      homeScope: null,
      conversations: new Map(),
      headerExtensions: [],
      renderAssistantInfo: null,
      assistantSlots: [],
      assistantActionsContext: null,
    };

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
      const byValue = new Map();
      for (const [key, value] of matches) {
        let keys = byValue.get(value);
        if (!keys) {
          keys = [];
          byValue.set(value, keys);
        }
        keys.push(key);
      }
      const [value, keys] = single([...byValue.entries()], label);
      return [keys, value];
    };
    const matchFunction = (select) => (value, key) =>
      typeof value === "function" &&
      (typeof select === "string" ? key === select : select(value.toString(), value, key));
    const wrapExport = (exportsObject, label, select, createWrapper) => {
      const [keys, fn] = findExport(exportsObject, label, matchFunction(select));
      const wrapped = createWrapper(fn);
      for (const key of keys) {
        Object.defineProperty(exportsObject, key, {
          configurable: true,
          enumerable: true,
          get: () => wrapped,
        });
      }
      return fn;
    };
    const parseExportGetters = (source) => {
      const header = source.match(/^[^(]+\([^,]+,([^,]+),([^)]*)\)\{/);
      if (!header) return {};
      const [, exportsName, requireName] = header;
      const match = source.match(
        new RegExp(
          `${RegExp.escape(requireName)}\\.d\\(${RegExp.escape(exportsName)},\\{([^{}]*)\\}`,
        ),
      );
      if (!match) return {};
      return Object.fromEntries(
        [...match[1].matchAll(/(?:^|,)([\w$]+):\(\)=>([\w$.]+)/g)].map((entry) => [
          entry[1],
          entry[2],
        ]),
      );
    };
    const imported = (source, reference, label) => {
      const [namespace, key] = reference.split(".");
      const [, id] = single(
        [
          ...source.matchAll(
            new RegExp(`(?<![\\w$])${RegExp.escape(namespace)}=[\\w$]+\\("([^"]+)"\\)`, "g"),
          ),
        ],
        label,
      );
      return [id, key];
    };
    const localNamespace = (source, moduleId, label) => {
      const [, requireName] = source.match(/^[^(]+\([^,]+,[^,]+,([^)]*)\)\{/);
      const [, namespace] = single(
        [
          ...source.matchAll(
            new RegExp(
              `([\\w$]+)=${RegExp.escape(requireName)}\\("${RegExp.escape(moduleId)}"\\)`,
              "g",
            ),
          ),
        ],
        label,
      );
      return namespace;
    };
    const declarations = (target) => {
      if (!target.declarations) {
        const names = [
          ...new Set(
            [...target.source.matchAll(/\bfunction\s+([\w$]+)\(/g)].map((match) => match[1]),
          ),
        ];
        const getters = names.length
          ? compileChatgptModule(
              target.source.replace(
                "{",
                `{return {${names.map((name) => `${JSON.stringify(name)}:()=>${name}`).join(",")}};`,
              ),
            )()
          : {};
        target.declarations = {};
        for (const [name, get] of Object.entries(getters)) {
          try {
            const value = get();
            if (typeof value === "function") target.declarations[name] = value;
          } catch (error) {
            if (error.name !== "ReferenceError") throw error;
          }
        }
      }
      return target.declarations;
    };
    const declared = (target, label, predicate) =>
      single(
        Object.entries(declarations(target)).filter(([, fn]) => predicate(fn.toString())),
        label,
      )[0];
    const append = (target, addition) => {
      target.source = `${target.source.slice(0, -1)};${addition}}`;
      target.declarations = undefined;
    };
    const replace = (target, from, to) => {
      if (!target.source.includes(from)) throw new Error("原生函数定义未匹配");
      target.source = target.source.replace(from, () => to);
      target.declarations = undefined;
    };

    const registerEntry = (entry) => {
      for (const name of entry.provides ?? []) {
        bindings[name] = () => {
          if (!entry.id) return undefined;
          delete bindings[name];
          require(entry.id);
          return native[name];
        };
      }
      entries.push(entry);
      return entry;
    };
    const hook = (label, predicate, onExports, options = {}) =>
      registerEntry({
        label,
        predicate,
        onExports,
        page: options.page,
        use: options.use,
        after: options.after,
        eager: options.eager,
        provides: options.provides,
      });
    const bind = (name, label, predicate, select, options = {}) => {
      let cachedKey;
      const matcher = options.raw ? select : matchFunction(select);
      const entry = hook(
        label,
        predicate,
        (exportsObject) => {
          const [[key]] = findExport(exportsObject, label, matcher);
          cachedKey = key;
        },
        options,
      );
      bindings[name] = () => {
        if (!entry.id) return undefined;
        const exportsObject = require(entry.id);
        cachedKey ??= findExport(exportsObject, label, matcher)[0][0];
        return exportsObject[cachedKey];
      };
      return entry;
    };
    const wrap = (label, predicate, select, createWrapper, options = {}) =>
      hook(
        label,
        predicate,
        (exportsObject) => {
          wrapExport(exportsObject, label, select, createWrapper);
        },
        options,
      );
    const patchSource = (label, predicate, transform, options = {}) =>
      registerEntry({
        label,
        predicate,
        transform,
        onExports: options.onExports,
        page: options.page,
        use: options.use,
        after: options.after,
        provides: options.provides,
      });
    const wrapComponent = (label, predicate, rules, options = {}) => {
      const pairs = typeof rules === "function" ? [[rules, options.wrap]] : rules;
      const entry = registerEntry({
        label,
        predicate,
        page: options.page,
        use: options.use,
        after: options.after,
        provides: options.provides,
      });
      for (const [matchComponent, createWrapper] of pairs) {
        componentRules.push({ entry, matchComponent, createWrapper });
      }
      return entry;
    };
    const resolveComponentType = (type) => {
      if (typeof type !== "function") {
        if (type && typeof type === "object" && typeof type.type === "function") {
          const cachedMemo = resolvedComponents.get(type);
          if (cachedMemo) return cachedMemo;
          const inner = resolveComponentType(type.type);
          const nextMemo = inner === type.type ? type : { ...type, type: inner };
          resolvedComponents.set(type, nextMemo);
          return nextMemo;
        }
        return type;
      }
      const cached = resolvedComponents.get(type);
      if (cached) return cached;
      let source;
      let current = type;
      for (const rule of componentRules) {
        if (!isEntryEnabled(rule.entry)) continue;
        if (rule.entry.after?.some((dep) => !dep.ready)) continue;
        source ??= Function.prototype.toString.call(type);
        if (rule.matchComponent(source, type)) {
          current = rule.createWrapper(current);
        }
      }
      resolvedComponents.set(type, current);
      resolvedComponents.set(current, current);
      return current;
    };
    const bindModuleRef = (name, [moduleId, exportKey]) => {
      bindings[name] = () => require(moduleId)[exportKey];
    };

    const afterCall = (fn, callback) => {
      function wrapped(...args) {
        const result = fn.apply(this, args);
        try {
          callback(args, result);
        } catch (error) {
          reportChatgptOperationFailure("读取原生状态", error);
        }
        return result;
      }
      return wrapped;
    };
    const observeComponent = (fn, Observer) =>
      function (props) {
        return native.createElement(
          native.Fragment,
          null,
          native.createElement(fn, props),
          native.createElement(native.ErrorBoundary, null, native.createElement(Observer, props)),
        );
      };
    const createStoreHook = (eventName, getSnapshot) => {
      const subscribe = (listener) => {
        pageWindow.addEventListener(eventName, listener);
        return () => pageWindow.removeEventListener(eventName, listener);
      };
      return () => native.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
    };
    const useSignal = (signal) => () =>
      native.useSyncExternalStore(signal.subscribe, signal.get, signal.get);

    let watchedEnvironmentScope;
    let stopWatchingEnvironment;
    const watchEnvironment = () => {
      const key = native.intl;
      const scope = shared.appScope;
      if (!scope || !key || watchedEnvironmentScope?.node === scope.node) return;
      stopWatchingEnvironment?.();
      try {
        stopWatchingEnvironment = scope.watch((current) => {
          try {
            const intl = current.get(key);
            if (!intl) return;
            const timeZone = intl
              .formatDateToParts(Date.now(), { timeZoneName: "short" })
              .find((part) => part.type === "timeZoneName")?.value;
            chatgptRuntimeEnvironmentState = {
              timeZone: timeZone ?? null,
              locale: intl.locale ?? null,
            };
            updateChatgptLocaleInfo();
          } catch (error) {
            reportChatgptOperationFailure("读取地区与时区", error);
          }
        });
        watchedEnvironmentScope = scope;
      } catch (error) {
        reportChatgptOperationFailure("订阅地区与时区", error);
      }
    };

    const bridge = {
      register(values) {
        Object.assign(native, values);
        if (values.Component && !native.ErrorBoundary) {
          native.ErrorBoundary = class extends values.Component {
            state = { failed: false };
            static getDerivedStateFromError() {
              return { failed: true };
            }
            componentDidCatch(error) {
              reportChatgptOperationFailure("渲染增强组件", error);
            }
            render() {
              return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
            }
          };
        }
        if (values.intl) queueMicrotask(watchEnvironment);
      },
      formatDateToParts(value, options) {
        const key = native.intl;
        return key ? shared.appScope?.get(key)?.formatDateToParts(value, options) : undefined;
      },
      refreshAccounts() {
        return shared.appScope?.queryClient.invalidateQueries(
          {
            predicate: ({ queryKey: [category, key] }) =>
              (category === "accounts" && key === "check") ||
              (category === "usage-settings" && key === "accounts-check"),
          },
          { throwOnError: true },
        );
      },
    };
    pageWindow.__checkerNextRuntimeModelBridge = bridge;
    runtimeBridge = bridge;

    const isUserMessageComponent = (source) =>
      source.includes('"user-message"') && /sentAtMs:[\w$]+\.sentAtMs\b/.test(source);
    const isMessageActionsComponent = (source) =>
      source.includes("assistantItem:") && source.includes("copyText:");
    const isTurnViewComponent = (source) =>
      source.includes("favoriteSourceMessageIds:") &&
      source.includes(".messageIds") &&
      source.includes("imageItems:");
    const messageModule = (source) =>
      source.includes("getCopyHtml") && source.includes("sourcesAction:");
    const findUserMessage = (messages) => declared(messages, "消息组件", isUserMessageComponent);
    const findMessageActions = (messages) =>
      declared(messages, "消息操作栏", isMessageActionsComponent);
    const usesFormattedCopy = (items, page) =>
      page === "chat" && !items.raw && (items.copy || items.details);

    hook(
      "国际化状态模块",
      (source) => source.includes('locale:"en",messages:{}') && !source.includes(".formatMessage"),
      (exportsObject) => {
        const [, intl] = findExport(exportsObject, "国际化状态接口", (value) => value != null);
        bridge.register({ intl });
      },
      { provides: ["intl"] },
    );

    const reactModule = hook(
      "React 模块",
      (source) => source.includes(".useSyncExternalStore=") && source.includes(".createElement="),
      (exportsObject) => {
        const rawCreateElement = exportsObject.createElement;
        bridge.register({ ...exportsObject, createElement: rawCreateElement });
        Object.defineProperty(exportsObject, "createElement", {
          configurable: true,
          enumerable: true,
          writable: true,
          value: (type, props, ...children) =>
            rawCreateElement(resolveComponentType(type), props, ...children),
        });
      },
    );

    hook(
      "JSX 运行时模块",
      (source) =>
        source.includes(".jsx=") && source.includes(".jsxs=") && source.includes(".Fragment="),
      (exportsObject) => {
        for (const key of ["jsx", "jsxs"]) {
          const rawJsx = exportsObject[key];
          if (typeof rawJsx !== "function") continue;
          Object.defineProperty(exportsObject, key, {
            configurable: true,
            enumerable: true,
            writable: true,
            value: (type, props, itemKey) => rawJsx(resolveComponentType(type), props, itemKey),
          });
        }
      },
    );

    const readsScope = (source) =>
      source.includes(".useMemo)") && source.includes(".chain=") && source.includes(".value=");
    const scopeModule = hook("状态作用域模块", readsScope, (exportsObject) => {
      const [[key], fn] = findExport(exportsObject, "状态作用域接口", matchFunction(readsScope));
      const wrapped = afterCall(fn, (_, scope) => {
        if (scope.scope.__scopeBrand === "AppScope") {
          shared.appScope = scope;
          queueMicrotask(watchEnvironment);
        }
        if (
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
      Object.defineProperty(exportsObject, key, {
        configurable: true,
        enumerable: true,
        get: () => wrapped,
      });
      native.useScope = wrapped;
    }, { provides: ["useScope"] });

    for (const [name, brand] of [
      ["routeScope", "RouteScope"],
      ["composerScope", "ComposerScope"],
    ]) {
      bind(
        name,
        brand,
        (source) => source.includes(`)("${brand}",`),
        (value) => value?.__scopeBrand === brand,
        { raw: true },
      );
    }

    const subscriptionModule = bind(
      "useValue",
      "状态订阅模块",
      (source) =>
        source.includes(".createSubscriberStore(") && source.includes(".useSyncExternalStore)"),
      (_, fn) => fn.length === 3,
      {
        use: (items, page) =>
          page === "dot" ? items.model : page === "chat" && (items.approval || items.links),
      },
    );

    const mapsTurns = (source) =>
      source.includes("renderedTurns:") && source.includes("isMostRecentTurn:");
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

    bridge.chatView = (fn) =>
      function (props) {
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
          !props.isInlinePreview && !props.workspace && getChatgptPage() === "chat"
            ? shared.headerExtensions.map((render) => render(id, conversation)).filter(Boolean)
            : [];
        return extras.length
          ? native.createElement(native.Fragment, null, result, ...extras)
          : result;
      };

    const isConversationPageView = (source) =>
      /\{[^{}]*\bisInlinePreview:[^{}]*\}=[\w$]+/.test(source) &&
      source.includes("serverConversationId:");
    wrapComponent(
      "会话页面模块",
      (source) => source.includes("ChatGptConversationPage:") && isConversationPageView(source),
      [[isConversationPageView, bridge.chatView]],
      { page: "chat", after: [reactModule] },
    );

    let contentSource;
    const contentModule = hook(
      "会话内容模块",
      (source) => {
        const matched =
          source.includes("context_truncation_continuation:") &&
          source.includes("getRenderTelemetry:") &&
          source.includes("isStreaming:(0,");
        if (matched) contentSource = source;
        return matched;
      },
      (exportsObject) => {
        const [, render] = findExport(
          exportsObject,
          "会话内容接口",
          matchFunction(
            (source) =>
              source.includes("context_truncation_continuation:") &&
              source.includes("getRenderTelemetry:"),
          ),
        );
        native.turns = render;
        const fnSource = render.toString();
        const imports = Object.fromEntries(
          [...contentSource.matchAll(/([\w$]+)=[\w$]+\("([^"]+)"\)/g)].map((match) => [
            match[1],
            match[2],
          ]),
        );
        for (const [name, field] of [
          ["currentNode", "current_node"],
          ["mapping", "mapping"],
        ]) {
          const value = single(
            [...fnSource.matchAll(new RegExp(`${field}:([\\w$]+)`, "g"))],
            field,
          )[1];
          const reference = single(
            [
              ...fnSource.matchAll(
                new RegExp(
                  `(?<![\\w$.])${RegExp.escape(value)}=[\\w$]+\\(([\\w$]+)\\.([\\w$]+),[\\w$]+\\)`,
                  "g",
                ),
              ),
            ],
            name,
          );
          bindModuleRef(name, [imports[reference[1]], reference[2]]);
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

    {
      const { location } = pageWindow;
      const origins = new Map();
      const customModels = new Map();
      const controls = new Set();
      let homeOrigin;
      let scheduled = false;
      let lastState;

      const activeControl = () =>
        [...controls].findLast(
          (control) =>
            control.active &&
            control.route.pathname === location.pathname &&
            (control.route.search ?? "") === location.search,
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
          chatgptRuntimeModelState = state;
          if (state.error) reportChatgptFailure(`ChatGPT 运行时模型出错：${state.error}`);
          updateChatgptRuntimeModelControls();
        });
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
      const applyOrigin = (conversation) => {
        const origin = origins.get(conversation?.conversation_id);
        return origin === undefined
          ? conversation
          : { ...conversation, conversation_origin: origin };
      };
      const modelOptions = (data) => [
        ...(data?.options ?? []),
        ...(data?.chatAlphaOptions ?? []),
        ...(data?.internalOptions ?? []),
        ...(data?.versionOptions?.flatMap((version) => version.options) ?? []),
      ];
      const extendModels = (data) => {
        if (!data || customModels.size === 0) return data;
        let modelConfigBySlug = data.modelConfigBySlug;
        let internalOptions = data.internalOptions;
        const options = modelOptions(data);
        for (const [slug, efforts] of customModels) {
          const model = modelConfigBySlug?.[slug] ?? { title: slug };
          const additions = [...efforts].filter(
            (effort) =>
              effort !== null &&
              !model.thinkingEfforts?.some((item) => item.thinking_effort === effort),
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
              options.some(
                (option) =>
                  option.slug === slug && (option.thinkingEffort ?? null) === thinkingEffort,
              )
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

      bridge.allows = (slug) => customModels.has(slug);
      bridge.homeOrigin = () => homeOrigin;
      bridge.conversation = (fn) =>
        function (scope, conversation, ...args) {
          const origin = origins.get(conversation.conversationId);
          return fn(
            scope,
            origin === undefined ? conversation : { ...conversation, conversationOrigin: origin },
            ...args,
          );
        };

      const modelPicker = (source) =>
        [...source.matchAll(/\{([^{}]*\bonThinkingEffortChange:[^{}]*)\}=[\w$]+/g)].some(
          ([, props]) =>
            ["models:", "selectedModel:", "onModelChange:", "isTppConversation:"].every(
              (property) => props.includes(property),
            ),
        );
      wrap(
        "模型控件模块",
        modelPicker,
        modelPicker,
        (fn) => {
          function Observer(props) {
            const scope = native.useScope(native.composerScope);
            const models = native.useMemo(() => {
              const catalog = new Map();
              for (const [slug, model] of Object.entries(props.models?.modelConfigBySlug ?? {})) {
                catalog.set(slug, {
                  slug,
                  title: model.title ?? slug,
                  thinkingEfforts: (model.thinkingEfforts ?? []).map(
                    (effort) => effort.thinking_effort,
                  ),
                });
              }
              for (const option of modelOptions(props.models)) {
                let model = catalog.get(option.slug);
                if (!model) {
                  model = {
                    slug: option.slug,
                    title: option.modelTitle ?? option.title ?? option.slug,
                    thinkingEfforts: [],
                  };
                  catalog.set(option.slug, model);
                }
                if (
                  option.thinkingEffort != null &&
                  !model.thinkingEfforts.includes(option.thinkingEffort)
                ) {
                  model.thinkingEfforts.push(option.thinkingEffort);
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
          }
          return observeComponent(fn, Observer);
        },
        { after: [scopeModule] },
      );

      const threadSettingsPattern = /([\w$]+)=\(0,[\w$]+\.[\w$]+\)\("modelSettings"\)/;
      let threadStateSource;
      hook(
        "任务模型状态模块",
        (source) => {
          const matched = threadSettingsPattern.test(source);
          if (matched) threadStateSource = source;
          return matched;
        },
        (exportsObject) => {
          const settings = threadStateSource.match(threadSettingsPattern)[1];
          const host = single(
            [
              ...threadStateSource.matchAll(
                new RegExp(
                  `${RegExp.escape(settings)},\\{hostId:[^{}]*?\\(([\\w$.]+),[\\w$]+\\),threadId:`,
                  "g",
                ),
              ),
            ],
            "任务宿主状态",
          )[1];
          const getters = Object.entries(parseExportGetters(threadStateSource));
          for (const [name, symbol] of [
            ["threadHost", host],
            ["threadSettings", settings],
          ]) {
            const [exportName] = single(
              getters.filter(([, value]) => value === symbol),
              `${name} 原生导出`,
            );
            native[name] = exportsObject[exportName];
          }
        },
        { page: "dot", provides: ["threadHost", "threadSettings"] },
      );

      bind(
        "threadClient",
        "任务客户端模块",
        (source) =>
          source.includes(".forHost(") &&
          source.includes(".rpc.dup()") &&
          source.includes(".onRpcBroken("),
        (source) => source.includes(".forHost(") && source.includes(".rpc.dup()"),
        { page: "dot" },
      );

      bind(
        "useThreadModels",
        "任务模型目录模块",
        (source) => source.includes('"model/list"') && source.includes("additionalAvailableModels"),
        (source) =>
          source.includes("additionalAvailableModels") &&
          source.includes(".hostId") &&
          source.includes(".enabled"),
        { page: "dot" },
      );

      wrap(
        "Dot 会话模块",
        (source) => source.includes("AeonMessagingRoomView:"),
        "AeonMessagingRoomView",
        (fn) => {
          function Observer(props) {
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
            const additionalModels = native.useMemo(() => new Set(model ? [model] : []), [model]);
            const catalog = native.useThreadModels({
              hostId,
              enabled: active,
              additionalAvailableModels: additionalModels,
            });
            const models = native.useMemo(
              () =>
                (catalog.data?.models ?? []).map((item) => ({
                  slug: item.model,
                  title: item.displayName,
                  thinkingEfforts: item.supportedReasoningEfforts.map(
                    (effort) => effort.reasoningEffort,
                  ),
                })),
              [catalog.data],
            );
            useControl(scope, {
              kind: "dot",
              active,
              conversationId,
              hostId,
              selectedModel: {
                slug: model,
                thinkingEffort: settings?.reasoningEffort,
              },
              models,
              loading: catalog.isPending,
              sourceError: catalog.error ? String(catalog.error) : null,
            });
            return null;
          }
          return observeComponent(fn, Observer);
        },
        { page: "dot", after: [scopeModule, subscriptionModule] },
      );

      const conversationOrigin =
        /function(?: [\w$]+)?\([\w$]+,[\w$]+,([\w$]+)\)\{[^{}]*\{[^{}]*conversationOrigin:\1\?\?null\}/;
      bind(
        "setOrigin",
        "会话状态模块",
        (source) => conversationOrigin.test(source),
        (source) => conversationOrigin.test(source),
      );

      const conversationStore = /\.set\([\w$.]+,[\w$.]+,[\w$]+\.conversationOrigin\)/;
      let conversationStoreSource;
      wrap(
        "会话存储模块",
        (source) => {
          const matched = conversationStore.test(source);
          if (matched) conversationStoreSource = source;
          return matched;
        },
        (source) => conversationStore.test(source),
        (fn) => {
          const [, serverSelector] = single(
            [
              ...conversationStoreSource.matchAll(
                /previousConversationId:[\w$]+\.get\(([\w$]+\.[\w$]+),[\w$]+\)/g,
              ),
            ],
            "会话 ID 状态",
          );
          bindModuleRef(
            "serverId",
            imported(conversationStoreSource, serverSelector, "会话 ID 状态导入"),
          );
          return bridge.conversation(fn);
        },
        { provides: ["serverId"] },
      );

      wrap(
        "会话查询模块",
        (source) =>
          source.includes('queryKey:["chatgpt-conversation",') &&
          source.includes('queryKey:["chatgpt-shared-conversation",'),
        (source) => source.includes('queryKey:["chatgpt-conversation",'),
        (fn) =>
          function (...args) {
            const query = fn.apply(this, args);
            return {
              ...query,
              queryFn: async (...queryArgs) => applyOrigin(await query.queryFn(...queryArgs)),
            };
          },
      );

      bind(
        "setHome",
        "首页模式模块",
        (source) =>
          source.includes('"codex_composer_mode"') &&
          source.includes('"oai-chat-surface-mode"') &&
          source.includes("persistedMode:"),
        (source) => source.includes('"chat"===') && source.includes(".set("),
      );

      let workPermSource;
      hook(
        "工作区权限模块",
        (source) => {
          const matched =
            source.includes('"chatgpt.workspace.feature.chat.disable"') &&
            source.includes('Unrestricted:"unrestricted"');
          if (matched) workPermSource = source;
          return matched;
        },
        (exportsObject) => {
          const [, symbol] = single(
            [
              ...workPermSource.matchAll(
                /([\w$]+)=\(0,[\w$.]+\)\([\w$.]+,[\w$]+=>\{let\{get:[\w$]+\}=[\w$]+;return [\w$]+\([\w$]+\)!==[\w$]+\.Unrestricted\}\)/g,
              ),
            ],
            "工作区限制选择器",
          );
          const [exportKey] = single(
            Object.entries(parseExportGetters(workPermSource)).filter(
              ([, target]) => target === symbol,
            ),
            "工作区限制导出",
          );
          const selector = exportsObject[exportKey];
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
        (source) =>
          source.includes("workspace_model_policy") && source.includes("modelConfigBySlug"),
        (source) =>
          source.includes("modelConfigBySlug:") &&
          source.includes("internalOptions:") &&
          source.includes("workspaceModelPolicy:"),
        (fn) =>
          function (...args) {
            return extendModels(fn.apply(this, args));
          },
      );

      wrap(
        "模型额度模块",
        (source) =>
          source.includes("using_default_model_slug") && source.includes("showAccountUsageBanner:"),
        (source) => source.includes("using_default_model_slug") && source.includes("versionId:"),
        (fn) =>
          function (catalog, model, ...rest) {
            return bridge.allows(model?.slug) ? model : fn.call(this, catalog, model, ...rest);
          },
      );

      runtimeModelController = {
        request() {
          lastState = undefined;
          scheduleState();
        },
        async apply(detail) {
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
              if (Object.keys(settings).length === 0) return;
              const applied = await native
                .threadClient(active.scope, active.hostId)
                .updateThreadSettingsForNextTurn(active.conversationId, settings);
              if (!applied) throw new Error("线程模型设置未应用");
              return;
            }
            if (detail.origin === "chat" || detail.origin === "work") {
              const conversation = shared.conversations.get(conversationId);
              if (getChatgptPage() === "chat") {
                if (!conversation || !shared.appScope) throw new Error("当前会话状态尚未载入");
                const origin = detail.origin === "work" ? "tpp" : null;
                origins.set(conversation.id, origin);
                const serverId = shared.appScope.get(native.serverId, conversation.id);
                if (serverId) origins.set(serverId, origin);
                native.setOrigin(shared.appScope, conversation.id, origin);
                shared.appScope.queryClient.setQueryData(
                  ["chatgpt-conversation", serverId ?? conversation.id],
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
                versions.find(
                  (item) => item.id === "latest" && item.slugs?.includes(detail.model),
                ) ?? versions.find((item) => item.slugs?.includes(detail.model));
              const defaultEffort =
                active.catalog?.defaultThinkingEffortByModelSlug?.[detail.model] ?? null;
              const options = modelOptions(active.catalog);
              const option =
                options.find(
                  (item) =>
                    item.slug === detail.model && (item.thinkingEffort ?? null) === defaultEffort,
                ) ?? options.find((item) => item.slug === detail.model);
              model = {
                slug: detail.model,
                thinkingEffort: defaultEffort ?? option?.thinkingEffort ?? null,
                versionId: version?.id ?? null,
              };
            }
            if (Object.hasOwn(detail, "thinkingEffort")) {
              model = {
                ...(model ?? active.selectedModel),
                thinkingEffort: detail.thinkingEffort,
              };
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
            } else reportChatgptOperationFailure("切换模型", error);
          }
        },
      };
      pageWindow.navigation.addEventListener("currententrychange", scheduleState);
    }

    {
      const usesLinks = (items) => items.links;
      const useNewTab = useSignal(newTabSignal);
      const destinationHrefs = new Map();
      let branchHrefContext;
      const BUILTIN_DESTINATION_PATHS = {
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

      const resolveDestinationHref = (item) => {
        if (!item || typeof item !== "object") return;
        const direct = item.browserHref ?? item.href;
        if (typeof direct === "string" && direct) return direct;
        if (item.id === "builtin:skills") {
          return item.analyticsDestination === "plugins" ? "/plugins" : "/skills";
        }
        if (item.peekProductMode === "codex") return "/codex";
        if (item.id && Object.hasOwn(BUILTIN_DESTINATION_PATHS, item.id)) {
          return BUILTIN_DESTINATION_PATHS[item.id];
        }
        const routes = native.sidebarRoutes;
        if (routes && item.id) {
          return Object.values(routes).find((route) => route.destinationId === item.id)?.path;
        }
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
        const prefix = "builtin:orbit:";
        if (destination.startsWith(prefix)) {
          return native.dotHref?.(destination.slice(prefix.length));
        }
        const known =
          destinationHrefs.get(destination) ??
          BUILTIN_DESTINATION_PATHS[destination] ??
          (destination === "builtin:skills" ? "/skills" : undefined);
        if (known) return known;
        const routes = native.sidebarRoutes;
        if (routes) {
          return Object.values(routes).find((route) => route.destinationId === destination)?.path;
        }
      };
      const isModifiedClick = (event) =>
        event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
      const sidebarClick = (onClick) => (event) => {
        if (event.defaultPrevented || isModifiedClick(event)) return;
        try {
          onClick(event);
        } finally {
          event.preventDefault();
        }
      };
      bridge.branchMenu = (fn) =>
        function (props) {
          const enabled = useNewTab();
          const id = native.useValue(native.serverId, props.conversationId);
          const result = fn(props);
          if (!enabled || !result || !props.messageId || !id) return result;
          branchHrefContext ??= native.createContext(null);
          const href = `/branch/${encodeURIComponent(id)}/${encodeURIComponent(props.messageId)}`;
          return native.createElement(branchHrefContext.Provider, { value: href }, result);
        };

      const navItem = (source) =>
        source.includes("excludeFromNavigation:") &&
        source.includes('"data-sidebar-destination":') &&
        source.includes("animatedIcon:");
      wrap(
        "侧栏导航组件模块",
        navItem,
        navItem,
        (fn) =>
          function (props) {
            const enabled = useNewTab();
            const to =
              enabled &&
              props.to == null &&
              !props.disabled &&
              props.interactive !== false &&
              String(props["aria-disabled"]) !== "true" &&
              sidebarHref(props);
            return native.createElement(
              fn,
              to
                ? {
                    ...props,
                    to,
                    onClick: props.onClick ? sidebarClick(props.onClick) : undefined,
                  }
                : props,
            );
          },
        { use: usesLinks, after: [reactModule] },
      );

      wrap(
        "侧栏行组件模块",
        (source) =>
          source.includes("hasNavigationLink:") && source.includes("data-sidebar-cycle-item"),
        (source) => source.includes("hasNavigationLink:"),
        (fn) =>
          function (props) {
            const enabled = useNewTab();
            const href =
              enabled && !props.hasNavigationLink && !props.isDisabled && sidebarHref(props);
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
        { use: usesLinks, after: [reactModule] },
      );

      const sidebarButtonPattern = /let ([\w$]+)=[\w$]+=>\{let\{type:/;
      wrap(
        "侧栏按钮链接模块",
        (source) => sidebarButtonPattern.test(source) && source.includes('"data-uniform"'),
        (source) => source.includes('"data-uniform"') && source.includes("type:"),
        (fn) =>
          function (props) {
            const enabled = useNewTab();
            const button = fn(props);
            const href = enabled && !button.props.disabled && sidebarHref(button.props);
            if (!href) return button;
            const attributes = { ...button.props };
            delete attributes.type;
            delete attributes.disabled;
            return native.createElement("a", {
              ...attributes,
              href,
              onClick: attributes.onClick ? sidebarClick(attributes.onClick) : undefined,
            });
          },
        { use: usesLinks, after: [reactModule] },
      );

      hook(
        "下拉菜单组件模块",
        (source) =>
          source.includes("--radix-dropdown-menu-content-available-width") &&
          source.includes("FlyoutSubmenuItem:"),
        (exportsObject) => {
          let wrappedItem;
          const originalItem = wrapExport(
            exportsObject,
            "下拉菜单项组件",
            (source) =>
              source.includes("focusableWhenDisabled:") && source.includes("keyboardShortcut:"),
            (fn) => {
              wrappedItem = function (props) {
                const enabled = useNewTab();
                branchHrefContext ??= native.createContext(null);
                const branchHref = native.useContext(branchHrefContext);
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
                    if (event.defaultPrevented) {
                      clickState.pending = null;
                      clickState.modified = false;
                    } else if (isModifiedClick(event)) {
                      clickState.pending = null;
                      clickState.modified = true;
                    } else {
                      clickState.pending = event;
                      clickState.modified = false;
                    }
                  },
                  onSelect(event) {
                    if (clickState.pending) {
                      clickState.pending.preventDefault();
                      clickState.pending = null;
                    }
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
          for (const [, value] of readExports(exportsObject)) {
            if (value?.Item === originalItem) value.Item = wrappedItem;
          }
        },
        { use: usesLinks, after: [reactModule] },
      );

      bind(
        "sidebarRoutes",
        "侧栏路由模块",
        (source) =>
          source.includes('destinationId:"builtin:home"') &&
          source.includes('destinationId:"builtin:automations"'),
        (value) => value?.home?.destinationId === "builtin:home",
        { raw: true, use: usesLinks },
      );

      for (const [name, label, predicate, resolve] of [
        [
          "dotHref",
          "Dot 导航地址",
          (source) => source.includes('"/dots"') && source.includes("orbitId"),
          (source) => source.includes("encodeURIComponent") && !source.includes("/thread/"),
        ],
        [
          "projectHref",
          "项目导航地址",
          (source) => source.includes('"/g/:projectId/project"'),
          (source) => source.includes("}/project`"),
        ],
      ]) {
        bind(name, label, predicate, resolve, { use: usesLinks });
      }

      wrap(
        "侧栏分组模块",
        (source) =>
          source.includes("standalonePrimaryDestinations:") &&
          source.includes("exploreDestinations:") &&
          !source.includes("topLevelDestinationIds:"),
        (source) => source.includes("standalonePrimaryDestinations:"),
        (fn) =>
          function (items, ...rest) {
            if (Array.isArray(items)) {
              for (const item of items) {
                const href = resolveDestinationHref(item);
                if (href && item?.id) destinationHrefs.set(item.id, href);
              }
            }
            return fn.call(this, items, ...rest);
          },
        { use: usesLinks },
      );

      wrapComponent(
        "分支菜单模块",
        (source) =>
          source.includes('id:"chatgptConversations.messageActions.more"') &&
          source.includes('id:"chatgptConversations.messageActions.branchInNewChat"'),
        [[(source) => source.includes('id:"chatgptConversations.messageActions.more"'), bridge.branchMenu]],
        { page: "chat", use: usesLinks, after: [reactModule, subscriptionModule] },
      );
    }
    const copyModule = bind(
      "messageText",
      "消息复制模块",
      (source) =>
        source.includes('.getAttribute("data-chatgpt-copy-reference")') &&
        source.includes("mdastExtensions:"),
      (source) => source.includes('.getAttribute("data-chatgpt-copy-reference")'),
      {
        page: "chat",
        use: (items, page) => items.early || usesFormattedCopy(items, page),
      },
    );

    bind(
      "resolveReference",
      "引用解析模块",
      (source) => source.includes("firstPhoto:1/0") && source.includes("markers:new Map"),
      (source) => source.includes("reference:") && source.includes("index:"),
      { page: "chat", use: usesFormattedCopy },
    );

    {
      let parserSource;
      hook(
        "Markdown 解析配置模块",
        (source) => {
          const matched =
            source.includes('":codex-resource"') && source.includes("mdastExtensions:");
          if (matched) parserSource = source;
          return matched;
        },
        () => {
          const [, fromMdRef, gfmRef, dirRef, gfmMdRef, dirMdRef] = single(
            [
              ...parserSource.matchAll(
                /\(0,([\w$]+\.[\w$]+)\)\([\w$]+,\{extensions:\[\(0,([\w$]+\.[\w$]+)\)\(\{singleTilde:!1\}\),\(0,([\w$]+\.[\w$]+)\)\(\)\],mdastExtensions:\[\(0,([\w$]+\.[\w$]+)\)\(\),\(0,([\w$]+\.[\w$]+)\)\(\)\]\}\)/g,
              ),
            ],
            "Markdown 解析依赖",
          );
          const load = (ref) => {
            const [modId, key] = imported(parserSource, ref, "Markdown 解析导入");
            return () => require(modId)[key];
          };
          const [fromMd, gfm, dir, gfmMd, dirMd] = [
            load(fromMdRef),
            load(gfmRef),
            load(dirRef),
            load(gfmMdRef),
            load(dirMdRef),
          ];
          native.parseMarkdown = (content) =>
            fromMd()(content, {
              extensions: [gfm()({ singleTilde: false }), dir()()],
              mdastExtensions: [gfmMd()(), dirMd()()],
            });
        },
        { page: "chat", use: usesFormattedCopy, provides: ["parseMarkdown"] },
      );
    }
    {
      const usesCopy = (items) => items.copy;
      const usesCopyOptions = (items) => items.raw || items.details;
      const usesRawCopy = (items) => items.raw;
      const dotControllers = new Map();
      let dotMessageContext;
      const subscribeCopy = (listener) => {
        pageWindow.addEventListener(CHATGPT_COPY_EVENT, listener);
        return () => pageWindow.removeEventListener(CHATGPT_COPY_EVENT, listener);
      };
      const getCopyEnabled = () => chatgptCopyButtonEnabled;
      const useCopyEnabled = createStoreHook(CHATGPT_COPY_EVENT, getCopyEnabled);

      const formatLink = (reference) => {
        const url = native.referenceUrl(reference);
        const title = native.referenceText(reference);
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
            if (match) {
              parts.push({
                start,
                end,
                prefix,
                reference: match.reference,
              });
            }
          } else if (node.type === "text") {
            // 引用标题可含行内格式，标记可能跨越相邻的 Markdown 节点。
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
              parts.push({
                start: offset,
                end: offset + marker.length,
                prefix,
                reference,
              });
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
              ...node.children.map((child) => ({
                node: child,
                prefix: continuation,
                end,
              })),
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
              {
                content: markdown,
                contentReferences: reference.source_content_references ?? [],
              },
              Object.values(
                reference.model_dil_v2.appData?.opGenui?.componentResults ?? {},
              ).flatMap((component) =>
                component.componentName === "Cite" ? (component.state?.items ?? []) : [],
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
            if (links.length) {
              text = links.map(formatLink).filter(Boolean).join(" ");
            } else if (type === "url" && values.length === 2) {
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
        return native.messageText({
          ...item,
          content,
          contentReferences: references,
        });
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
        return native.createElement(
          message ? "button" : native.button,
          {
            ...(message
              ? {
                  type: "button",
                  className: "button ghost icon-button message-action-button",
                }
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
                reportChatgptOperationFailure(message ? "复制消息" : "复制全文", error);
                setState("error");
              } finally {
                copying.current = false;
              }
              timer.current = setTimeout(() => setState("idle"), 1000);
            },
          },
          native.createElement(native.icon, {
            icon: {
              assets: {
                16: native[`${icon}16`],
                20: native[`${icon}20`],
              },
            },
            size: message ? "secondary" : "leading",
            "aria-hidden": true,
          }),
        );
      }

      function CopyHeader({ dot = false, allowsThreadContentOverlap, ...props }) {
        const enabled = useCopyEnabled();
        if (!enabled || !native.shell?.HeaderAction || !native.shell?.HeaderToolbar?.Actions) {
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
        const enabled = useCopyEnabled();
        if (!enabled) return null;
        return native.createElement(header ? CopyHeader : CopyButton, {
          dot: header,
          disabled: state.messages.length === 0,
          getText: () => formatDotConversation(controller),
        });
      }

      bridge.getTurns = (conversationId, includeDetails = false) => {
        const conversation = shared.conversations.get(conversationId);
        const scope = shared.appScope;
        if (!conversation) throw new Error("当前会话尚未载入");
        if (!scope && (includeDetails || !conversation.turns)) {
          throw new Error("当前会话状态尚未载入");
        }
        if (includeDetails) {
          const messages = native.messages({
            current_node: scope.get(native.currentNode, conversation.id),
            mapping: scope.get(native.mapping, conversation.id),
          });
          const turns = [];
          for (const message of messages) {
            const role = message.author.role;
            if (!["user", "assistant", "tool"].includes(role)) continue;
            if (role === "user" || turns.length === 0) turns.push({ turn: { items: [] } });
            turns.at(-1).turn.items.push({
              type: role === "user" ? "user-message" : "assistant-message",
              source: message,
            });
          }
          return turns;
        }
        return conversation.turns ?? native.turns(scope.get, conversation.id);
      };
      bridge.useMessageCopy = (props) => {
        const ref = native.useRef(null);
        ref.current = props.getMessageCopy;
        return ref;
      };
      bridge.copyMessage = ({ item, assistantItem, conversationId, favoriteSourceMessageIds }) => {
        if (
          (!item && !assistantItem) ||
          (!chatgptCopyRawEnabled && !(assistantItem && chatgptCopyDetailsEnabled))
        ) {
          return;
        }
        try {
          if (!assistantItem || !chatgptCopyDetailsEnabled) {
            return bridge.getMessageText(item ?? assistantItem, conversationId);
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
              items.push(bridge.getMessageText({ source }, conversationId));
            }
          }
          return items.reverse().filter(Boolean).join("\n\n") || undefined;
        } catch (error) {
          reportChatgptOperationFailure("复制消息", error);
        }
      };
      bridge.getMessageText = (item, conversationId) => {
        if (item.source) {
          const message = item.source;
          const { content, metadata = {} } = message;
          if (content.content_type === "thoughts") {
            return content.thoughts
              .map((thought) => thought.content || thought.summary)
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
                const value = JSON.parse(text);
                text =
                  typeof value?.text === "string" ? value.text : JSON.stringify(value, null, 2);
              } catch {}
            } else {
              const groups =
                metadata.inline_cot_expandable_content?.search_result_groups ??
                metadata.search_result_groups ??
                [];
              text = [
                native.searchQueries(metadata).join("\n"),
                ...groups
                  .flatMap((group) => group.entries ?? [])
                  .map((entry) =>
                    [entry.title, entry.url, entry.snippet].filter(Boolean).join("\n"),
                  ),
              ]
                .filter(Boolean)
                .join("\n\n");
            }
            return text ? `${tool}\n${text}` : "";
          }
          if (chatgptCopyRawEnabled) return native.messageContent(message);
          const rendered = native.renderMessage(message);
          return rendered
            ? formatMessageMarkdown({
                content: rendered.markdown,
                contentReferences: rendered.contentReferences,
              })
            : "";
        }
        if (chatgptCopyRawEnabled && ["user-message", "assistant-message"].includes(item.type)) {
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
      bridge.dotHeader = (fn, Menu) =>
        function (props) {
          const getController = () => dotControllers.get(props.roomId);
          const controller = native.useSyncExternalStore(
            subscribeCopy,
            getController,
            getController,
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
              if (action?.type !== Menu) return [action];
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
        };
      bridge.dotMessage = (fn) =>
        function (props) {
          dotMessageContext ??= native.createContext(null);
          return native.createElement(
            dotMessageContext.Provider,
            { value: props.message },
            native.createElement(fn, props),
          );
        };
      bridge.dotActions = (fn) =>
        function (props) {
          const message = native.useContext(dotMessageContext);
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
        };

      shared.headerExtensions.push((id, conversation) =>
        native.createElement(CopyHeader, {
          key: "checker-next-copy-header",
          allowsThreadContentOverlap: !conversation?.isWorkConversation,
          disabled: !conversation?.copyReady,
          getText: () =>
            formatChatgptConversation(bridge.getTurns(id, chatgptCopyDetailsEnabled), id),
        }),
      );

      bind(
        "button",
        "按钮组件模块",
        (source) => source.includes("uniformAtMobile:") && source.includes("sizingLabels:"),
        (source) => !source.includes(".to"),
        { use: usesCopy },
      );
      bind(
        "icon",
        "图标组件模块",
        (source) => source.includes("icon16:") && source.includes(".CompactSource"),
        (source) => source.includes('"assets"in'),
        { use: usesCopy },
      );
      for (const [name, asset] of [
        ["copy16", "square-on-square-light-16"],
        ["copy20", "square-on-square-light-20"],
        ["copied16", "checkmark-lg-light-16"],
        ["copied20", "checkmark-lg-light-20"],
        ["copyError16", "circle-exclamation-mark-light-16"],
        ["copyError20", "circle-exclamationmark-light-20"],
      ]) {
        bind(
          name,
          asset,
          (source) => source.includes(`={kind:"sprite",name:"${asset}"`),
          (value) => value?.kind === "sprite" && value.name === asset,
          { raw: true, use: usesCopy },
        );
      }
      bind(
        "shell",
        "页面布局模块",
        (source) => source.includes("HeaderAction:") && source.includes("HeaderToolbar:"),
        (value) => Boolean(value?.HeaderAction && value?.HeaderToolbar),
        { raw: true, use: usesCopy },
      );

      const dotControllerPattern = /\{[^{}]*\bsubscribeToUpdates:[^{}]*\}=[\w$]+/;
      wrap(
        "Dots 消息状态模块",
        (source) => dotControllerPattern.test(source),
        (source) => dotControllerPattern.test(source),
        (fn) =>
          afterCall(fn, (_, controller) => {
            dotControllers.set(controller.roomId, controller);
            controller.dispose = afterCall(controller.dispose, () => {
              if (dotControllers.get(controller.roomId) === controller) {
                dotControllers.delete(controller.roomId);
              }
            });
            queueMicrotask(() => pageWindow.dispatchEvent(new pageWindow.Event(CHATGPT_COPY_EVENT)));
          }),
        { page: "dot", use: usesCopy },
      );

      patchSource(
        "Dots 消息组件模块",
        (source) =>
          source.includes("message-inline-actions--orbit") &&
          source.includes("className:`message-row ${"),
        (messages) => {
          const renderMessage = declared(messages, "Dots 消息行", (source) =>
            source.includes("className:`message-row ${"),
          );
          const actions = declared(messages, "Dots 消息操作栏", (source) =>
            source.includes("`message-inline-actions${"),
          );
          append(
            messages,
            `${renderMessage}=${api}.dotMessage(${renderMessage});${actions}=${api}.dotActions(${actions});`,
          );
        },
        { page: "dot", use: usesCopy },
      );

      patchSource(
        "Dot 顶栏模块",
        (source) => source.includes('actionId:"orbit-messaging-actions"'),
        (header) => {
          const render = declared(header, "Dot 顶栏", (source) =>
            source.includes('actionId:"orbit-messaging-actions"'),
          );
          const menu = single(
            [
              ...new Set(
                [...header.source.matchAll(/\(0,[\w$]+\.(?:jsx|jsxs)\)\(([\w$]+),\{([^{}]*)/g)]
                  .filter((match) =>
                    ["conversationId:", "roomId:", "shareableDot:"].every((property) =>
                      match[2].includes(property),
                    ),
                  )
                  .map((match) => match[1]),
              ),
            ],
            "Dot 更多操作",
          );
          append(header, `${render}=${api}.dotHeader(${render},${menu});`);
        },
        { page: "dot", use: usesCopy },
      );

      let msgDataSource;
      hook(
        "消息数据模块",
        (source) => {
          const matched =
            source.includes("is_visually_hidden_from_conversation") &&
            source.includes(".search_model_queries");
          if (matched) msgDataSource = source;
          return matched;
        },
        (exportsObject) => {
          const walk = single(
            [
              ...msgDataSource.matchAll(
                /function ([\w$]+)\([^)]*\)\{[^{}]*\.current_node[^{}]*\.mapping\[/g,
              ),
            ],
            "会话消息遍历",
          )[1];
          const fullBranch = new RegExp(`return ${RegExp.escape(walk)}\\([\\w$]+\\)`);
          for (const [name, predicate] of [
            ["messages", (source) => fullBranch.test(source)],
            [
              "messageContent",
              (source) => source.includes(".parts.map(") && source.includes(".text"),
            ],
            ["searchQueries", (source) => source.includes(".search_model_queries")],
          ]) {
            const [, fn] = findExport(exportsObject, name, matchFunction(predicate));
            native[name] = fn;
          }
        },
        { use: usesCopyOptions, provides: ["messages", "messageContent", "searchQueries"] },
      );

      bind(
        "renderMessage",
        "消息文本模块",
        (source) =>
          source.includes("hasUserAttachmentPreview:") &&
          source.includes("sourceMarkdown:") &&
          source.includes("codex_file_citation_authoritative"),
        (source) =>
          source.includes("hasUserAttachmentPreview:") && source.includes("sourceMarkdown:"),
        { use: (items) => !items.raw && items.details },
      );

      bind(
        "fallbackMarkdown",
        "富文本正文模块",
        (source) => source.includes("fallbackMarkdownVersion:"),
        (source) => source.includes(".fallbackMarkdown"),
        { use: usesFormattedCopy },
      );

      hook(
        "内容引用模块",
        (source) =>
          source.includes('"chatgpt-content-reference"') &&
          source.includes("content_references_by_file:"),
        (exportsObject) => {
          for (const [name, predicate] of [
            [
              "referenceSources",
              (source) => source.includes(".fallback_items") && source.includes(".sources"),
            ],
            [
              "referenceText",
              (source) =>
                source.includes(".alt") &&
                source.includes(".prompt_text") &&
                source.indexOf(".alt") < source.indexOf(".title"),
            ],
            [
              "referenceUrl",
              (source) => source.includes(".cloud_doc_url") && source.includes(".source_url"),
            ],
            ["markerText", (source) => source.includes(".payload.length")],
          ]) {
            const [, fn] = findExport(exportsObject, name, matchFunction(predicate));
            native[name] = fn;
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
        (source) => source.includes("has_redundant_fences:") && source.includes(".children"),
        (source) => source.includes("has_redundant_fences:"),
        { page: "chat", use: usesFormattedCopy },
      );

      const serializeLink = /\(0,([\w$]+\.[\w$]+)\)\(\{type:"link"/;
      const isMarkdownLink = (source) =>
        source.includes("resourceLink:!0") && serializeLink.test(source);
      let markdownLinkSource;
      hook(
        "Markdown 序列化模块",
        (source) => {
          const matched = isMarkdownLink(source);
          if (matched) markdownLinkSource = source;
          return matched;
        },
        (exportsObject) => {
          const [, link] = findExport(
            exportsObject,
            "Markdown 链接",
            matchFunction(isMarkdownLink),
          );
          native.markdownLink = link;
          const [, serialize] = single(
            [...link.toString().matchAll(new RegExp(serializeLink, "g"))],
            "Markdown 序列化接口",
          );
          bindModuleRef("markdown", imported(markdownLinkSource, serialize, "Markdown 序列化模块"));
        },
        { use: usesFormattedCopy, provides: ["markdownLink", "markdown"] },
      );

      for (const [use, label, find, field] of [
        [usesRawCopy, "用户消息复制入口", findUserMessage, "copyContentRef:"],
        [usesCopyOptions, "助手消息复制入口", findMessageActions, "copyText:"],
      ]) {
        patchSource(
          label,
          messageModule,
          (messages) => {
            const name = find(messages);
            const source = declarations(messages)[name].toString();
            const [, props] = source.match(/^function [\w$]+\(([\w$]+)\)/);
            const component = { source };
            replace(component, "{", `{const checkerCopy=()=>${api}.copyMessage(${props});`);
            replace(component, field, `getMessageCopy:checkerCopy,${field}`);
            replace(messages, source, component.source);
          },
          { page: "chat", use },
        );
      }

      const patchCopyButton = (label, role, writeCall, getFields) => {
        const surface = `surface:"${role}_message"`;
        const matches = (source) => source.includes(surface) && writeCall.test(source);
        patchSource(
          label,
          matches,
          (button) => {
            const fn = declared(button, label, matches);
            const source = declarations(button)[fn].toString();
            const write = single([...source.matchAll(new RegExp(writeCall, "g"))], "写入消息内容");
            const start = source.lastIndexOf(surface, write.index);
            if (start < 0) throw new Error("复制操作未匹配");
            const body = source.indexOf(";", start) + 1;
            if (!body || body > write.index) throw new Error("复制操作未匹配");
            let click = source.slice(body, write.index);
            if (role === "user") {
              const [, payload] = write;
              click = `const ${payload}=checkerCopy.current?.()??(()=>{${click};return ${payload}})()`;
            } else {
              for (const [name, value] of getFields(write)) {
                const [assignment] = single(
                  [
                    ...click.matchAll(
                      new RegExp(
                        `(?:(?:^|;)(?:let|const|var) |,)${RegExp.escape(name)}=(?!=)`,
                        "g",
                      ),
                    ),
                  ],
                  label,
                );
                click = click.replace(assignment, () => `${assignment}checkerText!=null?${value}:`);
              }
              click = `const checkerText=checkerCopy.current?.();${click}`;
            }
            const [, props] = source.match(/^function [\w$]+\(([\w$]+)\)/);
            replace(
              button,
              source,
              source
                .slice(0, body)
                .replace("{", () => `{const checkerCopy=${api}.useMessageCopy(${props});`) +
                click +
                source.slice(write.index),
            );
          },
          { page: "chat", use: role === "user" ? usesRawCopy : usesCopyOptions },
        );
      };
      patchCopyButton(
        "用户消息复制按钮",
        "user",
        /;\(0,[\w$]+\.[\w$]+\)\(([\w$]+),[\w$]+\)\.then\(/,
      );
      patchCopyButton(
        "助手消息复制按钮",
        "assistant",
        /\(0,[\w$]+\.[\w$]+\)\([^,;{}]*\{((?:"text\/(?:plain|html)":[\w$]+,?){2})\},[\w$]+\)\.then\(/,
        ([, formats]) =>
          [...formats.matchAll(/"text\/(plain|html)":([\w$]+)/g)].map(([, format, name]) => [
            name,
            format === "plain" ? "checkerText" : "null",
          ]),
      );
    }

    {
      const usesPaste = (items) => items.paste;
      const composers = new WeakMap();
      const pasteModes = new WeakMap();
      const composerState = (target) => {
        let state = composers.get(target);
        if (!state) {
          state = {};
          composers.set(target, state);
        }
        return state;
      };
      const bindControllerState = (controller) => {
        const state = composerState(controller.view ?? controller);
        composers.set(controller, state);
        if (controller.view) composers.set(controller.view, state);
        return state;
      };
      const effectiveThreshold = (mode, threshold) => {
        if (mode === "text") return Infinity;
        if (mode === "auto" || mode === "file") return 1;
        return threshold;
      };

      bridge.promptLimit = (controller, limit) => {
        bindControllerState(controller).limit = limit;
        return limit;
      };
      bridge.pasteMode = (event) => pasteModes.get(event) ?? "native";
      bridge.pasteThreshold = (event, threshold) =>
        effectiveThreshold(bridge.pasteMode(event), threshold);
      bridge.clipboardThreshold = (target, threshold) =>
        effectiveThreshold(composers.get(target)?.paste?.mode, threshold);
      bridge.paste = (props) => {
        const fn = props.handlePaste;
        props.handlePaste = function (view, ...args) {
          const state = composers.get(view);
          if (
            !state?.handler ||
            chatgptPasteMode === "native" ||
            (chatgptPasteMode === "auto" && !native.isPromptTooLong)
          ) {
            return fn.call(this, view, ...args);
          }
          const paste = { mode: chatgptPasteMode, upload: null };
          const dispatch = view.dispatch;
          state.paste = paste;
          view.dispatch = (transaction) => {
            if (paste.upload && transaction.docChanged) {
              const upload = paste.upload;
              paste.upload = null;
              if (native.isPromptTooLong(state.limit, transaction.doc.content.size) && upload()) {
                return;
              }
            }
            dispatch(transaction);
          };
          try {
            return fn.call(this, view, ...args);
          } finally {
            delete state.paste;
            view.dispatch = dispatch;
          }
        };
        return props;
      };
      bridge.pasteHandler = (controller, fn) => {
        const state = bindControllerState(controller);
        const handler = (event) => {
          const paste = state.paste;
          if (!paste) return fn(event);
          pasteModes.set(event, paste.mode);
          if (paste.mode === "auto") {
            paste.upload = () => fn(event);
            return false;
          }
          return fn(event);
        };
        state.handler = handler;
        return handler;
      };
      bridge.removePasteHandler = (controller, handler) => {
        controller.removePastedTextHandler(handler);
        const state = composers.get(controller.view ?? controller);
        if (state?.handler === handler) delete state.handler;
      };

      patchSource(
        "输入长度模块",
        (source) =>
          source.includes("isPromptTooLong:") && source.includes(".view.state.doc.content.size"),
        (composer) => {
          const [call, check, limit, controller] = single(
            [
              ...composer.source.matchAll(
                /(\(0,[\w$]+\.[\w$]+\)|[\w$]+)\(([\w$]+),([\w$]+)\.view\.state\.doc\.content\.size\)/g,
              ),
            ],
            "输入长度判断",
          );
          replace(
            composer,
            call,
            `${check}(${api}.promptLimit(${controller},${limit}),${controller}.view.state.doc.content.size)`,
          );
          append(composer, `${api}.register({isPromptTooLong:${check}});`);
        },
        {
          use: (items) => chatgptPasteMode === "auto" && items.paste,
          provides: ["isPromptTooLong"],
        },
      );

      patchSource(
        "文本粘贴模块",
        (source) => source.includes("handlePaste(") && source.includes('emit("pasted-text",'),
        (editor) => {
          const [, view] = single(
            [...editor.source.matchAll(/handlePaste\(([\w$]+),/g)],
            "粘贴处理入口",
          );
          const [create, start, props] = single(
            [...editor.source.matchAll(/\b(new [\w$.]+\([^,()]*,)([\w$]+)\)/g)].filter(
              ([, , candidate]) =>
                new RegExp(`(?<![\\w$.])${RegExp.escape(candidate)}\\.handlePaste\\b`).test(
                  editor.source,
                ),
            ),
            "编辑器粘贴配置",
          );
          replace(editor, create, `${start}${api}.paste(${props}))`);
          const [condition, size, threshold] = single(
            [
              ...editor.source.matchAll(
                /(Math\.max\([\w$]+\.length,[\w$]+\?\.length\?\?0\))>=([\w$]+\.[\w$]+)(?=&&[\w$]+\.emit\("pasted-text",)/g,
              ),
            ],
            "粘贴文本长度",
          );
          replace(editor, condition, `${size}>=${api}.clipboardThreshold(${view},${threshold})`);
        },
        { use: usesPaste },
      );

      patchSource(
        "粘贴附件模块",
        (source) =>
          source.includes("chatgptConversations.bigPaste.fileName") &&
          source.includes("addPastedTextHandler"),
        (composer) => {
          const name = declared(composer, "粘贴附件处理", (source) =>
            source.includes("chatgptConversations.bigPaste.fileName"),
          );
          const source = declarations(composer)[name].toString();
          const paste = { source };
          const [, event] = single(
            [
              ...source.matchAll(
                /\{text:[\w$]+,markdown:[\w$]+,codeBlockLanguage:[\w$]+\}=([\w$]+)/g,
              ),
            ],
            "粘贴文本参数",
          );
          const [condition, threshold, size] = single(
            [...source.matchAll(/null!=([\w$]+)&&\(\1<=0\|\|([\w$]+)<\1\)/g)],
            "粘贴附件长度",
          );
          const effective = `${api}.pasteThreshold(${event},${threshold})`;
          replace(paste, condition, `null!=${effective}&&(${effective}<=0||${size}<${effective})`);
          const [minimumCondition, minimum] = single(
            [...source.matchAll(new RegExp(`${RegExp.escape(size)}<([\\w$]+\\.[\\w$]+)`, "g"))],
            "粘贴附件起始长度",
          );
          replace(paste, minimumCondition, `${size}<${api}.pasteThreshold(${event},${minimum})`);
          replace(paste, `null==${threshold}`, `null==${effective}`);
          const [, controller, listener] = single(
            [...source.matchAll(/([\w$]+)\.addPastedTextHandler\(([\w$]+)\)/g)],
            "粘贴附件监听",
          );
          const [callback, argument] = single(
            [
              ...source.matchAll(
                new RegExp(`(?<![\\w$])${RegExp.escape(listener)}=([\\w$]+)=>`, "g"),
              ),
            ],
            "粘贴附件回调",
          );
          replace(paste, callback, `${listener}=${api}.pasteHandler(${controller},${argument}=>`);
          replace(
            paste,
            `;return ${controller}.addPastedTextHandler(${listener})`,
            `);return ${controller}.addPastedTextHandler(${listener})`,
          );
          replace(
            paste,
            `${controller}.removePastedTextHandler(${listener})`,
            `${api}.removePasteHandler(${controller},${listener})`,
          );
          const [restore, available, text] = single(
            [...source.matchAll(/text:(\(0,[\w$]+\.[\w$]+\)\(([\w$]+)\.length\))\?\2:void 0/g)],
            "粘贴文本回填",
          );
          replace(
            paste,
            restore,
            `text:(${available}||${api}.pasteMode(${event})!=="native"&&${text}.length<${minimum})?${text}:void 0`,
          );
          replace(composer, source, paste.source);
        },
        { use: usesPaste },
      );
    }

    {
      const usesInfo = (items) => items.info;
      let AssistantInfoComponent;
      let MessageIdContext;

      const useMessageMetadata = (conversationId, targetId, messageIds, assistant) => {
        const scope = shared.appScope;
        const subscribe = native.useCallback(
          (listener) => {
            const stop = scope.watch((current) => {
              current.get(native.mapping, conversationId);
              listener();
            });
            pageWindow.addEventListener(CHATGPT_MESSAGE_INFO_EVENT, listener);
            return () => {
              stop();
              pageWindow.removeEventListener(CHATGPT_MESSAGE_INFO_EVENT, listener);
            };
          },
          [scope, conversationId],
        );
        const snapshot = () => {
          if (!chatgptMessageInfoEnabled || !scope) return null;
          const mapping = scope.get(native.mapping, conversationId);
          const resolvedId =
            targetId ??
            messageIds?.findLast((id) => {
              const message = mapping?.[id]?.message;
              return (
                message?.author.role === "assistant" &&
                message.metadata?.is_visually_hidden_from_conversation !== true
              );
            });
          const message = mapping?.[resolvedId]?.message;
          const metadata = message?.metadata ?? {};
          return JSON.stringify([
            message?.create_time ?? null,
            assistant ? (metadata.resolved_model_slug ?? metadata.model_slug ?? null) : null,
            assistant ? (metadata.thinking_effort ?? null) : null,
            assistant ? (metadata.default_model_slug ?? metadata.model_slug ?? null) : null,
          ]);
        };
        const serialized = native.useSyncExternalStore(subscribe, snapshot, snapshot);
        return serialized === null ? [] : JSON.parse(serialized);
      };

      shared.renderAssistantInfo = (conversationId, messageIds) => {
        if (!chatgptMessageInfoEnabled || !AssistantInfoComponent) return null;
        return native.createElement(
          native.ErrorBoundary,
          { key: "message-info" },
          native.createElement(AssistantInfoComponent, { conversationId, messageIds }),
        );
      };

      bridge.message = (fn, assistant = false) => {
        if (assistant) {
          function AssistantMessageInfo(props) {
            MessageIdContext ??= native.createContext(null);
            const contextId = native.useContext(MessageIdContext);
            const [created, model, effort, requested] = useMessageMetadata(
              props.conversationId,
              contextId,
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
                : native.createElement(native.messageTime, {
                    className: "shrink-0",
                    sentAtMs: time,
                    title,
                  }),
            );
          }
          AssistantInfoComponent = AssistantMessageInfo;
          return function (props) {
            MessageIdContext ??= native.createContext(null);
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
            return native.createElement(
              MessageIdContext.Provider,
              {
                value:
                  result?.props?.messageId ??
                  props.assistantItem?.latestMessageId ??
                  props.assistantItem?.messageId,
              },
              result,
            );
          };
        }
        function UserMessageInfo(props) {
          const item = props.item;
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
        return function (props) {
          const message = native.createElement(fn, props);
          return props.item?.type === "user-message"
            ? native.createElement(
                native.ErrorBoundary,
                { fallback: message },
                native.createElement(UserMessageInfo, props),
              )
            : message;
        };
      };

      patchSource(
        "消息信息模块",
        messageModule,
        (messages) => {
          const user = findUserMessage(messages);
          const actions = findMessageActions(messages);
          append(
            messages,
            `${user}=${api}.message(${user});${actions}=${api}.message(${actions},true);`,
          );
        },
        { page: "chat", use: usesInfo, after: [reactModule, contentModule] },
      );

      wrap(
        "消息时间格式模块",
        (source) =>
          source.includes("weekdayFormat:") &&
          source.includes("weekday:") &&
          source.includes(".formatDate("),
        (source) =>
          source.includes("weekdayFormat:") &&
          source.includes("weekday:") &&
          source.includes(".formatDate("),
        (fn) =>
          function (props) {
            const { intl } = props;
            return fn({
              ...props,
              intl: {
                ...intl,
                formatDate: (value, options) =>
                  intl.formatDate(value, { ...options, timeZone: intl.timeZone }),
              },
            });
          },
        { page: "chat", use: usesInfo },
      );

      hook(
        "消息时间模块",
        (source) => source.includes("nowMs:") && source.includes("weekdayFormat:"),
        (exportsObject) => {
          wrapExport(
            exportsObject,
            "消息时间组件",
            (source) => source.includes("sentAtMs:") && source.includes("weekdayFormat:"),
            (fn) => {
              const wrapped = function (props) {
                const result = fn(props);
                return result
                  ? native.cloneElement(result, {
                      title: props.title ?? formatAbsoluteTime(props.sentAtMs),
                    })
                  : result;
              };
              native.messageTime = wrapped;
              return wrapped;
            },
          );
        },
        { page: "chat", use: usesInfo, provides: ["messageTime"] },
      );
    }

    {
      const usesEarly = (items) => items.early;
      const useEarlyActions = createStoreHook(
        CHATGPT_EARLY_ACTIONS_EVENT,
        () => chatgptEarlyActionsEnabled,
      );
      const renderStandaloneEarlyRow = (conversationId, messageIds, actionRowRef) => {
        if (!chatgptEarlyActionsEnabled || !native.actionRow) return null;
        const info = shared.renderAssistantInfo?.(conversationId, messageIds);
        if (!info) return null;
        return native.createElement(native.actionRow, {
          key: "checker-next-early-info",
          actionRowRef,
          tooltipSide: "bottom",
          alwaysShowActions: true,
          beforeOverflowActions: info,
        });
      };

      bridge.earlyCopyText = (item, isImage) => {
        if (!chatgptEarlyActionsEnabled || !item || item.completed || isImage) return "";
        const text = native.messageText(item);
        return text.trim() ? text : "";
      };
      bridge.hasMessageActions = (item, images) =>
        Boolean(
          chatgptEarlyActionsEnabled &&
            (item?.completed === true ||
              images.some((image) => image.src != null) ||
              (item && native.messageText(item).trim().length > 0)),
        );
      bridge.messageActions = (fn) =>
        function (props) {
          useEarlyActions();
          const result = fn(props);
          if (result != null) return result;
          return renderStandaloneEarlyRow(
            props.conversationId,
            props.favoriteSourceMessageIds,
            props.actionRowRef,
          );
        };
      bridge.turnActions = (fn, getActions) => {
        const containsActions = (node) =>
          node?.type === getActions() ||
          (node?.type === native.Fragment && [node.props.children].flat().some(containsActions));
        return function (props) {
          useEarlyActions();
          const result = fn(props);
          if (
            !chatgptEarlyActionsEnabled ||
            !result ||
            props.turnActions !== undefined ||
            result.props.children.some(containsActions)
          ) {
            return result;
          }
          const extra = renderStandaloneEarlyRow(props.conversationId, props.turn.messageIds);
          return extra
            ? native.cloneElement(result, { children: [...result.props.children, extra] })
            : result;
        };
      };

      const checksTurn = (source) =>
        source.includes(".suppressTurnActions") && /"in_progress"!==[\w$]+\.status/.test(source);
      const turnCondition = wrap(
        "轮次操作栏条件模块",
        checksTurn,
        (source) => source.includes(".suppressTurnActions"),
        (fn) =>
          function (turn, allowEarly = false) {
            return allowEarly ? turn?.suppressTurnActions !== true : fn.call(this, turn);
          },
        { page: "chat", use: usesEarly },
      );

      const actionRowProps = (source) =>
        source.includes("getCopyText:") &&
        source.includes("beforeOverflowActions:") &&
        source.includes("trailingActions:");
      const actionRowModule = wrap(
        "原生操作栏组件模块",
        actionRowProps,
        actionRowProps,
        (fn) => {
          const wrapped = function (props) {
            const enabled = useEarlyActions();
            return native.createElement(fn, {
              ...props,
              alwaysShowActions: props.alwaysShowActions || enabled,
            });
          };
          native.actionRow = wrapped;
          return wrapped;
        },
        { page: "chat", use: usesEarly, provides: ["actionRow"] },
      );

      patchSource(
        "消息操作模块",
        messageModule,
        (messages) => {
          const renderActions = findMessageActions(messages);
          const actionsSource = declarations(messages)[renderActions].toString();
          const actions = { source: actionsSource };
          const [, item] = single(
            [...actions.source.matchAll(/assistantItem:([\w$]+)/g)],
            "助手消息参数",
          );
          const [, canCopy] = single(
            [...actions.source.matchAll(/\bcanCopy:([\w$]+)(?=[,}])/g)],
            "消息复制状态",
          );
          const [, isImage] = single(
            [...actions.source.matchAll(/\bisImage:([^,}]+)/g)],
            "图片操作状态",
          );
          const [assignment] = single(
            [
              ...actions.source.matchAll(
                new RegExp(`[^\\w$.]${RegExp.escape(canCopy)}=(?!=)`, "g"),
              ),
            ],
            "复制按钮可用状态",
          );
          replace(actions, "{", "{let checkerCopyText;");
          replace(
            actions,
            assignment,
            `${assignment}(checkerCopyText=${api}.earlyCopyText(${item},${isImage}))?true:`,
          );
          replace(actions, "copyText:", "copyText:checkerCopyText?checkerCopyText:");
          replace(messages, actionsSource, actions.source);

          const renderTurn = declared(messages, "会话轮次", (source) =>
            source.includes(`(${renderActions},{`),
          );
          const turn = declarations(messages)[renderTurn].toString();
          const [, turnValue] = single(
            [...turn.matchAll(/favoriteSourceMessageIds:([\w$]+)\.messageIds/g)],
            "轮次消息来源",
          );
          const namespace = localNamespace(
            messages.source,
            turnCondition.id,
            "操作栏条件模块导入",
          );
          const [condition, check] = single(
            [
              ...turn.matchAll(
                new RegExp(
                  `(\\(0,${RegExp.escape(namespace)}\\.[\\w$]+\\))\\(${RegExp.escape(turnValue)}\\)`,
                  "g",
                ),
              ),
            ],
            "轮次操作栏条件",
          );
          const [, assistant] = single(
            [...turn.matchAll(/assistantItem:([^,}]+)/g)],
            "轮次助手消息",
          );
          const [, images] = single([...turn.matchAll(/imageItems:([\w$]+)/g)], "轮次图片");
          replace(
            messages,
            condition,
            `${check}(${turnValue},${api}.hasMessageActions(${assistant},${images}))`,
          );
          append(
            messages,
            `${renderActions}=${api}.messageActions(${renderActions});${renderTurn}=${api}.turnActions(${renderTurn},()=>${renderActions});`,
          );
        },
        {
          page: "chat",
          use: usesEarly,
          after: [reactModule, turnCondition, copyModule, actionRowModule],
        },
      );
    }

    {
      const useApprovalEnabled = createStoreHook(
        CHATGPT_APPROVAL_EVENT,
        () => chatgptApprovalEnabled,
      );
      bridge.approval = (fn) =>
        function (props) {
          const enabled = useApprovalEnabled();
          const item = native.useMemo(() => {
            if (!enabled) return props.item;
            const request = props.item.request;
            const body = request?.body;
            const actions = body?.actions ?? [];
            const action = actions.find(
              (candidate) =>
                candidate.name !== "approve_for_me" && (candidate.allow_once ?? candidate.allow),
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
                  actions: [
                    {
                      ...action,
                      name: "allow_once",
                      allow,
                      split_action_options: [],
                    },
                  ],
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
            if (
              !automatic ||
              status !== "idle" ||
              actions.isLoading ||
              attempted.current === target
            ) {
              return;
            }
            attempted.current = target;
            actions.onApprove();
          }, [automatic, actions, target, status]);
          return hidden ? null : card;
        };

      patchSource(
        "授权组件模块",
        (source) =>
          source.includes(".codex_mcp_elicitation?.kind") &&
          source.includes("approveDisabled:") &&
          source.includes("connectionRequired"),
        (approval) => {
          const render = declared(
            approval,
            "授权组件",
            (source) =>
              source.includes("scopedApproveAction:") && source.includes("approveDisabled:"),
          );
          append(approval, `${render}=${api}.approval(${render});`);
        },
        {
          page: "chat",
          use: (items) => items.approval,
          after: [subscriptionModule, contentModule],
        },
      );
    }

    {
      bridge.analysis = (fn) =>
        function (props) {
          return native.createElement(
            fn,
            chatgptAutoCollapseEnabled ? { ...props, defaultExpanded: false } : props,
          );
        };

      patchSource(
        "分析内容模块",
        (source) => source.includes('"chatgpt.pythonExecution.status"'),
        (analysis) => {
          const activity = declared(
            analysis,
            "分析内容组件",
            (source) =>
              source.includes("defaultExpanded:") &&
              source.includes(".code.length") &&
              source.includes(".output.length"),
          );
          append(analysis, `${activity}=${api}.analysis(${activity});`);
        },
        { page: "chat", use: (items) => items.collapse },
      );
    }

    {
      const usesPlan = (items) => items.plan;
      const currentFakePlan = () =>
        localStorage.getItem(CHATGPT_FAKE_PLAN_ENABLED_KEY) === "true"
          ? localStorage.getItem(CHATGPT_FAKE_PLAN_KEY) || "pro"
          : "";
      bridge.fakePlanAccounts = (result) => {
        const plan = currentFakePlan();
        return !plan || !result?.accounts
          ? result
          : {
              ...result,
              accounts: Object.fromEntries(
                Object.entries(result.accounts).map(([id, entry]) => [
                  id,
                  { ...entry, account: { ...entry.account, plan_type: plan } },
                ]),
              ),
            };
      };
      bridge.fakeDocumentAuth = (fn) =>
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
        };

      hook(
        "会员类型",
        (source) =>
          source.includes('.FREE="free"') &&
          source.includes('.PRO="pro"') &&
          source.includes('.EDUCATION_CBP="education"'),
        (exportsObject) => {
          const [, planEnum] = findExport(
            exportsObject,
            "会员枚举",
            (value) => value?.FREE === "free" && value?.PRO === "pro",
          );
          chatgptPlanTypes = Object.values(planEnum);
          updateChatgptFakePlanControls();
        },
        { use: usesPlan, eager: true },
      );

      wrap(
        "账号会员模块",
        (source) => source.includes("readAccounts") && source.includes("queryClient.fetchQuery"),
        (source) => source.includes("readAccounts") && source.includes("queryClient.fetchQuery"),
        (fn) =>
          async function (...args) {
            const result = await fn.apply(this, args);
            const plan = currentFakePlan();
            return plan
              ? {
                  ...result,
                  accounts: result.accounts.map((account) => ({ ...account, plan_type: plan })),
                }
              : result;
          },
        { use: usesPlan },
      );

      patchSource(
        "完整账号模块",
        (source) =>
          source.includes("Account check is missing membership metadata") &&
          source.includes('"/accounts/check/{version}"'),
        (fullAccounts) => {
          const result = single(
            [...fullAccounts.source.matchAll(/([\w$]+)\?\.\(([\w$]+)\),\2(?![\w$])/g)],
            "完整账号查询结果",
          );
          replace(
            fullAccounts,
            result[0],
            `${result[1]}?.(${result[2]}),${api}.fakePlanAccounts(${result[2]})`,
          );
        },
        { use: usesPlan },
      );

      patchSource(
        "账号会话模块",
        (source) =>
          source.includes("getBrowserChatGptDocumentAuth:") &&
          source.includes("readChatGptTokenClaims:"),
        (auth) => {
          const getters = parseExportGetters(auth.source);
          const fnName = getters.getBrowserChatGptDocumentAuth;
          if (!fnName) throw new Error("账号会话接口未匹配");
          append(auth, `${fnName}=${api}.fakeDocumentAuth(${fnName});`);
        },
        { use: usesPlan },
      );
    }

    return { entries, resetComponents };
  }

  function getChatgptPage(pathname = pageWindow.location.pathname) {
    if (pathname === "/") return "home";
    if (pathname.startsWith("/dots/")) return "dot";
    if (/^\/(?:c|share|g\/[^/]+\/(?:shared\/)?c)\//.test(pathname)) return "chat";
  }

  function getChatgptModuleItems(page) {
    const chat = page === "chat";
    return {
      model: "运行时模型切换",
      links: chatgptNewTabEnabled && "中键打开链接",
      copy: (chat || page === "dot") && chatgptCopyButtonEnabled && "复制全文",
      raw: chat && chatgptCopyRawEnabled && "复制原始格式",
      details: chat && chatgptCopyDetailsEnabled && "复制思考内容",
      paste:
        (chat || page === "home") &&
        chatgptPasteMode !== "native" &&
        `粘贴输入：${CHATGPT_PASTE_MODES[chatgptPasteMode]}`,
      info: chat && chatgptMessageInfoEnabled && "显示时间和模型",
      early: chat && chatgptEarlyActionsEnabled && "提前显示操作栏",
      approval: chat && chatgptApprovalEnabled && "自动批准工具",
      collapse: chat && chatgptAutoCollapseEnabled && "收起分析",
      plan: chatgptFakePlanEnabled && `假装会员：${chatgptFakePlanValue}`,
    };
  }

  async function updateChatgptFakePlan() {
    refreshChatgptModuleState();
    if (!chatgptModuleInjectionStarted) return;
    try {
      await pageWindow.__checkerNextRuntimeModelBridge?.refreshAccounts();
    } catch (error) {
      reportChatgptOperationFailure("更新会员设置", error);
    }
  }

  function updateChatgptFakePlanControls() {
    const select = document.getElementById("chatgpt-fake-plan-select");
    const toggle = document.getElementById("chatgpt-fake-plan-toggle");
    if (!(select instanceof HTMLSelectElement)) return;

    const selectedPlan = chatgptPlanTypes?.includes(chatgptFakePlanValue);
    const options = (chatgptPlanTypes ?? []).map((planType) => {
      const option = document.createElement("option");
      option.value = planType;
      option.textContent = planType;
      return option;
    });
    if (!selectedPlan) {
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = chatgptPlanTypes ? "请选择" : "读取中…";
      placeholder.disabled = true;
      options.unshift(placeholder);
    }
    select.replaceChildren(...options);
    select.value = selectedPlan ? chatgptFakePlanValue : "";
    select.disabled = !chatgptPlanTypes;

    if (toggle instanceof HTMLInputElement) {
      toggle.checked = Boolean(selectedPlan && chatgptFakePlanEnabled);
      toggle.disabled = !selectedPlan;
    }
  }



  function updateChatgptRuntimeModelOptions(
    selectedModelValue = undefined,
    selectedThinkingValue = undefined,
  ) {
    const originElement = document.getElementById("chatgpt-runtime-origin");
    const modelElement = document.getElementById("chatgpt-runtime-model");
    const thinkingElement = document.getElementById("chatgpt-runtime-thinking");
    const originSelect = originElement instanceof HTMLSelectElement ? originElement : null;
    const modelSelect = modelElement instanceof HTMLSelectElement ? modelElement : null;
    const thinkingSelect = thinkingElement instanceof HTMLSelectElement ? thinkingElement : null;
    if (!originSelect || !modelSelect || !thinkingSelect) return;

    const modelValue =
      typeof selectedModelValue === "string"
        ? selectedModelValue
        : modelSelect.value === CHATGPT_RUNTIME_CUSTOM_VALUE
          ? ""
          : modelSelect.value;
    const thinkingValue =
      typeof selectedThinkingValue === "string"
        ? selectedThinkingValue
        : thinkingSelect.value === CHATGPT_RUNTIME_CUSTOM_VALUE
          ? ""
          : thinkingSelect.value;
    const createOption = (value, text = value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      return option;
    };
    const state = chatgptRuntimeModelState;
    const models = originSelect.value === state?.origin ? state.models : [];
    const createPlaceholder = (
      text = !state || state.loading ? "读取中…" : state.origin === "dot" ? "Dot 默认" : "默认",
    ) => {
      const option = createOption("", text);
      option.disabled = true;
      return option;
    };
    const modelOptions = modelValue ? [] : [createPlaceholder()];
    modelOptions.push(
      ...models.map((model) =>
        createOption(
          model.slug,
          model.title === model.slug ? model.slug : `${model.slug}（${model.title}）`,
        ),
      ),
    );
    if (modelValue && !models.some((model) => model.slug === modelValue)) {
      modelOptions.push(createOption(modelValue));
    }
    modelOptions.push(createOption(CHATGPT_RUNTIME_CUSTOM_VALUE, "自定义…"));
    modelSelect.replaceChildren(...modelOptions);
    modelSelect.value = modelValue;

    const selectedModel = models.find((model) => model.slug === modelValue);
    const efforts = [
      ...new Set(
        selectedModel?.thinkingEfforts ??
          (state?.origin === "dot" && !modelValue
            ? models.flatMap((model) => model.thinkingEfforts)
            : []),
      ),
    ].map(String);
    const thinkingOptions = chatgptRuntimeModelState?.available
      ? [createOption("", "未指定")]
      : [createPlaceholder()];
    thinkingOptions.push(...efforts.map((effort) => createOption(effort)));
    if (thinkingValue && !efforts.includes(thinkingValue)) {
      thinkingOptions.push(createOption(thinkingValue));
    }
    thinkingOptions.push(createOption(CHATGPT_RUNTIME_CUSTOM_VALUE, "自定义…"));
    thinkingSelect.replaceChildren(...thinkingOptions);
    thinkingSelect.value = thinkingValue;
  }

  function reportChatgptFailure(message) {
    if (chatgptReportedFailures.has(message)) return;
    chatgptReportedFailures.add(message);
    console.error(`[CheckerNext] ${message}`);
  }

  function reportChatgptInjectionFailure(error) {
    chatgptInjectionFailure = String(error);
    reportChatgptFailure(`模块注入失败：${error}`);
    updateChatgptInjectionStatus();
  }

  function reportChatgptOperationFailure(operation, error) {
    console.error(`[CheckerNext] ${operation}失败：`, error);
  }

  let activeTooltipTrigger = null;

  function setHelpTooltipText(trigger, text) {
    if (!trigger) return;
    trigger.dataset.tooltip = text;
    if (activeTooltipTrigger === trigger) {
      const box = document.getElementById("checker-next-tooltip-box");
      if (box) box.textContent = text;
    }
  }

  function updateChatgptInjectionStatus() {
    if (!isChatgptMode) return;
    const status = document.getElementById("chatgpt-injection-status");
    const trigger = document.getElementById("chatgpt-module-injection-tooltip");
    if (!status) return;

    const page = getChatgptPage();
    const items = Object.values(getChatgptModuleItems(page))
      .filter(Boolean)
      .map((item) => `• ${item}`)
      .join("\n");
    const state = chatgptModuleState;
    const errors = [
      ...(chatgptInjectionFailure ? [chatgptInjectionFailure] : []),
      ...(state?.errors ?? []),
    ];
    const loading = state?.loading ?? [];
    const pending = state?.pending ?? ["原生路由入口"];
    const refreshItems = state?.refresh ?? [];
    const refresh =
      chatgptModuleInjectionEnabled !== chatgptModuleInjectionStarted
        ? chatgptModuleInjectionEnabled
          ? `刷新页面后启用模块注入：\n${items}`
          : "刷新页面后关闭模块注入。"
        : refreshItems.length
          ? `刷新页面后启用：\n${refreshItems.map((item) => `• ${item}`).join("\n")}`
          : null;
    let label = "未完成";
    let color = "#bbbbbb";
    if (errors.length) {
      label = "注入失败";
      color = "#ff6b6b";
    } else if (refresh) {
      label = "刷新生效";
      color = "#ffd700";
    } else if (!chatgptModuleInjectionEnabled) {
      label = "注入关闭";
    } else if (loading.length) {
      label = "加载中";
    } else if (state?.delivered && pending.length === 0) {
      label = "注入成功";
      color = "#98fb98";
    }
    const description = [...errors];
    if (refresh) description.push(refresh);
    if (label === "注入关闭") description.push("模块注入已关闭。");
    if (chatgptModuleInjectionStarted) {
      if (loading.length)
        description.push(`正在加载：\n${loading.map((file) => `• ${file}`).join("\n")}`);
      if (pending.length)
        description.push(`待接入：\n${pending.map((item) => `• ${item}`).join("\n")}`);
      if (label === "注入成功") description.push(`当前页面已注入：\n${items}`);
    }
    status.innerText = label;
    status.style.color = color;
    setHelpTooltipText(trigger, description.join("\n\n"));
  }

  function updateChatgptRuntimeModelControls() {
    if (!isChatgptMode) return;
    updateChatgptInjectionStatus();
    const originElement = document.getElementById("chatgpt-runtime-origin");
    const modelElement = document.getElementById("chatgpt-runtime-model");
    const thinkingElement = document.getElementById("chatgpt-runtime-thinking");
    const originSelect = originElement instanceof HTMLSelectElement ? originElement : null;
    const modelSelect = modelElement instanceof HTMLSelectElement ? modelElement : null;
    const thinkingSelect = thinkingElement instanceof HTMLSelectElement ? thinkingElement : null;
    if (!originSelect || !modelSelect || !thinkingSelect) return;

    const state = chatgptRuntimeModelState;
    const page = pageWindow.location.pathname + pageWindow.location.search;
    const pageChanged = modelSelect.dataset.page !== page;
    modelSelect.dataset.page = page;
    const isDot = state?.origin === "dot";
    const controlsDisabled = !chatgptModuleInjectionStarted || !state?.available;
    originSelect.disabled = controlsDisabled || isDot;
    originSelect.querySelector('[value="dot"]').hidden = !isDot;
    modelSelect.disabled = controlsDisabled;
    thinkingSelect.disabled = controlsDisabled;
    if (state && (pageChanged || document.activeElement !== originSelect))
      originSelect.value = state.origin;
    const error = document.getElementById("chatgpt-runtime-error");
    if (error) {
      error.textContent = state?.error ?? "";
      error.hidden = !state?.error;
    }

    let modelValue = pageChanged ? "" : undefined;
    let thinkingValue = pageChanged ? "" : undefined;
    if (state) {
      if (pageChanged || document.activeElement !== modelSelect) modelValue = state.model ?? "";
      if (pageChanged || document.activeElement !== thinkingSelect) {
        thinkingValue = typeof state.thinkingEffort === "string" ? state.thinkingEffort : "";
      }
    }
    updateChatgptRuntimeModelOptions(modelValue, thinkingValue);
  }

  function requestChatgptRuntimeModelState() {
    if (!isChatgptMode || !chatgptModuleInjectionStarted) return;
    runtimeModelController?.request();
  }

  function formatChatgptConversation(turns, conversationId) {
    const sections = [];
    let role;
    let text = "";
    const flush = () => {
      if (text) sections.push(`「${role}」\n${text}`);
      text = "";
    };
    for (const { turn } of turns ?? []) {
      for (const item of turn.items) {
        const messageText = pageWindow.__checkerNextRuntimeModelBridge.getMessageText(
          item,
          conversationId,
        );
        if (!messageText) continue;
        const messageRole = item.type === "user-message" ? "用户" : "助手";
        if (role !== messageRole) flush();
        role = messageRole;
        text = text ? `${text}\n\n${messageText}` : messageText;
      }
      flush();
    }
    if (!sections.length) throw new Error("会话中没有可复制的正文");
    return sections.join("\n\n========\n\n");
  }

  function formatDotConversation(controller) {
    const { messages } = controller.services.conversations.get(controller.roomId);
    const { room } = controller.state.getSnapshot();
    const sections = messages
      .filter((message) => !message.deletedAt && message.text)
      .map((message) => {
        const sender = message.self
          ? "用户"
          : (room?.members.find((member) => member.id === message.senderId)?.name ??
            message.senderName ??
            "助手");
        return `「${sender}」\n${message.text}`;
      });
    if (!sections.length) throw new Error("会话中没有可复制的正文");
    return sections.join("\n\n========\n\n");
  }

  // 全局状态：记录弹窗是否正在显示
  let isDisplayBoxVisible = false;
  let iconPrimaryColor = "#888";
  let iconSecondaryColor = "#666";
  let panelHoverCheck = null;
  let powFetched = false;
  let codexFetched = false;

  window.addEventListener(
    "mousemove",
    (event) => {
      panelHoverCheck?.(event);
    },
    true,
  );

  function createElements() {
    if (!document.body) {
      requestAnimationFrame(createElements);
      return;
    }

    if (document.getElementById("checker-next-displayBox")) return;
    document.getElementById("checker-next-collapsed-indicator")?.remove();
    document.getElementById("checker-next-tooltip-box")?.remove();

    const displayBox = document.createElement("div");
    displayBox.id = "checker-next-displayBox";
    displayBox.dataset.mode = currentPageMode;
    Object.assign(displayBox.style, {
      position: "fixed",
      top: "50%",
      right: "20px",
      width: "248px",
      padding: "0",
      maxHeight: "calc(100vh - 20px)",
      overflowX: "hidden",
      overflowY: "auto",
      scrollbarWidth: "thin",
      backgroundColor: "rgba(0, 0, 0, 0.7)",
      color: "#fff",
      fontSize: "14px",
      borderRadius: "8px",
      boxShadow: "0 4px 8px rgba(0, 0, 0, 0.3)",
      zIndex: "10000",
      transition: "height 0.3s ease",
      opacity: "0",
      transform: "translateY(-50%) translateX(4px) scale(0.98)",
      pointerEvents: "none",
      height: "auto",
    });

    const scriptVersion =
      typeof GM_info === "object" &&
      GM_info &&
      typeof GM_info.script === "object" &&
      typeof GM_info.script.version === "string"
        ? GM_info.script.version
        : "";

    const renderHelp = (id, extraStyle = "") =>
      `<span id="${id}" class="checker-next-help"${extraStyle ? ` style="${extraStyle}"` : ""}>?</span>`;
    const renderSwitch = (id) => `
      <label class="checker-next-switch">
        <input type="checkbox" id="${id}-toggle">
        <span id="${id}-slider" class="checker-next-slider"></span>
      </label>`;
    const renderToggleRow = ({ id, label }) => `
      <div id="${id}-container" class="checker-next-row">
        <span>${label}${renderHelp(`${id}-tooltip`)}</span>
        ${renderSwitch(id)}
      </div>`;

    const quotaSections = [
      ["deep-research", "深度研究"],
      ["image-gen", "图片生成"],
      ["file-upload", "文件上传"],
      ["paste-text-to-file", "粘贴文本为文件"],
    ];
    const copyToggles = [
      {
        id: "chatgpt-copy-button",
        label: "复制按钮",
        tooltip: "在右上角显示复制全文按钮。",
        enabled: () => chatgptCopyButtonEnabled,
        key: CHATGPT_COPY_BUTTON_ENABLED_KEY,
        set: (value) => {
          chatgptCopyButtonEnabled = value;
          pageWindow.dispatchEvent(new pageWindow.Event(CHATGPT_COPY_EVENT));
        },
      },
      {
        id: "chatgpt-copy-raw",
        label: "- 复制原始格式",
        tooltip: "复制呈现 <Link>、<Cite> 等标签的原始格式。",
        enabled: () => chatgptCopyRawEnabled,
        key: CHATGPT_COPY_RAW_KEY,
        set: (value) => {
          chatgptCopyRawEnabled = value;
        },
      },
      {
        id: "chatgpt-copy-details",
        label: "- 复制思考内容",
        tooltip: "复制时包含思考与工具调用内容。",
        enabled: () => chatgptCopyDetailsEnabled,
        key: CHATGPT_COPY_DETAILS_KEY,
        set: (value) => {
          chatgptCopyDetailsEnabled = value;
        },
      },
    ];
    const extraToggles = [
      {
        id: "chatgpt-auto-collapse",
        label: "收起分析",
        tooltip: "折叠分析代码块。",
        enabled: () => chatgptAutoCollapseEnabled,
        key: CHATGPT_AUTO_COLLAPSE_KEY,
        set: (value) => {
          chatgptAutoCollapseEnabled = value;
        },
      },
      {
        id: "chatgpt-approval",
        label: "自动批准工具",
        tooltip: "自动为每次工具请求选择允许。",
        enabled: () => chatgptApprovalEnabled,
        key: CHATGPT_APPROVAL_KEY,
        set: (value) => {
          chatgptApprovalEnabled = value;
          pageWindow.dispatchEvent(new pageWindow.Event(CHATGPT_APPROVAL_EVENT));
        },
      },
      {
        id: "chatgpt-message-info",
        label: "显示消息时间",
        tooltip: "在消息末尾显示时间与模型信息。",
        enabled: () => chatgptMessageInfoEnabled,
        key: CHATGPT_MESSAGE_INFO_KEY,
        set: (value) => {
          chatgptMessageInfoEnabled = value;
          pageWindow.dispatchEvent(new pageWindow.Event(CHATGPT_MESSAGE_INFO_EVENT));
        },
      },
      {
        id: "chatgpt-early-actions",
        label: "提前显示操作栏",
        tooltip: "思考中提前显示消息底部的操作栏。",
        enabled: () => chatgptEarlyActionsEnabled,
        key: CHATGPT_EARLY_ACTIONS_KEY,
        set: (value) => {
          chatgptEarlyActionsEnabled = value;
          pageWindow.dispatchEvent(new pageWindow.Event(CHATGPT_EARLY_ACTIONS_EVENT));
        },
      },
      {
        id: "chatgpt-new-tab",
        label: "中键打开链接",
        tooltip: "让侧栏和菜单支持中键和Ctrl单击。",
        enabled: () => chatgptNewTabEnabled,
        key: CHATGPT_NEW_TAB_KEY,
        set: (value) => {
          chatgptNewTabEnabled = value;
          newTabSignal.set(value);
        },
      },
      {
        id: "chatgpt-selection-popover",
        label: "禁用划词悬浮窗",
        tooltip: "隐藏划词和编辑时的悬浮菜单。",
        enabled: () => chatgptSelectionPopoverDisabled,
        key: CHATGPT_SELECTION_POPOVER_DISABLED_KEY,
        set: (value) => {
          chatgptSelectionPopoverDisabled = value;
          chatgptSelectionPopoverStyle.media = value ? "all" : "not all";
        },
      },
    ];
    const allToggles = [
      {
        id: "chatgpt-module-injection",
        tooltip: "正在检查 ChatGPT 模块补丁。",
        enabled: () => chatgptModuleInjectionEnabled,
        key: CHATGPT_MODULE_INJECTION_ENABLED_KEY,
        set: (value) => {
          chatgptModuleInjectionEnabled = value;
        },
      },
      ...copyToggles,
      ...extraToggles,
    ];

    const contentWrapper = document.createElement("div");
    contentWrapper.style.padding = "10px";
    contentWrapper.innerHTML = `
      <style>
        #checker-next-displayBox[data-mode="codex"] :is(#pow-section, #chatgpt-runtime-model-section, #deep-research-section, #file-upload-section, #paste-text-to-file-section, #image-gen-section, #features-section) {
          display: none !important;
        }
        #checker-next-displayBox[data-mode="codex"] #codex-section,
        #checker-next-displayBox[data-mode="chatgpt"] #features-section {
          display: block !important;
          margin-top: 0 !important;
        }
        #checker-next-displayBox[data-mode="chatgpt"] #codex-section {
          display: block !important;
        }
        #checker-next-displayBox[data-mode="chatgpt"] .codex-section-title {
          margin-bottom: 2px !important;
        }
        #codex-section a {
          color: #8ab4f8;
          text-decoration: none;
        }
        #codex-section a:hover {
          text-decoration: underline;
        }
        .checker-next-section {
          margin-top: 10px;
        }
        .checker-next-title {
          margin-bottom: 2px;
        }
        .checker-next-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        #checker-next-tooltip-box:empty { display: none; }
        .checker-next-help {
          cursor: pointer;
          color: #fff;
          font-size: 12px;
          display: inline-block;
          width: 14px;
          height: 14px;
          line-height: 14px;
          text-align: center;
          border-radius: 50%;
          border: 1px solid #fff;
          margin-left: 3px;
        }
        .checker-next-select,
        #chatgpt-runtime-model-section select {
          box-sizing: border-box;
          background-color: #333;
          color: #fff;
          border: 0;
          border-radius: 4px;
          padding: 4px 8px;
          font-size: 11px;
          cursor: pointer;
          outline: none;
          line-height: 1em;
        }
        #chatgpt-runtime-model-section select {
          width: 100%;
        }
        .checker-next-switch {
          position: relative;
          display: inline-block;
          width: 28px;
          height: 16px;
          cursor: pointer;
          flex-shrink: 0;
        }
        .checker-next-switch input {
          opacity: 0;
          width: 0;
          height: 0;
        }
        .checker-next-slider {
          position: absolute;
          inset: 0;
          background-color: #555;
          transition: 0.3s;
          border-radius: 16px;
        }
        .checker-next-slider::before {
          content: "";
          position: absolute;
          height: 10px;
          width: 10px;
          left: 3px;
          bottom: 3px;
          background-color: #fff;
          transition: 0.3s;
          border-radius: 50%;
        }
        .checker-next-switch input:checked + .checker-next-slider {
          background-color: #4caf50;
        }
        .checker-next-switch input:checked + .checker-next-slider::before {
          transform: translateX(12px);
        }
        .checker-next-switch input:disabled + .checker-next-slider {
          cursor: not-allowed;
          opacity: 0.6;
        }
        .checker-next-footer {
          margin-top: 12px;
          padding-top: 8px;
          border-top: 0.5px solid rgba(255, 255, 255, 0.15);
          font-size: 10px;
          color: rgba(255, 255, 255, 0.5);
          text-align: center;
          letter-spacing: 0.3px;
        }
        .checker-next-footer a {
          color: inherit;
          text-decoration: none;
        }
      </style>
      <div id="pow-section">
        <div class="checker-next-title"><strong>ChatGPT</strong></div>
        PoW难度：<button type="button" id="difficulty" aria-describedby="checker-next-tooltip-box" style="border: 0; padding: 0; background: none; color: inherit; font: inherit; cursor: pointer;">${formatDifficulty(powDifficulty)}</button><span id="difficulty-level" style="margin-left: 3px"></span>${renderHelp("difficulty-tooltip")}<br>
        <span id="persona-container" style="display: block">用户类型：<span id="persona">...</span></span>
        <span id="user-region-container" style="display: block">用户地区：<span id="user-region">${[userRegionValue, billingCurrency].filter(Boolean).join(" / ") || "..."}</span></span>
        <span id="locale-info-container" style="display: block">时区语言：<span id="locale-info">${[chatgptRuntimeEnvironmentState?.timeZone, chatgptRuntimeEnvironmentState?.locale].filter(Boolean).join(" / ") || "..."}</span></span>
      </div>
      <div id="chatgpt-runtime-model-section" class="checker-next-section">
        <div style="margin-bottom: 4px;">
          <strong>模型</strong>${renderHelp("chatgpt-runtime-model-tooltip")}
        </div>
        <div style="display: grid; grid-template-columns: 44px minmax(0, 1fr); gap: 4px; align-items: center;">
          <label for="chatgpt-runtime-origin">模式</label>
          <select id="chatgpt-runtime-origin">
            <option value="chat">Chat</option>
            <option value="work">Work</option>
            <option value="dot" hidden>Dot</option>
          </select>
          <label for="chatgpt-runtime-model">模型</label>
          <select id="chatgpt-runtime-model">
            <option value="" disabled selected>读取中…</option>
            <option value="${CHATGPT_RUNTIME_CUSTOM_VALUE}">自定义…</option>
          </select>
          <label for="chatgpt-runtime-thinking">思考</label>
          <select id="chatgpt-runtime-thinking">
            <option value="" disabled selected>读取中…</option>
            <option value="${CHATGPT_RUNTIME_CUSTOM_VALUE}">自定义…</option>
          </select>
        </div>
        <div id="chatgpt-runtime-error" hidden style="margin-top: 4px; font-size: 11px; color: #ff6b6b; overflow-wrap: anywhere;"></div>
      </div>
      ${quotaSections
        .map(
          ([id, title]) => `
      <div id="${id}-section" class="checker-next-section" style="display: none">
        <div class="checker-next-section checker-next-title"><strong>${title}</strong></div>
        剩余次数：<span id="${id}-usage">...</span><br>
        重置时间：<span id="${id}-reset-time">...</span>
      </div>`,
        )
        .join("")}
      <div id="memory-section" class="checker-next-section" style="display: none">
        <div class="checker-next-section checker-next-title"><strong>模型记忆</strong></div>
        记忆容量：<span id="memory-usage">...</span>
      </div>
      <div id="codex-section" class="checker-next-section" style="display: none">
        <div class="codex-section-title" style="margin-bottom: 8px;">
          <strong>Codex</strong>${renderHelp("codex-tooltip")}
        </div>
        <div id="codex-windows-container">${isChatgptMode ? '<a href="#settings/Usage">查看用量</a>' : "额度：..."}</div>
        <div id="codex-credits-container" class="checker-next-section" style="display: none;">
          <div class="checker-next-title">
            <strong>积分</strong>${renderHelp("codex-credits-tooltip")}
          </div>
          剩余积分：<span id="codex-credits-value">...</span>
        </div>
        <div id="codex-reset-credits-container" class="checker-next-section" style="display: none;">
          <div class="checker-next-title"><strong>重置机会</strong></div>
          可用次数：<span id="codex-reset-credits-count">...</span>
          <div id="codex-reset-credits-expirations" style="margin-top: 2px; white-space: pre-line;"></div>
          <a id="codex-reset-credits-link" href="${isCodexMode ? "/#settings/Usage" : "#settings/Usage"}" style="display: none; margin-top: 2px;">查看到期时间</a>
        </div>
      </div>
      <div id="features-section" class="checker-next-section" style="display: none">
        <div class="checker-next-section checker-next-title">
          <strong>功能</strong>${renderHelp("features-tooltip")}
        </div>
        <div id="chatgpt-module-injection-container" class="checker-next-row">
          <span>模块注入：<span id="chatgpt-injection-status" style="color: #bbbbbb;">检查中</span>${renderHelp("chatgpt-module-injection-tooltip")}</span>
          ${renderSwitch("chatgpt-module-injection")}
        </div>
        ${copyToggles.map(renderToggleRow).join("")}
        <div id="chatgpt-paste-mode-container" class="checker-next-row">
          <label for="chatgpt-paste-mode-select">粘贴输入${renderHelp("chatgpt-paste-mode-tooltip")}</label>
          <select id="chatgpt-paste-mode-select" class="checker-next-select">
            ${Object.entries(CHATGPT_PASTE_MODES)
              .map(([value, label]) => `<option value="${value}">${label}</option>`)
              .join("")}
          </select>
        </div>
        ${extraToggles.map(renderToggleRow).join("")}
        <div id="chatgpt-fake-plan-container" class="checker-next-row">
          <span>假装
          <select id="chatgpt-fake-plan-select" class="checker-next-select" style="width: 140px;">
            <option value="" disabled>读取中…</option>
          </select>${renderHelp("chatgpt-fake-plan-tooltip", "margin-right: 2px;")}</span>
          ${renderSwitch("chatgpt-fake-plan")}
        </div>
      </div>
      <div class="checker-next-footer">
        <a href="https://github.com/zetaloop/chatgpt-checker-next" target="_blank">ChatGPT Checker Next</a>${scriptVersion ? ` <a href="https://github.com/zetaloop/chatgpt-checker-next/raw/refs/heads/main/chatgpt-checker-next.user.js" target="_blank">v${scriptVersion}</a>` : ""}
      </div>`;
    displayBox.appendChild(contentWrapper);
    document.body.appendChild(displayBox);

    let displayBoxInitialized = false;
    const resizeObserver = new ResizeObserver(() => {
      if (!displayBoxInitialized) return;
      displayBox.style.height = `${contentWrapper.offsetHeight}px`;
    });
    resizeObserver.observe(contentWrapper);

    if (isDisplayBoxVisible) {
      displayBox.style.transition = "none";
      displayBox.style.height = `${contentWrapper.offsetHeight}px`;
      displayBox.style.opacity = "1";
      displayBox.style.transform = "translateY(-50%) translateX(0) scale(1)";
      displayBox.style.pointerEvents = "auto";
      void displayBox.offsetHeight;
      displayBox.style.transition =
        "height 0.2s ease, opacity 0.06s ease-out, transform 0.06s ease-out";
      displayBoxInitialized = true;
    }

    const collapsedIndicator = document.createElement("div");
    collapsedIndicator.id = "checker-next-collapsed-indicator";
    Object.assign(collapsedIndicator.style, {
      position: "fixed",
      top: "50%",
      right: "28px",
      transform: "translateY(-50%)",
      width: "32px",
      height: "32px",
      backgroundColor: "transparent",
      borderRadius: "50%",
      cursor: "pointer",
      zIndex: "10000",
      padding: "4px",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      transition: "all 0.3s ease",
      opacity: isDisplayBoxVisible ? "0" : "1",
    });

    collapsedIndicator.innerHTML = `
      <svg id="status-icon" width="32" height="32" viewBox="0 0 64 64" style="transition: all 0.3s ease;">
        <defs>
          <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:${iconPrimaryColor};stop-opacity:1" />
            <stop offset="100%" style="stop-color:${iconSecondaryColor};stop-opacity:1" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>
        <g id="icon-group" filter="url(#glow)">
          <circle cx="32" cy="32" r="28" fill="url(#gradient)" stroke="#fff" stroke-width="2"/>
          <circle cx="32" cy="32" r="20" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="100">
            <animateTransform attributeName="transform" attributeType="XML" type="rotate" from="0 32 32" to="360 32 32" dur="8s" repeatCount="indefinite"/>
          </circle>
          <circle cx="32" cy="32" r="12" fill="none" stroke="#fff" stroke-width="2">
            <animate attributeName="r" values="12;14;12" dur="2s" repeatCount="indefinite"/>
          </circle>
          <circle id="center-dot" cx="32" cy="32" r="4" fill="#fff">
            <animate attributeName="r" values="4;6;4" dur="2s" repeatCount="indefinite"/>
          </circle>
        </g>
      </svg>`;
    document.body.appendChild(collapsedIndicator);

    const tooltipBox = document.createElement("div");
    tooltipBox.id = "checker-next-tooltip-box";
    Object.assign(tooltipBox.style, {
      position: "fixed",
      backgroundColor: "rgba(0, 0, 0, 0.8)",
      color: "#fff",
      padding: "8px 12px",
      borderRadius: "5px",
      fontSize: "12px",
      zIndex: "10001",
      width: "240px",
      lineHeight: "1.4",
      whiteSpace: "pre-line",
      pointerEvents: "none",
    });
    document.body.appendChild(tooltipBox);

    const hideTooltip = () => {
      activeTooltipTrigger = null;
      tooltipBox.textContent = "";
    };

    const isPointInRect = (x, y, rect) =>
      x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;

    function showDisplayBox() {
      displayBox.style.transition = "none";
      displayBox.style.height = `${contentWrapper.offsetHeight}px`;
      void displayBox.offsetHeight;
      displayBox.style.transition =
        "height 0.2s ease, opacity 0.06s ease-out, transform 0.06s ease-out";
      displayBox.style.opacity = "1";
      displayBox.style.transform = "translateY(-50%) translateX(0) scale(1)";
      displayBox.style.pointerEvents = "auto";
      displayBoxInitialized = true;
      isDisplayBoxVisible = true;
      requestChatgptRuntimeModelState();
      collapsedIndicator.style.opacity = "0";
    }

    function hideDisplayBox() {
      hideTooltip();
      displayBox.style.opacity = "0";
      displayBox.style.transform = "translateY(-50%) translateX(2px) scale(0.98)";
      displayBox.style.pointerEvents = "none";
      displayBoxInitialized = false;
      isDisplayBoxVisible = false;
      collapsedIndicator.style.opacity = "1";
    }

    panelHoverCheck = (event) => {
      const overIndicator = isPointInRect(
        event.clientX,
        event.clientY,
        collapsedIndicator.getBoundingClientRect(),
      );
      const overDisplayBox = isPointInRect(
        event.clientX,
        event.clientY,
        displayBox.getBoundingClientRect(),
      );

      if (overIndicator && !isDisplayBoxVisible) {
        showDisplayBox();
      } else if (
        !overIndicator &&
        !overDisplayBox &&
        isDisplayBoxVisible &&
        !(
          document.activeElement instanceof HTMLSelectElement &&
          displayBox.contains(document.activeElement)
        )
      ) {
        hideDisplayBox();
      }
    };

    collapsedIndicator.addEventListener("mouseenter", () => {
      if (!isDisplayBoxVisible) showDisplayBox();
    });
    displayBox.addEventListener("mouseleave", () => {
      if (
        !(document.activeElement instanceof HTMLSelectElement) ||
        !displayBox.contains(document.activeElement)
      ) {
        hideDisplayBox();
      }
    });
    displayBox.addEventListener("mouseover", (event) => {
      const trigger =
        event.target instanceof Element ? event.target.closest("[data-tooltip]") : null;
      if (!trigger || !displayBox.contains(trigger) || activeTooltipTrigger === trigger) return;
      activeTooltipTrigger = trigger;
      tooltipBox.textContent = trigger.dataset.tooltip;
      const tooltipWidth = 240;
      const left =
        event.clientX - tooltipWidth - 10 < 10
          ? event.clientX + 20
          : event.clientX - tooltipWidth - 10;
      tooltipBox.style.left = `${left}px`;
      tooltipBox.style.top = `${event.clientY - 40}px`;
    });
    displayBox.addEventListener("mouseout", (event) => {
      if (
        activeTooltipTrigger &&
        (!(event.relatedTarget instanceof Node) ||
          !activeTooltipTrigger.contains(event.relatedTarget))
      ) {
        hideTooltip();
      }
    });
    displayBox.addEventListener("change", (event) => {
      if (event.target instanceof HTMLSelectElement) event.target.blur();
    });
    displayBox.addEventListener(
      "wheel",
      (event) => {
        if (displayBox.scrollHeight <= displayBox.clientHeight) return;
        displayBox.scrollTop += event.deltaY;
        event.preventDefault();
        event.stopPropagation();
      },
      { passive: false },
    );

    const staticTooltips = {
      "difficulty-tooltip":
        "这个数值越大，相当于 ChatGPT 认为你的 IP 风险越低。点击数值切换十六进制与十进制。",
      "codex-tooltip":
        "首次使用后开始计时，通用额度用于 Codex、Work 等，ChatPass 额度用于授权其他应用使用。",
      "codex-credits-tooltip": "单独购买的积分，可用于 Codex 任务。",
      "features-tooltip": "刷新页面生效。",
      "chatgpt-runtime-model-tooltip": "乱改会触发风控。",
      "chatgpt-paste-mode-tooltip":
        "文本优先：超出模型长度才转为附件。\n仅文本：无论如何都粘贴为文本。\n仅附件：粘贴文本都转附件上传。\n原版：按字数自动决定转为附件。",
      "chatgpt-fake-plan-tooltip": "可能导致功能异常，不影响模型列表。",
    };
    for (const [id, text] of Object.entries(staticTooltips)) {
      setHelpTooltipText(document.getElementById(id), text);
    }
    for (const item of allToggles) {
      setHelpTooltipText(document.getElementById(`${item.id}-tooltip`), item.tooltip);
    }

    function bindToggle({ id, enabled, key, set }) {
      const toggle = document.getElementById(`${id}-toggle`);
      if (!(toggle instanceof HTMLInputElement)) return;
      toggle.checked = enabled();
      toggle.addEventListener("change", () => {
        set(toggle.checked);
        localStorage.setItem(key, String(toggle.checked));
        refreshChatgptModuleState();
      });
    }

    function bindChatgptRuntimeModelControls() {
      const originElement = document.getElementById("chatgpt-runtime-origin");
      const modelElement = document.getElementById("chatgpt-runtime-model");
      const thinkingElement = document.getElementById("chatgpt-runtime-thinking");
      const originSelect = originElement instanceof HTMLSelectElement ? originElement : null;
      const modelSelect = modelElement instanceof HTMLSelectElement ? modelElement : null;
      const thinkingSelect = thinkingElement instanceof HTMLSelectElement ? thinkingElement : null;
      if (!originSelect || !modelSelect || !thinkingSelect) return;

      function apply(detail) {
        if (!chatgptModuleInjectionStarted) return;
        void runtimeModelController?.apply(detail);
      }

      function bindCustomOption(select, promptText, onChange) {
        let previousValue = select.value;
        select.addEventListener("focus", () => {
          previousValue = select.value;
        });
        select.addEventListener("blur", updateChatgptRuntimeModelControls);
        select.addEventListener("change", () => {
          if (select.value === CHATGPT_RUNTIME_CUSTOM_VALUE) {
            const value = pageWindow.prompt(promptText, previousValue)?.trim();
            if (!value) {
              select.value = previousValue;
              return;
            }
            if (![...select.options].some((option) => option.value === value)) {
              const option = document.createElement("option");
              option.value = value;
              option.textContent = value;
              select.insertBefore(option, select.lastElementChild);
            }
            select.value = value;
          }
          previousValue = select.value;
          onChange(select.value);
        });
      }

      originSelect.addEventListener("change", () => {
        modelSelect.value = "";
        thinkingSelect.value = "";
        updateChatgptRuntimeModelOptions();
        apply({ origin: originSelect.value });
      });
      bindCustomOption(modelSelect, "输入模型 slug", (model) => {
        updateChatgptRuntimeModelOptions();
        if (model) apply({ model });
      });
      bindCustomOption(thinkingSelect, "输入思考强度", (thinkingEffort) => {
        apply({ thinkingEffort: thinkingEffort || null });
      });

      updateChatgptRuntimeModelControls();
      requestChatgptRuntimeModelState();
    }

    function bindChatgptFakePlanSelect() {
      const select = document.getElementById("chatgpt-fake-plan-select");
      const toggle = document.getElementById("chatgpt-fake-plan-toggle");
      if (!(select instanceof HTMLSelectElement) || !(toggle instanceof HTMLInputElement)) return;

      updateChatgptFakePlanControls();

      select.addEventListener("change", () => {
        if (!chatgptPlanTypes?.includes(select.value)) return;
        chatgptFakePlanValue = select.value;
        localStorage.setItem(CHATGPT_FAKE_PLAN_KEY, chatgptFakePlanValue);
        updateChatgptFakePlanControls();
        void updateChatgptFakePlan();
      });
      toggle.addEventListener("change", () => {
        chatgptFakePlanEnabled = toggle.checked;
        localStorage.setItem(
          CHATGPT_FAKE_PLAN_ENABLED_KEY,
          chatgptFakePlanEnabled ? "true" : "false",
        );
        updateChatgptFakePlanControls();
        void updateChatgptFakePlan();
      });
    }

    if (isChatgptMode) {
      const pasteSelect = document.getElementById("chatgpt-paste-mode-select");
      if (pasteSelect instanceof HTMLSelectElement) {
        pasteSelect.value = chatgptPasteMode;
        pasteSelect.addEventListener("change", () => {
          if (!Object.hasOwn(CHATGPT_PASTE_MODES, pasteSelect.value)) return;
          chatgptPasteMode = pasteSelect.value;
          localStorage.setItem(CHATGPT_PASTE_MODE_KEY, chatgptPasteMode);
          refreshChatgptModuleState();
        });
      }
      const difficultyElement = document.getElementById("difficulty");
      difficultyElement?.addEventListener("click", () => {
        powRadix = powRadix === 10 ? 16 : 10;
        localStorage.setItem(CHATGPT_POW_RADIX_KEY, String(powRadix));
        difficultyElement.textContent = formatDifficulty(powDifficulty);
      });
      for (const item of allToggles) bindToggle(item);
      bindChatgptRuntimeModelControls();
      bindChatgptFakePlanSelect();
    }
    if (powFetched) updateDifficultyIndicator(powDifficulty);
  }

  // 创建元素
  createElements();

  // 使用 MutationObserver 观测 DOM 改动
  const observer = new MutationObserver(() => {
    if (!document.getElementById("checker-next-displayBox")) {
      createElements();
    }
  });

  function startObserverWhenReady() {
    if (!document.body) {
      requestAnimationFrame(startObserverWhenReady);
      return;
    }
    observer.observe(document.body, { childList: true, subtree: true });
  }
  startObserverWhenReady();

  function formatDifficulty(difficulty) {
    return difficulty === "..." || powRadix === 16
      ? difficulty
      : Number.parseInt(difficulty, 16).toString();
  }

  // 更新difficulty指示器
  function updateDifficultyIndicator(difficulty) {
    powDifficulty = difficulty;
    const difficultyElement = document.getElementById("difficulty");
    if (difficultyElement) difficultyElement.textContent = formatDifficulty(difficulty);
    const difficultyLevel = document.getElementById("difficulty-level");

    if (difficulty === "...") {
      setIconColors("#888", "#666");
      if (difficultyLevel) difficultyLevel.innerText = "";
      powFetched = false;
      const powSection = document.getElementById("pow-section");
      if (powSection && isCodexMode && codexFetched) powSection.style.display = "none";
      return;
    }

    const cleanDifficulty = difficulty.replace("0x", "").replace(/^0+/, "");
    const hexLength = cleanDifficulty.length;

    let color, secondaryColor, textColor, level;

    if (hexLength <= 2) {
      color = "#F44336";
      secondaryColor = "#d32f2f";
      textColor = "#ff6b6b";
      level = "(风险)";
    } else if (hexLength === 3) {
      color = "#FFC107";
      secondaryColor = "#ffa000";
      textColor = "#ffd700";
      level = "(中等)";
    } else if (hexLength === 4) {
      color = "#8BC34A";
      secondaryColor = "#689f38";
      textColor = "#9acd32";
      level = "(良好)";
    } else {
      color = "#4CAF50";
      secondaryColor = "#388e3c";
      textColor = "#98fb98";
      level = "(优秀)";
    }

    setIconColors(color, secondaryColor);
    if (difficultyLevel) {
      difficultyLevel.innerHTML = `<span style="color: ${textColor}">${level}</span>`;
    }
    powFetched = true;
    const powSection = document.getElementById("pow-section");
    if (powSection) powSection.style.display = "block";
  }

  function setIconColors(primaryColor, secondaryColor) {
    iconPrimaryColor = primaryColor;
    iconSecondaryColor = secondaryColor;
    const gradient = document.querySelector("#gradient");
    if (!gradient) return;
    gradient.innerHTML = `
      <stop offset="0%" style="stop-color:${primaryColor};stop-opacity:1" />
      <stop offset="100%" style="stop-color:${secondaryColor};stop-opacity:1" />
    `;
  }

  // 更新 Codex 用量
  let codexUsageWindows = [];
  let codexCreditsVisible = false;
  let codexResetAvailableCount;
  let codexResetCredits;

  function isCodexWindowDuration(limitWindowSeconds, expectedSeconds) {
    return (
      Number.isFinite(limitWindowSeconds) &&
      limitWindowSeconds > 0 &&
      Math.abs(limitWindowSeconds - expectedSeconds) <= expectedSeconds * 0.05
    );
  }

  function formatCodexWindowLabel(name, limitWindowSeconds) {
    let period = "";
    if (isCodexWindowDuration(limitWindowSeconds, 5 * 60 * 60)) {
      period = "每5小时";
    } else if (isCodexWindowDuration(limitWindowSeconds, 30 * 24 * 60 * 60)) {
      period = "每月";
    } else if (isCodexWindowDuration(limitWindowSeconds, 7 * 24 * 60 * 60)) {
      period = "每周";
    } else if (isCodexWindowDuration(limitWindowSeconds, 24 * 60 * 60)) {
      period = "每天";
    } else if (Number.isFinite(limitWindowSeconds) && limitWindowSeconds > 0) {
      period = `每${formatCodexDuration(limitWindowSeconds, true)}`;
    }
    return period ? `${name} ${period}` : name;
  }

  function getCodexUsageWindows(data) {
    const windows = [];

    function appendWindow(window, name) {
      if (!window || typeof window !== "object") return;
      const limitWindowSeconds = Number.isFinite(window.limit_window_seconds)
        ? window.limit_window_seconds
        : null;
      windows.push({
        label: formatCodexWindowLabel(name, limitWindowSeconds),
        usedPercent: Number.isFinite(window.used_percent)
          ? Math.max(0, Math.min(100, window.used_percent))
          : null,
        resetAfterSeconds: Number.isFinite(window.reset_after_seconds)
          ? window.reset_after_seconds
          : null,
        resetAt: Number.isFinite(window.reset_at) ? window.reset_at * 1000 : null,
        limitWindowSeconds,
      });
    }

    function appendRateLimit(rateLimit, name) {
      if (!rateLimit || typeof rateLimit !== "object") return;
      appendWindow(rateLimit.primary_window, name);
      appendWindow(rateLimit.secondary_window, name);
    }

    appendRateLimit(data?.rate_limit, "通用");
    for (const window of data?.chatpass?.windows ?? []) {
      appendWindow(window, "ChatPass");
    }
    if (Array.isArray(data?.additional_rate_limits)) {
      for (const additionalRateLimit of data.additional_rate_limits) {
        const name =
          typeof additionalRateLimit?.limit_name === "string" &&
          additionalRateLimit.limit_name.trim()
            ? additionalRateLimit.limit_name.trim()
            : "附加用量";
        appendRateLimit(
          additionalRateLimit?.rate_limit,
          name === "GPT-5.3-Codex-Spark" ? "Spark" : name === "gpt-reserve" ? "Reserve Luna" : name,
        );
      }
    }
    appendWindow(data?.code_review_rate_limit?.primary_window, "代码审查");
    return windows;
  }

  function updateCodexDisplayState() {
    codexFetched =
      codexUsageWindows.length > 0 ||
      codexCreditsVisible ||
      codexResetAvailableCount != null ||
      (codexResetCredits?.length ?? 0) > 0;

    const section = document.getElementById("codex-section");
    if (section) {
      section.style.display = codexFetched ? "block" : "none";
    }
    if (!codexFetched || !isCodexMode || powFetched) return;

    setIconColors("#C26FFD", "#A855F7");
    const powSection = document.getElementById("pow-section");
    if (powSection) powSection.style.display = "none";
  }

  function updateCodexInfo(windows) {
    const container = document.getElementById("codex-windows-container");
    if (!container || windows.length === 0) return;

    const now = Date.now();
    codexUsageWindows = windows.map((window) => ({
      ...window,
      resetTime:
        window.resetAfterSeconds != null ? now + window.resetAfterSeconds * 1000 : window.resetAt,
      resetElement: null,
    }));
    container.replaceChildren();

    for (const [index, window] of codexUsageWindows.entries()) {
      const row = document.createElement("div");
      if (index > 0) row.style.marginTop = "8px";
      row.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-right:4px;">
          <span>已用：<span class="codex-window-usage">...</span></span>
          <span><i class="codex-window-label"></i></span>
        </div>
        <div style="margin-top: 4px; margin-bottom: 4px; width: 100%; height: 8px; background: #555; border-radius: 4px;">
          <div class="codex-window-progress-bar" style="height: 100%; width: 0%; background: #C26FFD; border-radius: 4px;"></div>
        </div>
        重置时间：<span class="codex-window-reset-time">...</span>
      `;
      const usage = row.querySelector(".codex-window-usage");
      const label = row.querySelector(".codex-window-label");
      const bar = row.querySelector(".codex-window-progress-bar");
      const reset = row.querySelector(".codex-window-reset-time");
      if (!usage || !label || !bar || !reset) continue;

      usage.innerText = window.usedPercent == null ? "..." : `${window.usedPercent}%`;
      label.innerText = window.label;
      bar.style.width = `${window.usedPercent ?? 0}%`;
      window.resetElement = reset;
      container.appendChild(row);
    }

    updateCodexDisplayState();
    updateCodexCountdown();
  }

  function updateCodexCredits(credits) {
    const container = document.getElementById("codex-credits-container");
    const valueEl = document.getElementById("codex-credits-value");
    if (!container || !valueEl) return;
    const balanceRaw =
      credits &&
      (typeof credits.balance === "string"
        ? credits.balance.trim()
        : typeof credits.balance === "number"
          ? String(credits.balance)
          : "");
    const balance = Number(balanceRaw);
    if (Number.isFinite(balance) && balance > 0) {
      valueEl.innerText = Math.ceil(balance).toLocaleString(
        chatgptRuntimeEnvironmentState?.locale || document.documentElement.lang || undefined,
      );
      container.style.display = "block";
      codexCreditsVisible = true;
    } else {
      valueEl.innerText = "...";
      container.style.display = "none";
      codexCreditsVisible = false;
    }
    updateCodexDisplayState();
  }

  function updateCodexResetCredits(resetCredits) {
    if (!resetCredits || typeof resetCredits !== "object") return;

    if (Number.isFinite(resetCredits.available_count)) {
      codexResetAvailableCount = Math.max(0, Math.floor(resetCredits.available_count));
    }
    if (Array.isArray(resetCredits.credits)) {
      codexResetCredits = resetCredits.credits.filter((credit) => credit?.status === "available");
    }

    const container = document.getElementById("codex-reset-credits-container");
    const count = document.getElementById("codex-reset-credits-count");
    const expirations = document.getElementById("codex-reset-credits-expirations");
    const detailsLink = document.getElementById("codex-reset-credits-link");
    if (!container || !count || !expirations || !detailsLink) return;

    const availableCredits = codexResetCredits ?? [];
    count.innerText = `${codexResetAvailableCount ?? availableCredits.length}次`;
    expirations.innerText = availableCredits
      .map(
        (credit, index) =>
          `第${index + 1}次到期：${formatAbsoluteTime(credit.expires_at) || "..."}`,
      )
      .join("\n");
    detailsLink.style.display =
      availableCredits.length === 0 && codexResetAvailableCount > 0 ? "block" : "none";
    container.style.display = "block";
    updateCodexDisplayState();
  }

  function isCodexTimerNotStarted(limitSecs, resetAfterSecs) {
    return limitSecs != null && resetAfterSecs != null && limitSecs === resetAfterSecs;
  }

  function formatCodexDuration(totalSecs, omitZeroUnits) {
    if (totalSecs == null) return "...";
    const t = Math.max(0, Math.floor(totalSecs));
    const d = Math.floor(t / 86400);
    const h = Math.floor((t % 86400) / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = t % 60;

    if (d >= 1) {
      const parts = [`${d}天`];
      if (!omitZeroUnits || h > 0) parts.push(`${h}小时`);
      if (!omitZeroUnits || m > 0) parts.push(`${m}分钟`);
      if (!omitZeroUnits || s > 0) parts.push(`${s}秒`);
      return parts.join("");
    } else {
      const parts = [];
      if (!omitZeroUnits || h > 0) parts.push(`${h}小时`);
      if (!omitZeroUnits || m > 0) parts.push(`${m}分钟`);
      if (!omitZeroUnits || s > 0) parts.push(`${s}秒`);
      return parts.length ? parts.join("") : "0秒";
    }
  }

  function formatAbsoluteTime(timestamp) {
    if (timestamp == null) return "";
    const parts = pageWindow.__checkerNextRuntimeModelBridge?.formatDateToParts(timestamp, {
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
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `${values.year}-${Number(values.month)}-${Number(values.day)} ${values.hour}:${values.minute}:${values.second}`;
  }

  function updateCodexCountdown() {
    for (const window of codexUsageWindows) {
      const reset = window.resetElement;
      if (!reset) continue;

      const notStarted = isCodexTimerNotStarted(
        window.limitWindowSeconds,
        window.resetAfterSeconds,
      );
      if (window.usedPercent == null) {
        reset.innerText = "...";
      } else if (notStarted) {
        reset.innerHTML = `${formatCodexDuration(
          window.limitWindowSeconds,
          true,
        )}${NOT_STARTED_BADGE}`;
      } else if (window.resetTime != null) {
        const secs = Math.max(0, Math.floor((window.resetTime - Date.now()) / 1000));
        reset.innerText = formatCodexDuration(secs, false);
      } else {
        reset.innerText = "...";
      }

      const tooltipText = formatAbsoluteTime(window.resetAt);
      if (tooltipText) {
        reset.title = tooltipText;
      } else {
        reset.removeAttribute("title");
      }
    }
  }
  setInterval(updateCodexCountdown, 1000);

  function isResetTimestampNear(resetAfter, expectedTimestamp) {
    if (!resetAfter || typeof expectedTimestamp !== "number") return false;
    const timestamp = new Date(resetAfter).getTime();
    if (Number.isNaN(timestamp)) return false;
    return Math.abs(timestamp - expectedTimestamp) <= 5000;
  }

  const CHATGPT_FEATURE_LIMITS = {
    deep_research: ["deep-research", 30 * 24 * 60 * 60 * 1000],
    file_upload: ["file-upload", 3 * 60 * 60 * 1000],
    paste_text_to_file: ["paste-text-to-file", 3 * 60 * 60 * 1000],
    image_gen: ["image-gen", 24 * 60 * 60 * 1000],
  };

  function updateChatgptFeatureLimit(config, remaining, resetAfter) {
    if (!isChatgptMode) return;
    const [id, resetPeriod] = config;
    const section = document.getElementById(`${id}-section`);
    const usageEl = document.getElementById(`${id}-usage`);
    const resetEl = document.getElementById(`${id}-reset-time`);
    if (!section || !usageEl || !resetEl) return;

    if (typeof remaining !== "number") {
      section.style.display = "none";
      return;
    }

    section.style.display = "block";
    if (isResetTimestampNear(resetAfter, Date.now() + resetPeriod)) {
      usageEl.innerHTML = `${remaining}次${NOT_STARTED_BADGE}`;
    } else {
      usageEl.innerText = `${remaining}次`;
    }

    resetEl.innerText = formatAbsoluteTime(resetAfter) || "...";
  }

  function updateUserRegionDisplay() {
    const container = document.getElementById("user-region-container");
    const valueEl = document.getElementById("user-region");
    if (!container || !valueEl) return;
    valueEl.innerText = [userRegionValue, billingCurrency].filter(Boolean).join(" / ") || "...";
    container.style.display = "block";
  }

  function updateUserRegion(country, region) {
    if (!isChatgptMode || typeof country !== "string" || !country.trim()) return;

    const parts = [country.trim()];
    if (typeof region === "string" && region.trim()) {
      parts.push(region.trim());
    }
    userRegionValue = parts.join(" / ");
    updateUserRegionDisplay();
  }

  function updateBillingCurrency(currency) {
    if (!isChatgptMode || typeof currency !== "string" || !currency.trim()) return;
    billingCurrency = currency.trim().toUpperCase();
    updateUserRegionDisplay();
  }

  function updateChatgptLocaleInfo() {
    const container = document.getElementById("locale-info-container");
    const valueEl = document.getElementById("locale-info");
    if (!container || !valueEl) return;
    valueEl.innerText =
      [chatgptRuntimeEnvironmentState?.timeZone, chatgptRuntimeEnvironmentState?.locale]
        .filter(Boolean)
        .join(" / ") || "...";
    container.style.display = "block";
  }

  let memoryUsageTokens = null;
  let memoryMaxTokensValue = null;
  function updateMemoryUsage(memoryNumTokens, memoryMaxTokens) {
    if (!isChatgptMode) return;
    const section = document.getElementById("memory-section");
    const valueEl = document.getElementById("memory-usage");
    if (!section || !valueEl) return;

    const valid =
      typeof memoryNumTokens === "number" &&
      typeof memoryMaxTokens === "number" &&
      memoryMaxTokens > 0;

    if (valid) {
      memoryUsageTokens = memoryNumTokens;
      memoryMaxTokensValue = memoryMaxTokens;
    }

    if (typeof memoryUsageTokens === "number" && typeof memoryMaxTokensValue === "number") {
      valueEl.innerText = `${memoryUsageTokens}/${memoryMaxTokensValue}`;
      section.style.display = "block";
    } else {
      valueEl.innerText = "...";
      section.style.display = "none";
    }
  }

  function updatePersona(persona) {
    if (!isChatgptMode || typeof persona !== "string" || !persona) return;
    const container = document.getElementById("persona-container");
    const valueEl = document.getElementById("persona");
    if (!container || !valueEl) return;
    valueEl.innerText = persona;
    container.style.display = "block";
  }

  if (isChatgptMode) {
    pageWindow.addEventListener("message", (event) => {
      if (event.origin !== pageWindow.location.origin) return;
      updatePersona(event.data?.result?.cachedChatReq?.persona);
    });
  }

  // 拦截 fetch 请求
  const originalFetch = pageWindow.fetch.bind(pageWindow);
  pageWindow.fetch = async function (resource, options) {
    const response = await originalFetch(resource, options);
    observeResponse(resource, options, response).catch((error) => {
      console.error("[CheckerNext] 读取响应信息出错:", error);
    });
    return response;
  };

  async function observeResponse(resource, options, response) {
    if (!response.ok) return;
    const requestUrl = new URL(resource?.url ?? resource, pageWindow.location.href).pathname;
    const finalMethod = (options?.method ?? resource?.method ?? "GET").toUpperCase();

    if (
      (requestUrl.includes("/backend-api/sentinel/chat-requirements/prepare") ||
        requestUrl.includes("/backend-anon/sentinel/chat-requirements/prepare")) &&
      finalMethod === "POST"
    ) {
      if (!isChatgptMode) {
        return;
      }
      try {
        const data = await response.clone().json();
        const difficulty = data.proofofwork ? data.proofofwork.difficulty : "...";
        updatePersona(data.persona);
        updateDifficultyIndicator(difficulty);

        return;
      } catch (e) {
        console.error("[CheckerNext] 处理挑战响应出错:", e);
        updateDifficultyIndicator("...");
        return;
      }
    }

    if (requestUrl.endsWith("/backend-api/me") && finalMethod === "GET") {
      if (!isChatgptMode) {
        return;
      }
      try {
        const data = await response.clone().json();
        updateUserRegion(
          typeof data?.country === "string" ? data.country : null,
          typeof data?.region === "string" ? data.region : null,
        );
        return;
      } catch (e) {
        console.error("[CheckerNext] 处理用户地区响应出错:", e);
        return;
      }
    }

    if (/\/backend-api\/accounts\/check\/[^/?#]+/.test(requestUrl) && finalMethod === "GET") {
      if (!isChatgptMode) {
        return;
      }
      try {
        const data = await response.clone().json();
        const accountId = data?.account_ordering?.[0];
        const account = (accountId && data?.accounts?.[accountId]) || data?.accounts?.default;
        updateBillingCurrency(account?.entitlement?.billing_currency);
        return;
      } catch (e) {
        console.error("[CheckerNext] 处理计费币种响应出错:", e);
        return;
      }
    }

    if (requestUrl.includes("/backend-api/memories") && finalMethod === "GET") {
      if (!isChatgptMode) {
        return;
      }
      try {
        const data = await response.clone().json();
        updateMemoryUsage(
          typeof data?.memory_num_tokens === "number" ? data.memory_num_tokens : null,
          typeof data?.memory_max_tokens === "number" ? data.memory_max_tokens : null,
        );
        return;
      } catch (e) {
        console.error("[CheckerNext] 处理记忆用量响应出错:", e);
        return;
      }
    }

    if (requestUrl.includes("/backend-api/conversation/init") && finalMethod === "POST") {
      const { signal = resource?.signal } = options ?? {};
      let data;
      try {
        data = await response.clone().json();
      } catch (e) {
        if (signal?.aborted && (e === signal.reason || e?.name === "AbortError")) return;
        console.error("[CheckerNext] 读取功能用量响应出错:", e);
        return;
      }
      if (Array.isArray(data.limits_progress)) {
        for (const limit of data.limits_progress) {
          const config = CHATGPT_FEATURE_LIMITS[limit.feature_name];
          if (Array.isArray(config)) {
            updateChatgptFeatureLimit(config, limit.remaining, limit.reset_after);
          }
        }
      }
      return;
    }

    if (/\/backend-api\/wham\/usage\/?$/.test(requestUrl) && finalMethod === "GET") {
      try {
        const data = await response.clone().json();
        updateCodexInfo(getCodexUsageWindows(data));
        updateCodexCredits(data?.credits);
        updateCodexResetCredits(data?.rate_limit_reset_credits);
        return;
      } catch (e) {
        console.error("[CheckerNext] 处理 Codex 响应出错:", e);
        return;
      }
    }

    if (
      /\/backend-api\/wham\/rate-limit-reset-credits\/?$/.test(requestUrl) &&
      finalMethod === "GET"
    ) {
      try {
        updateCodexResetCredits(await response.clone().json());
        return;
      } catch (e) {
        console.error("[CheckerNext] 处理 Codex 重置机会响应出错:", e);
        return;
      }
    }
  }
})();
