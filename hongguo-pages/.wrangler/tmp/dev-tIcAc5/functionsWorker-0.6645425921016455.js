var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/_internal/utils.mjs
// @__NO_SIDE_EFFECTS__
function createNotImplementedError(name) {
  return new Error(`[unenv] ${name} is not implemented yet!`);
}
__name(createNotImplementedError, "createNotImplementedError");
// @__NO_SIDE_EFFECTS__
function notImplemented(name) {
  const fn = /* @__PURE__ */ __name(() => {
    throw /* @__PURE__ */ createNotImplementedError(name);
  }, "fn");
  return Object.assign(fn, { __unenv__: true });
}
__name(notImplemented, "notImplemented");

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/perf_hooks/performance.mjs
var _timeOrigin = globalThis.performance?.timeOrigin ?? Date.now();
var _performanceNow = globalThis.performance?.now ? globalThis.performance.now.bind(globalThis.performance) : () => Date.now() - _timeOrigin;
var nodeTiming = {
  name: "node",
  entryType: "node",
  startTime: 0,
  duration: 0,
  nodeStart: 0,
  v8Start: 0,
  bootstrapComplete: 0,
  environment: 0,
  loopStart: 0,
  loopExit: 0,
  idleTime: 0,
  uvMetricsInfo: {
    loopCount: 0,
    events: 0,
    eventsWaiting: 0
  },
  detail: void 0,
  toJSON() {
    return this;
  }
};
var PerformanceEntry = class {
  static {
    __name(this, "PerformanceEntry");
  }
  __unenv__ = true;
  detail;
  entryType = "event";
  name;
  startTime;
  constructor(name, options) {
    this.name = name;
    this.startTime = options?.startTime || _performanceNow();
    this.detail = options?.detail;
  }
  get duration() {
    return _performanceNow() - this.startTime;
  }
  toJSON() {
    return {
      name: this.name,
      entryType: this.entryType,
      startTime: this.startTime,
      duration: this.duration,
      detail: this.detail
    };
  }
};
var PerformanceMark = class PerformanceMark2 extends PerformanceEntry {
  static {
    __name(this, "PerformanceMark");
  }
  entryType = "mark";
  constructor() {
    super(...arguments);
  }
  get duration() {
    return 0;
  }
};
var PerformanceMeasure = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceMeasure");
  }
  entryType = "measure";
};
var PerformanceResourceTiming = class extends PerformanceEntry {
  static {
    __name(this, "PerformanceResourceTiming");
  }
  entryType = "resource";
  serverTiming = [];
  connectEnd = 0;
  connectStart = 0;
  decodedBodySize = 0;
  domainLookupEnd = 0;
  domainLookupStart = 0;
  encodedBodySize = 0;
  fetchStart = 0;
  initiatorType = "";
  name = "";
  nextHopProtocol = "";
  redirectEnd = 0;
  redirectStart = 0;
  requestStart = 0;
  responseEnd = 0;
  responseStart = 0;
  secureConnectionStart = 0;
  startTime = 0;
  transferSize = 0;
  workerStart = 0;
  responseStatus = 0;
};
var PerformanceObserverEntryList = class {
  static {
    __name(this, "PerformanceObserverEntryList");
  }
  __unenv__ = true;
  getEntries() {
    return [];
  }
  getEntriesByName(_name, _type) {
    return [];
  }
  getEntriesByType(type) {
    return [];
  }
};
var Performance = class {
  static {
    __name(this, "Performance");
  }
  __unenv__ = true;
  timeOrigin = _timeOrigin;
  eventCounts = /* @__PURE__ */ new Map();
  _entries = [];
  _resourceTimingBufferSize = 0;
  navigation = void 0;
  timing = void 0;
  timerify(_fn, _options) {
    throw createNotImplementedError("Performance.timerify");
  }
  get nodeTiming() {
    return nodeTiming;
  }
  eventLoopUtilization() {
    return {};
  }
  markResourceTiming() {
    return new PerformanceResourceTiming("");
  }
  onresourcetimingbufferfull = null;
  now() {
    if (this.timeOrigin === _timeOrigin) {
      return _performanceNow();
    }
    return Date.now() - this.timeOrigin;
  }
  clearMarks(markName) {
    this._entries = markName ? this._entries.filter((e) => e.name !== markName) : this._entries.filter((e) => e.entryType !== "mark");
  }
  clearMeasures(measureName) {
    this._entries = measureName ? this._entries.filter((e) => e.name !== measureName) : this._entries.filter((e) => e.entryType !== "measure");
  }
  clearResourceTimings() {
    this._entries = this._entries.filter((e) => e.entryType !== "resource" || e.entryType !== "navigation");
  }
  getEntries() {
    return this._entries;
  }
  getEntriesByName(name, type) {
    return this._entries.filter((e) => e.name === name && (!type || e.entryType === type));
  }
  getEntriesByType(type) {
    return this._entries.filter((e) => e.entryType === type);
  }
  mark(name, options) {
    const entry = new PerformanceMark(name, options);
    this._entries.push(entry);
    return entry;
  }
  measure(measureName, startOrMeasureOptions, endMark) {
    let start;
    let end;
    if (typeof startOrMeasureOptions === "string") {
      start = this.getEntriesByName(startOrMeasureOptions, "mark")[0]?.startTime;
      end = this.getEntriesByName(endMark, "mark")[0]?.startTime;
    } else {
      start = Number.parseFloat(startOrMeasureOptions?.start) || this.now();
      end = Number.parseFloat(startOrMeasureOptions?.end) || this.now();
    }
    const entry = new PerformanceMeasure(measureName, {
      startTime: start,
      detail: {
        start,
        end
      }
    });
    this._entries.push(entry);
    return entry;
  }
  setResourceTimingBufferSize(maxSize) {
    this._resourceTimingBufferSize = maxSize;
  }
  addEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.addEventListener");
  }
  removeEventListener(type, listener, options) {
    throw createNotImplementedError("Performance.removeEventListener");
  }
  dispatchEvent(event) {
    throw createNotImplementedError("Performance.dispatchEvent");
  }
  toJSON() {
    return this;
  }
};
var PerformanceObserver = class {
  static {
    __name(this, "PerformanceObserver");
  }
  __unenv__ = true;
  static supportedEntryTypes = [];
  _callback = null;
  constructor(callback) {
    this._callback = callback;
  }
  takeRecords() {
    return [];
  }
  disconnect() {
    throw createNotImplementedError("PerformanceObserver.disconnect");
  }
  observe(options) {
    throw createNotImplementedError("PerformanceObserver.observe");
  }
  bind(fn) {
    return fn;
  }
  runInAsyncScope(fn, thisArg, ...args) {
    return fn.call(thisArg, ...args);
  }
  asyncId() {
    return 0;
  }
  triggerAsyncId() {
    return 0;
  }
  emitDestroy() {
    return this;
  }
};
var performance = globalThis.performance && "addEventListener" in globalThis.performance ? globalThis.performance : new Performance();

// ../../.npm/_npx/32026684e21afda6/node_modules/@cloudflare/unenv-preset/dist/runtime/polyfill/performance.mjs
if (!("__unenv__" in performance)) {
  const proto = Performance.prototype;
  for (const key of Object.getOwnPropertyNames(proto)) {
    if (key !== "constructor" && !(key in performance)) {
      const desc = Object.getOwnPropertyDescriptor(proto, key);
      if (desc) {
        Object.defineProperty(performance, key, desc);
      }
    }
  }
}
globalThis.performance = performance;
globalThis.Performance = Performance;
globalThis.PerformanceEntry = PerformanceEntry;
globalThis.PerformanceMark = PerformanceMark;
globalThis.PerformanceMeasure = PerformanceMeasure;
globalThis.PerformanceObserver = PerformanceObserver;
globalThis.PerformanceObserverEntryList = PerformanceObserverEntryList;
globalThis.PerformanceResourceTiming = PerformanceResourceTiming;

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/process/hrtime.mjs
var hrtime = /* @__PURE__ */ Object.assign(/* @__PURE__ */ __name(function hrtime2(startTime) {
  const now = Date.now();
  const seconds = Math.trunc(now / 1e3);
  const nanos = now % 1e3 * 1e6;
  if (startTime) {
    let diffSeconds = seconds - startTime[0];
    let diffNanos = nanos - startTime[0];
    if (diffNanos < 0) {
      diffSeconds = diffSeconds - 1;
      diffNanos = 1e9 + diffNanos;
    }
    return [diffSeconds, diffNanos];
  }
  return [seconds, nanos];
}, "hrtime"), { bigint: /* @__PURE__ */ __name(function bigint() {
  return BigInt(Date.now() * 1e6);
}, "bigint") });

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/process/process.mjs
import { EventEmitter } from "node:events";

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/tty/read-stream.mjs
var ReadStream = class {
  static {
    __name(this, "ReadStream");
  }
  fd;
  isRaw = false;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  setRawMode(mode) {
    this.isRaw = mode;
    return this;
  }
};

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/tty/write-stream.mjs
var WriteStream = class {
  static {
    __name(this, "WriteStream");
  }
  fd;
  columns = 80;
  rows = 24;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  clearLine(dir3, callback) {
    callback && callback();
    return false;
  }
  clearScreenDown(callback) {
    callback && callback();
    return false;
  }
  cursorTo(x, y, callback) {
    callback && typeof callback === "function" && callback();
    return false;
  }
  moveCursor(dx, dy, callback) {
    callback && callback();
    return false;
  }
  getColorDepth(env3) {
    return 1;
  }
  hasColors(count3, env3) {
    return false;
  }
  getWindowSize() {
    return [this.columns, this.rows];
  }
  write(str, encoding, cb) {
    if (str instanceof Uint8Array) {
      str = new TextDecoder().decode(str);
    }
    try {
      console.log(str);
    } catch {
    }
    cb && typeof cb === "function" && cb();
    return false;
  }
};

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/process/node-version.mjs
var NODE_VERSION = "22.14.0";

// ../../.npm/_npx/32026684e21afda6/node_modules/unenv/dist/runtime/node/internal/process/process.mjs
var Process = class _Process2 extends EventEmitter {
  static {
    __name(this, "Process");
  }
  env;
  hrtime;
  nextTick;
  constructor(impl) {
    super();
    this.env = impl.env;
    this.hrtime = impl.hrtime;
    this.nextTick = impl.nextTick;
    for (const prop of [...Object.getOwnPropertyNames(_Process2.prototype), ...Object.getOwnPropertyNames(EventEmitter.prototype)]) {
      const value = this[prop];
      if (typeof value === "function") {
        this[prop] = value.bind(this);
      }
    }
  }
  // --- event emitter ---
  emitWarning(warning, type, code) {
    console.warn(`${code ? `[${code}] ` : ""}${type ? `${type}: ` : ""}${warning}`);
  }
  emit(...args) {
    return super.emit(...args);
  }
  listeners(eventName) {
    return super.listeners(eventName);
  }
  // --- stdio (lazy initializers) ---
  #stdin;
  #stdout;
  #stderr;
  get stdin() {
    return this.#stdin ??= new ReadStream(0);
  }
  get stdout() {
    return this.#stdout ??= new WriteStream(1);
  }
  get stderr() {
    return this.#stderr ??= new WriteStream(2);
  }
  // --- cwd ---
  #cwd = "/";
  chdir(cwd3) {
    this.#cwd = cwd3;
  }
  cwd() {
    return this.#cwd;
  }
  // --- dummy props and getters ---
  arch = "";
  platform = "";
  argv = [];
  argv0 = "";
  execArgv = [];
  execPath = "";
  title = "";
  pid = 200;
  ppid = 100;
  get version() {
    return `v${NODE_VERSION}`;
  }
  get versions() {
    return { node: NODE_VERSION };
  }
  get allowedNodeEnvironmentFlags() {
    return /* @__PURE__ */ new Set();
  }
  get sourceMapsEnabled() {
    return false;
  }
  get debugPort() {
    return 0;
  }
  get throwDeprecation() {
    return false;
  }
  get traceDeprecation() {
    return false;
  }
  get features() {
    return {};
  }
  get release() {
    return {};
  }
  get connected() {
    return false;
  }
  get config() {
    return {};
  }
  get moduleLoadList() {
    return [];
  }
  constrainedMemory() {
    return 0;
  }
  availableMemory() {
    return 0;
  }
  uptime() {
    return 0;
  }
  resourceUsage() {
    return {};
  }
  // --- noop methods ---
  ref() {
  }
  unref() {
  }
  // --- unimplemented methods ---
  umask() {
    throw createNotImplementedError("process.umask");
  }
  getBuiltinModule() {
    return void 0;
  }
  getActiveResourcesInfo() {
    throw createNotImplementedError("process.getActiveResourcesInfo");
  }
  exit() {
    throw createNotImplementedError("process.exit");
  }
  reallyExit() {
    throw createNotImplementedError("process.reallyExit");
  }
  kill() {
    throw createNotImplementedError("process.kill");
  }
  abort() {
    throw createNotImplementedError("process.abort");
  }
  dlopen() {
    throw createNotImplementedError("process.dlopen");
  }
  setSourceMapsEnabled() {
    throw createNotImplementedError("process.setSourceMapsEnabled");
  }
  loadEnvFile() {
    throw createNotImplementedError("process.loadEnvFile");
  }
  disconnect() {
    throw createNotImplementedError("process.disconnect");
  }
  cpuUsage() {
    throw createNotImplementedError("process.cpuUsage");
  }
  setUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.setUncaughtExceptionCaptureCallback");
  }
  hasUncaughtExceptionCaptureCallback() {
    throw createNotImplementedError("process.hasUncaughtExceptionCaptureCallback");
  }
  initgroups() {
    throw createNotImplementedError("process.initgroups");
  }
  openStdin() {
    throw createNotImplementedError("process.openStdin");
  }
  assert() {
    throw createNotImplementedError("process.assert");
  }
  binding() {
    throw createNotImplementedError("process.binding");
  }
  // --- attached interfaces ---
  permission = { has: /* @__PURE__ */ notImplemented("process.permission.has") };
  report = {
    directory: "",
    filename: "",
    signal: "SIGUSR2",
    compact: false,
    reportOnFatalError: false,
    reportOnSignal: false,
    reportOnUncaughtException: false,
    getReport: /* @__PURE__ */ notImplemented("process.report.getReport"),
    writeReport: /* @__PURE__ */ notImplemented("process.report.writeReport")
  };
  finalization = {
    register: /* @__PURE__ */ notImplemented("process.finalization.register"),
    unregister: /* @__PURE__ */ notImplemented("process.finalization.unregister"),
    registerBeforeExit: /* @__PURE__ */ notImplemented("process.finalization.registerBeforeExit")
  };
  memoryUsage = Object.assign(() => ({
    arrayBuffers: 0,
    rss: 0,
    external: 0,
    heapTotal: 0,
    heapUsed: 0
  }), { rss: /* @__PURE__ */ __name(() => 0, "rss") });
  // --- undefined props ---
  mainModule = void 0;
  domain = void 0;
  // optional
  send = void 0;
  exitCode = void 0;
  channel = void 0;
  getegid = void 0;
  geteuid = void 0;
  getgid = void 0;
  getgroups = void 0;
  getuid = void 0;
  setegid = void 0;
  seteuid = void 0;
  setgid = void 0;
  setgroups = void 0;
  setuid = void 0;
  // internals
  _events = void 0;
  _eventsCount = void 0;
  _exiting = void 0;
  _maxListeners = void 0;
  _debugEnd = void 0;
  _debugProcess = void 0;
  _fatalException = void 0;
  _getActiveHandles = void 0;
  _getActiveRequests = void 0;
  _kill = void 0;
  _preload_modules = void 0;
  _rawDebug = void 0;
  _startProfilerIdleNotifier = void 0;
  _stopProfilerIdleNotifier = void 0;
  _tickCallback = void 0;
  _disconnect = void 0;
  _handleQueue = void 0;
  _pendingMessage = void 0;
  _channel = void 0;
  _send = void 0;
  _linkedBinding = void 0;
};

// ../../.npm/_npx/32026684e21afda6/node_modules/@cloudflare/unenv-preset/dist/runtime/node/process.mjs
var globalProcess = globalThis["process"];
var getBuiltinModule = globalProcess.getBuiltinModule;
var workerdProcess = getBuiltinModule("node:process");
var unenvProcess = new Process({
  env: globalProcess.env,
  hrtime,
  // `nextTick` is available from workerd process v1
  nextTick: workerdProcess.nextTick
});
var { exit, features, platform } = workerdProcess;
var {
  _channel,
  _debugEnd,
  _debugProcess,
  _disconnect,
  _events,
  _eventsCount,
  _exiting,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _handleQueue,
  _kill,
  _linkedBinding,
  _maxListeners,
  _pendingMessage,
  _preload_modules,
  _rawDebug,
  _send,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  arch,
  argv,
  argv0,
  assert,
  availableMemory,
  binding,
  channel,
  chdir,
  config,
  connected,
  constrainedMemory,
  cpuUsage,
  cwd,
  debugPort,
  disconnect,
  dlopen,
  domain,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exitCode,
  finalization,
  getActiveResourcesInfo,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getMaxListeners,
  getuid,
  hasUncaughtExceptionCaptureCallback,
  hrtime: hrtime3,
  initgroups,
  kill,
  listenerCount,
  listeners,
  loadEnvFile,
  mainModule,
  memoryUsage,
  moduleLoadList,
  nextTick,
  off,
  on,
  once,
  openStdin,
  permission,
  pid,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  reallyExit,
  ref,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  send,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setMaxListeners,
  setSourceMapsEnabled,
  setuid,
  setUncaughtExceptionCaptureCallback,
  sourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  throwDeprecation,
  title,
  traceDeprecation,
  umask,
  unref,
  uptime,
  version,
  versions
} = unenvProcess;
var _process = {
  abort,
  addListener,
  allowedNodeEnvironmentFlags,
  hasUncaughtExceptionCaptureCallback,
  setUncaughtExceptionCaptureCallback,
  loadEnvFile,
  sourceMapsEnabled,
  arch,
  argv,
  argv0,
  chdir,
  config,
  connected,
  constrainedMemory,
  availableMemory,
  cpuUsage,
  cwd,
  debugPort,
  dlopen,
  disconnect,
  emit,
  emitWarning,
  env,
  eventNames,
  execArgv,
  execPath,
  exit,
  finalization,
  features,
  getBuiltinModule,
  getActiveResourcesInfo,
  getMaxListeners,
  hrtime: hrtime3,
  kill,
  listeners,
  listenerCount,
  memoryUsage,
  nextTick,
  on,
  off,
  once,
  pid,
  platform,
  ppid,
  prependListener,
  prependOnceListener,
  rawListeners,
  release,
  removeAllListeners,
  removeListener,
  report,
  resourceUsage,
  setMaxListeners,
  setSourceMapsEnabled,
  stderr,
  stdin,
  stdout,
  title,
  throwDeprecation,
  traceDeprecation,
  umask,
  uptime,
  version,
  versions,
  // @ts-expect-error old API
  domain,
  initgroups,
  moduleLoadList,
  reallyExit,
  openStdin,
  assert,
  binding,
  send,
  exitCode,
  channel,
  getegid,
  geteuid,
  getgid,
  getgroups,
  getuid,
  setegid,
  seteuid,
  setgid,
  setgroups,
  setuid,
  permission,
  mainModule,
  _events,
  _eventsCount,
  _exiting,
  _maxListeners,
  _debugEnd,
  _debugProcess,
  _fatalException,
  _getActiveHandles,
  _getActiveRequests,
  _kill,
  _preload_modules,
  _rawDebug,
  _startProfilerIdleNotifier,
  _stopProfilerIdleNotifier,
  _tickCallback,
  _disconnect,
  _handleQueue,
  _pendingMessage,
  _channel,
  _send,
  _linkedBinding
};
var process_default = _process;

// ../../.npm/_npx/32026684e21afda6/node_modules/wrangler/_virtual_unenv_global_polyfill-@cloudflare-unenv-preset-node-process
globalThis.process = process_default;

// .wrangler/tmp/pages-VyYt5n/functionsWorker-0.6645425921016455.mjs
import { Writable } from "node:stream";
import { EventEmitter as EventEmitter2 } from "node:events";
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
// @__NO_SIDE_EFFECTS__
function createNotImplementedError2(name) {
  return new Error(`[unenv] ${name} is not implemented yet!`);
}
__name(createNotImplementedError2, "createNotImplementedError");
__name2(createNotImplementedError2, "createNotImplementedError");
// @__NO_SIDE_EFFECTS__
function notImplemented2(name) {
  const fn = /* @__PURE__ */ __name2(() => {
    throw /* @__PURE__ */ createNotImplementedError2(name);
  }, "fn");
  return Object.assign(fn, { __unenv__: true });
}
__name(notImplemented2, "notImplemented");
__name2(notImplemented2, "notImplemented");
// @__NO_SIDE_EFFECTS__
function notImplementedClass(name) {
  return class {
    __unenv__ = true;
    constructor() {
      throw new Error(`[unenv] ${name} is not implemented yet!`);
    }
  };
}
__name(notImplementedClass, "notImplementedClass");
__name2(notImplementedClass, "notImplementedClass");
var _timeOrigin2 = globalThis.performance?.timeOrigin ?? Date.now();
var _performanceNow2 = globalThis.performance?.now ? globalThis.performance.now.bind(globalThis.performance) : () => Date.now() - _timeOrigin2;
var nodeTiming2 = {
  name: "node",
  entryType: "node",
  startTime: 0,
  duration: 0,
  nodeStart: 0,
  v8Start: 0,
  bootstrapComplete: 0,
  environment: 0,
  loopStart: 0,
  loopExit: 0,
  idleTime: 0,
  uvMetricsInfo: {
    loopCount: 0,
    events: 0,
    eventsWaiting: 0
  },
  detail: void 0,
  toJSON() {
    return this;
  }
};
var PerformanceEntry2 = class {
  static {
    __name(this, "PerformanceEntry");
  }
  static {
    __name2(this, "PerformanceEntry");
  }
  __unenv__ = true;
  detail;
  entryType = "event";
  name;
  startTime;
  constructor(name, options) {
    this.name = name;
    this.startTime = options?.startTime || _performanceNow2();
    this.detail = options?.detail;
  }
  get duration() {
    return _performanceNow2() - this.startTime;
  }
  toJSON() {
    return {
      name: this.name,
      entryType: this.entryType,
      startTime: this.startTime,
      duration: this.duration,
      detail: this.detail
    };
  }
};
var PerformanceMark3 = class PerformanceMark22 extends PerformanceEntry2 {
  static {
    __name(this, "PerformanceMark2");
  }
  static {
    __name2(this, "PerformanceMark");
  }
  entryType = "mark";
  constructor() {
    super(...arguments);
  }
  get duration() {
    return 0;
  }
};
var PerformanceMeasure2 = class extends PerformanceEntry2 {
  static {
    __name(this, "PerformanceMeasure");
  }
  static {
    __name2(this, "PerformanceMeasure");
  }
  entryType = "measure";
};
var PerformanceResourceTiming2 = class extends PerformanceEntry2 {
  static {
    __name(this, "PerformanceResourceTiming");
  }
  static {
    __name2(this, "PerformanceResourceTiming");
  }
  entryType = "resource";
  serverTiming = [];
  connectEnd = 0;
  connectStart = 0;
  decodedBodySize = 0;
  domainLookupEnd = 0;
  domainLookupStart = 0;
  encodedBodySize = 0;
  fetchStart = 0;
  initiatorType = "";
  name = "";
  nextHopProtocol = "";
  redirectEnd = 0;
  redirectStart = 0;
  requestStart = 0;
  responseEnd = 0;
  responseStart = 0;
  secureConnectionStart = 0;
  startTime = 0;
  transferSize = 0;
  workerStart = 0;
  responseStatus = 0;
};
var PerformanceObserverEntryList2 = class {
  static {
    __name(this, "PerformanceObserverEntryList");
  }
  static {
    __name2(this, "PerformanceObserverEntryList");
  }
  __unenv__ = true;
  getEntries() {
    return [];
  }
  getEntriesByName(_name, _type) {
    return [];
  }
  getEntriesByType(type) {
    return [];
  }
};
var Performance2 = class {
  static {
    __name(this, "Performance");
  }
  static {
    __name2(this, "Performance");
  }
  __unenv__ = true;
  timeOrigin = _timeOrigin2;
  eventCounts = /* @__PURE__ */ new Map();
  _entries = [];
  _resourceTimingBufferSize = 0;
  navigation = void 0;
  timing = void 0;
  timerify(_fn, _options) {
    throw /* @__PURE__ */ createNotImplementedError2("Performance.timerify");
  }
  get nodeTiming() {
    return nodeTiming2;
  }
  eventLoopUtilization() {
    return {};
  }
  markResourceTiming() {
    return new PerformanceResourceTiming2("");
  }
  onresourcetimingbufferfull = null;
  now() {
    if (this.timeOrigin === _timeOrigin2) {
      return _performanceNow2();
    }
    return Date.now() - this.timeOrigin;
  }
  clearMarks(markName) {
    this._entries = markName ? this._entries.filter((e) => e.name !== markName) : this._entries.filter((e) => e.entryType !== "mark");
  }
  clearMeasures(measureName) {
    this._entries = measureName ? this._entries.filter((e) => e.name !== measureName) : this._entries.filter((e) => e.entryType !== "measure");
  }
  clearResourceTimings() {
    this._entries = this._entries.filter((e) => e.entryType !== "resource" || e.entryType !== "navigation");
  }
  getEntries() {
    return this._entries;
  }
  getEntriesByName(name, type) {
    return this._entries.filter((e) => e.name === name && (!type || e.entryType === type));
  }
  getEntriesByType(type) {
    return this._entries.filter((e) => e.entryType === type);
  }
  mark(name, options) {
    const entry = new PerformanceMark3(name, options);
    this._entries.push(entry);
    return entry;
  }
  measure(measureName, startOrMeasureOptions, endMark) {
    let start;
    let end;
    if (typeof startOrMeasureOptions === "string") {
      start = this.getEntriesByName(startOrMeasureOptions, "mark")[0]?.startTime;
      end = this.getEntriesByName(endMark, "mark")[0]?.startTime;
    } else {
      start = Number.parseFloat(startOrMeasureOptions?.start) || this.now();
      end = Number.parseFloat(startOrMeasureOptions?.end) || this.now();
    }
    const entry = new PerformanceMeasure2(measureName, {
      startTime: start,
      detail: {
        start,
        end
      }
    });
    this._entries.push(entry);
    return entry;
  }
  setResourceTimingBufferSize(maxSize) {
    this._resourceTimingBufferSize = maxSize;
  }
  addEventListener(type, listener, options) {
    throw /* @__PURE__ */ createNotImplementedError2("Performance.addEventListener");
  }
  removeEventListener(type, listener, options) {
    throw /* @__PURE__ */ createNotImplementedError2("Performance.removeEventListener");
  }
  dispatchEvent(event) {
    throw /* @__PURE__ */ createNotImplementedError2("Performance.dispatchEvent");
  }
  toJSON() {
    return this;
  }
};
var PerformanceObserver2 = class {
  static {
    __name(this, "PerformanceObserver");
  }
  static {
    __name2(this, "PerformanceObserver");
  }
  __unenv__ = true;
  static supportedEntryTypes = [];
  _callback = null;
  constructor(callback) {
    this._callback = callback;
  }
  takeRecords() {
    return [];
  }
  disconnect() {
    throw /* @__PURE__ */ createNotImplementedError2("PerformanceObserver.disconnect");
  }
  observe(options) {
    throw /* @__PURE__ */ createNotImplementedError2("PerformanceObserver.observe");
  }
  bind(fn) {
    return fn;
  }
  runInAsyncScope(fn, thisArg, ...args) {
    return fn.call(thisArg, ...args);
  }
  asyncId() {
    return 0;
  }
  triggerAsyncId() {
    return 0;
  }
  emitDestroy() {
    return this;
  }
};
var performance2 = globalThis.performance && "addEventListener" in globalThis.performance ? globalThis.performance : new Performance2();
if (!("__unenv__" in performance2)) {
  const proto = Performance2.prototype;
  for (const key of Object.getOwnPropertyNames(proto)) {
    if (key !== "constructor" && !(key in performance2)) {
      const desc = Object.getOwnPropertyDescriptor(proto, key);
      if (desc) {
        Object.defineProperty(performance2, key, desc);
      }
    }
  }
}
globalThis.performance = performance2;
globalThis.Performance = Performance2;
globalThis.PerformanceEntry = PerformanceEntry2;
globalThis.PerformanceMark = PerformanceMark3;
globalThis.PerformanceMeasure = PerformanceMeasure2;
globalThis.PerformanceObserver = PerformanceObserver2;
globalThis.PerformanceObserverEntryList = PerformanceObserverEntryList2;
globalThis.PerformanceResourceTiming = PerformanceResourceTiming2;
var noop_default = Object.assign(() => {
}, { __unenv__: true });
var _console = globalThis.console;
var _ignoreErrors = true;
var _stderr = new Writable();
var _stdout = new Writable();
var log = _console?.log ?? noop_default;
var info = _console?.info ?? log;
var trace = _console?.trace ?? info;
var debug = _console?.debug ?? log;
var table = _console?.table ?? log;
var error = _console?.error ?? log;
var warn = _console?.warn ?? error;
var createTask = _console?.createTask ?? /* @__PURE__ */ notImplemented2("console.createTask");
var clear = _console?.clear ?? noop_default;
var count = _console?.count ?? noop_default;
var countReset = _console?.countReset ?? noop_default;
var dir = _console?.dir ?? noop_default;
var dirxml = _console?.dirxml ?? noop_default;
var group = _console?.group ?? noop_default;
var groupEnd = _console?.groupEnd ?? noop_default;
var groupCollapsed = _console?.groupCollapsed ?? noop_default;
var profile = _console?.profile ?? noop_default;
var profileEnd = _console?.profileEnd ?? noop_default;
var time = _console?.time ?? noop_default;
var timeEnd = _console?.timeEnd ?? noop_default;
var timeLog = _console?.timeLog ?? noop_default;
var timeStamp = _console?.timeStamp ?? noop_default;
var Console = _console?.Console ?? /* @__PURE__ */ notImplementedClass("console.Console");
var _times = /* @__PURE__ */ new Map();
var _stdoutErrorHandler = noop_default;
var _stderrErrorHandler = noop_default;
var workerdConsole = globalThis["console"];
var {
  assert: assert2,
  clear: clear2,
  // @ts-expect-error undocumented public API
  context,
  count: count2,
  countReset: countReset2,
  // @ts-expect-error undocumented public API
  createTask: createTask2,
  debug: debug2,
  dir: dir2,
  dirxml: dirxml2,
  error: error2,
  group: group2,
  groupCollapsed: groupCollapsed2,
  groupEnd: groupEnd2,
  info: info2,
  log: log2,
  profile: profile2,
  profileEnd: profileEnd2,
  table: table2,
  time: time2,
  timeEnd: timeEnd2,
  timeLog: timeLog2,
  timeStamp: timeStamp2,
  trace: trace2,
  warn: warn2
} = workerdConsole;
Object.assign(workerdConsole, {
  Console,
  _ignoreErrors,
  _stderr,
  _stderrErrorHandler,
  _stdout,
  _stdoutErrorHandler,
  _times
});
var console_default = workerdConsole;
globalThis.console = console_default;
var hrtime4 = /* @__PURE__ */ Object.assign(/* @__PURE__ */ __name2(/* @__PURE__ */ __name(function hrtime22(startTime) {
  const now = Date.now();
  const seconds = Math.trunc(now / 1e3);
  const nanos = now % 1e3 * 1e6;
  if (startTime) {
    let diffSeconds = seconds - startTime[0];
    let diffNanos = nanos - startTime[0];
    if (diffNanos < 0) {
      diffSeconds = diffSeconds - 1;
      diffNanos = 1e9 + diffNanos;
    }
    return [diffSeconds, diffNanos];
  }
  return [seconds, nanos];
}, "hrtime2"), "hrtime"), { bigint: /* @__PURE__ */ __name2(/* @__PURE__ */ __name(function bigint2() {
  return BigInt(Date.now() * 1e6);
}, "bigint"), "bigint") });
var ReadStream2 = class {
  static {
    __name(this, "ReadStream");
  }
  static {
    __name2(this, "ReadStream");
  }
  fd;
  isRaw = false;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  setRawMode(mode) {
    this.isRaw = mode;
    return this;
  }
};
var WriteStream2 = class {
  static {
    __name(this, "WriteStream");
  }
  static {
    __name2(this, "WriteStream");
  }
  fd;
  columns = 80;
  rows = 24;
  isTTY = false;
  constructor(fd) {
    this.fd = fd;
  }
  clearLine(dir3, callback) {
    callback && callback();
    return false;
  }
  clearScreenDown(callback) {
    callback && callback();
    return false;
  }
  cursorTo(x, y, callback) {
    callback && typeof callback === "function" && callback();
    return false;
  }
  moveCursor(dx, dy, callback) {
    callback && callback();
    return false;
  }
  getColorDepth(env22) {
    return 1;
  }
  hasColors(count3, env22) {
    return false;
  }
  getWindowSize() {
    return [this.columns, this.rows];
  }
  write(str, encoding, cb) {
    if (str instanceof Uint8Array) {
      str = new TextDecoder().decode(str);
    }
    try {
      console.log(str);
    } catch {
    }
    cb && typeof cb === "function" && cb();
    return false;
  }
};
var NODE_VERSION2 = "22.14.0";
var Process2 = class _Process extends EventEmitter2 {
  static {
    __name(this, "_Process");
  }
  static {
    __name2(this, "Process");
  }
  env;
  hrtime;
  nextTick;
  constructor(impl) {
    super();
    this.env = impl.env;
    this.hrtime = impl.hrtime;
    this.nextTick = impl.nextTick;
    for (const prop of [...Object.getOwnPropertyNames(_Process.prototype), ...Object.getOwnPropertyNames(EventEmitter2.prototype)]) {
      const value = this[prop];
      if (typeof value === "function") {
        this[prop] = value.bind(this);
      }
    }
  }
  // --- event emitter ---
  emitWarning(warning, type, code) {
    console.warn(`${code ? `[${code}] ` : ""}${type ? `${type}: ` : ""}${warning}`);
  }
  emit(...args) {
    return super.emit(...args);
  }
  listeners(eventName) {
    return super.listeners(eventName);
  }
  // --- stdio (lazy initializers) ---
  #stdin;
  #stdout;
  #stderr;
  get stdin() {
    return this.#stdin ??= new ReadStream2(0);
  }
  get stdout() {
    return this.#stdout ??= new WriteStream2(1);
  }
  get stderr() {
    return this.#stderr ??= new WriteStream2(2);
  }
  // --- cwd ---
  #cwd = "/";
  chdir(cwd22) {
    this.#cwd = cwd22;
  }
  cwd() {
    return this.#cwd;
  }
  // --- dummy props and getters ---
  arch = "";
  platform = "";
  argv = [];
  argv0 = "";
  execArgv = [];
  execPath = "";
  title = "";
  pid = 200;
  ppid = 100;
  get version() {
    return `v${NODE_VERSION2}`;
  }
  get versions() {
    return { node: NODE_VERSION2 };
  }
  get allowedNodeEnvironmentFlags() {
    return /* @__PURE__ */ new Set();
  }
  get sourceMapsEnabled() {
    return false;
  }
  get debugPort() {
    return 0;
  }
  get throwDeprecation() {
    return false;
  }
  get traceDeprecation() {
    return false;
  }
  get features() {
    return {};
  }
  get release() {
    return {};
  }
  get connected() {
    return false;
  }
  get config() {
    return {};
  }
  get moduleLoadList() {
    return [];
  }
  constrainedMemory() {
    return 0;
  }
  availableMemory() {
    return 0;
  }
  uptime() {
    return 0;
  }
  resourceUsage() {
    return {};
  }
  // --- noop methods ---
  ref() {
  }
  unref() {
  }
  // --- unimplemented methods ---
  umask() {
    throw /* @__PURE__ */ createNotImplementedError2("process.umask");
  }
  getBuiltinModule() {
    return void 0;
  }
  getActiveResourcesInfo() {
    throw /* @__PURE__ */ createNotImplementedError2("process.getActiveResourcesInfo");
  }
  exit() {
    throw /* @__PURE__ */ createNotImplementedError2("process.exit");
  }
  reallyExit() {
    throw /* @__PURE__ */ createNotImplementedError2("process.reallyExit");
  }
  kill() {
    throw /* @__PURE__ */ createNotImplementedError2("process.kill");
  }
  abort() {
    throw /* @__PURE__ */ createNotImplementedError2("process.abort");
  }
  dlopen() {
    throw /* @__PURE__ */ createNotImplementedError2("process.dlopen");
  }
  setSourceMapsEnabled() {
    throw /* @__PURE__ */ createNotImplementedError2("process.setSourceMapsEnabled");
  }
  loadEnvFile() {
    throw /* @__PURE__ */ createNotImplementedError2("process.loadEnvFile");
  }
  disconnect() {
    throw /* @__PURE__ */ createNotImplementedError2("process.disconnect");
  }
  cpuUsage() {
    throw /* @__PURE__ */ createNotImplementedError2("process.cpuUsage");
  }
  setUncaughtExceptionCaptureCallback() {
    throw /* @__PURE__ */ createNotImplementedError2("process.setUncaughtExceptionCaptureCallback");
  }
  hasUncaughtExceptionCaptureCallback() {
    throw /* @__PURE__ */ createNotImplementedError2("process.hasUncaughtExceptionCaptureCallback");
  }
  initgroups() {
    throw /* @__PURE__ */ createNotImplementedError2("process.initgroups");
  }
  openStdin() {
    throw /* @__PURE__ */ createNotImplementedError2("process.openStdin");
  }
  assert() {
    throw /* @__PURE__ */ createNotImplementedError2("process.assert");
  }
  binding() {
    throw /* @__PURE__ */ createNotImplementedError2("process.binding");
  }
  // --- attached interfaces ---
  permission = { has: /* @__PURE__ */ notImplemented2("process.permission.has") };
  report = {
    directory: "",
    filename: "",
    signal: "SIGUSR2",
    compact: false,
    reportOnFatalError: false,
    reportOnSignal: false,
    reportOnUncaughtException: false,
    getReport: /* @__PURE__ */ notImplemented2("process.report.getReport"),
    writeReport: /* @__PURE__ */ notImplemented2("process.report.writeReport")
  };
  finalization = {
    register: /* @__PURE__ */ notImplemented2("process.finalization.register"),
    unregister: /* @__PURE__ */ notImplemented2("process.finalization.unregister"),
    registerBeforeExit: /* @__PURE__ */ notImplemented2("process.finalization.registerBeforeExit")
  };
  memoryUsage = Object.assign(() => ({
    arrayBuffers: 0,
    rss: 0,
    external: 0,
    heapTotal: 0,
    heapUsed: 0
  }), { rss: /* @__PURE__ */ __name2(() => 0, "rss") });
  // --- undefined props ---
  mainModule = void 0;
  domain = void 0;
  // optional
  send = void 0;
  exitCode = void 0;
  channel = void 0;
  getegid = void 0;
  geteuid = void 0;
  getgid = void 0;
  getgroups = void 0;
  getuid = void 0;
  setegid = void 0;
  seteuid = void 0;
  setgid = void 0;
  setgroups = void 0;
  setuid = void 0;
  // internals
  _events = void 0;
  _eventsCount = void 0;
  _exiting = void 0;
  _maxListeners = void 0;
  _debugEnd = void 0;
  _debugProcess = void 0;
  _fatalException = void 0;
  _getActiveHandles = void 0;
  _getActiveRequests = void 0;
  _kill = void 0;
  _preload_modules = void 0;
  _rawDebug = void 0;
  _startProfilerIdleNotifier = void 0;
  _stopProfilerIdleNotifier = void 0;
  _tickCallback = void 0;
  _disconnect = void 0;
  _handleQueue = void 0;
  _pendingMessage = void 0;
  _channel = void 0;
  _send = void 0;
  _linkedBinding = void 0;
};
var globalProcess2 = globalThis["process"];
var getBuiltinModule2 = globalProcess2.getBuiltinModule;
var workerdProcess2 = getBuiltinModule2("node:process");
var unenvProcess2 = new Process2({
  env: globalProcess2.env,
  hrtime: hrtime4,
  // `nextTick` is available from workerd process v1
  nextTick: workerdProcess2.nextTick
});
var { exit: exit2, features: features2, platform: platform2 } = workerdProcess2;
var {
  _channel: _channel2,
  _debugEnd: _debugEnd2,
  _debugProcess: _debugProcess2,
  _disconnect: _disconnect2,
  _events: _events2,
  _eventsCount: _eventsCount2,
  _exiting: _exiting2,
  _fatalException: _fatalException2,
  _getActiveHandles: _getActiveHandles2,
  _getActiveRequests: _getActiveRequests2,
  _handleQueue: _handleQueue2,
  _kill: _kill2,
  _linkedBinding: _linkedBinding2,
  _maxListeners: _maxListeners2,
  _pendingMessage: _pendingMessage2,
  _preload_modules: _preload_modules2,
  _rawDebug: _rawDebug2,
  _send: _send2,
  _startProfilerIdleNotifier: _startProfilerIdleNotifier2,
  _stopProfilerIdleNotifier: _stopProfilerIdleNotifier2,
  _tickCallback: _tickCallback2,
  abort: abort2,
  addListener: addListener2,
  allowedNodeEnvironmentFlags: allowedNodeEnvironmentFlags2,
  arch: arch2,
  argv: argv2,
  argv0: argv02,
  assert: assert22,
  availableMemory: availableMemory2,
  binding: binding2,
  channel: channel2,
  chdir: chdir2,
  config: config2,
  connected: connected2,
  constrainedMemory: constrainedMemory2,
  cpuUsage: cpuUsage2,
  cwd: cwd2,
  debugPort: debugPort2,
  disconnect: disconnect2,
  dlopen: dlopen2,
  domain: domain2,
  emit: emit2,
  emitWarning: emitWarning2,
  env: env2,
  eventNames: eventNames2,
  execArgv: execArgv2,
  execPath: execPath2,
  exitCode: exitCode2,
  finalization: finalization2,
  getActiveResourcesInfo: getActiveResourcesInfo2,
  getegid: getegid2,
  geteuid: geteuid2,
  getgid: getgid2,
  getgroups: getgroups2,
  getMaxListeners: getMaxListeners2,
  getuid: getuid2,
  hasUncaughtExceptionCaptureCallback: hasUncaughtExceptionCaptureCallback2,
  hrtime: hrtime32,
  initgroups: initgroups2,
  kill: kill2,
  listenerCount: listenerCount2,
  listeners: listeners2,
  loadEnvFile: loadEnvFile2,
  mainModule: mainModule2,
  memoryUsage: memoryUsage2,
  moduleLoadList: moduleLoadList2,
  nextTick: nextTick2,
  off: off2,
  on: on2,
  once: once2,
  openStdin: openStdin2,
  permission: permission2,
  pid: pid2,
  ppid: ppid2,
  prependListener: prependListener2,
  prependOnceListener: prependOnceListener2,
  rawListeners: rawListeners2,
  reallyExit: reallyExit2,
  ref: ref2,
  release: release2,
  removeAllListeners: removeAllListeners2,
  removeListener: removeListener2,
  report: report2,
  resourceUsage: resourceUsage2,
  send: send2,
  setegid: setegid2,
  seteuid: seteuid2,
  setgid: setgid2,
  setgroups: setgroups2,
  setMaxListeners: setMaxListeners2,
  setSourceMapsEnabled: setSourceMapsEnabled2,
  setuid: setuid2,
  setUncaughtExceptionCaptureCallback: setUncaughtExceptionCaptureCallback2,
  sourceMapsEnabled: sourceMapsEnabled2,
  stderr: stderr2,
  stdin: stdin2,
  stdout: stdout2,
  throwDeprecation: throwDeprecation2,
  title: title2,
  traceDeprecation: traceDeprecation2,
  umask: umask2,
  unref: unref2,
  uptime: uptime2,
  version: version2,
  versions: versions2
} = unenvProcess2;
var _process2 = {
  abort: abort2,
  addListener: addListener2,
  allowedNodeEnvironmentFlags: allowedNodeEnvironmentFlags2,
  hasUncaughtExceptionCaptureCallback: hasUncaughtExceptionCaptureCallback2,
  setUncaughtExceptionCaptureCallback: setUncaughtExceptionCaptureCallback2,
  loadEnvFile: loadEnvFile2,
  sourceMapsEnabled: sourceMapsEnabled2,
  arch: arch2,
  argv: argv2,
  argv0: argv02,
  chdir: chdir2,
  config: config2,
  connected: connected2,
  constrainedMemory: constrainedMemory2,
  availableMemory: availableMemory2,
  cpuUsage: cpuUsage2,
  cwd: cwd2,
  debugPort: debugPort2,
  dlopen: dlopen2,
  disconnect: disconnect2,
  emit: emit2,
  emitWarning: emitWarning2,
  env: env2,
  eventNames: eventNames2,
  execArgv: execArgv2,
  execPath: execPath2,
  exit: exit2,
  finalization: finalization2,
  features: features2,
  getBuiltinModule: getBuiltinModule2,
  getActiveResourcesInfo: getActiveResourcesInfo2,
  getMaxListeners: getMaxListeners2,
  hrtime: hrtime32,
  kill: kill2,
  listeners: listeners2,
  listenerCount: listenerCount2,
  memoryUsage: memoryUsage2,
  nextTick: nextTick2,
  on: on2,
  off: off2,
  once: once2,
  pid: pid2,
  platform: platform2,
  ppid: ppid2,
  prependListener: prependListener2,
  prependOnceListener: prependOnceListener2,
  rawListeners: rawListeners2,
  release: release2,
  removeAllListeners: removeAllListeners2,
  removeListener: removeListener2,
  report: report2,
  resourceUsage: resourceUsage2,
  setMaxListeners: setMaxListeners2,
  setSourceMapsEnabled: setSourceMapsEnabled2,
  stderr: stderr2,
  stdin: stdin2,
  stdout: stdout2,
  title: title2,
  throwDeprecation: throwDeprecation2,
  traceDeprecation: traceDeprecation2,
  umask: umask2,
  uptime: uptime2,
  version: version2,
  versions: versions2,
  // @ts-expect-error old API
  domain: domain2,
  initgroups: initgroups2,
  moduleLoadList: moduleLoadList2,
  reallyExit: reallyExit2,
  openStdin: openStdin2,
  assert: assert22,
  binding: binding2,
  send: send2,
  exitCode: exitCode2,
  channel: channel2,
  getegid: getegid2,
  geteuid: geteuid2,
  getgid: getgid2,
  getgroups: getgroups2,
  getuid: getuid2,
  setegid: setegid2,
  seteuid: seteuid2,
  setgid: setgid2,
  setgroups: setgroups2,
  setuid: setuid2,
  permission: permission2,
  mainModule: mainModule2,
  _events: _events2,
  _eventsCount: _eventsCount2,
  _exiting: _exiting2,
  _maxListeners: _maxListeners2,
  _debugEnd: _debugEnd2,
  _debugProcess: _debugProcess2,
  _fatalException: _fatalException2,
  _getActiveHandles: _getActiveHandles2,
  _getActiveRequests: _getActiveRequests2,
  _kill: _kill2,
  _preload_modules: _preload_modules2,
  _rawDebug: _rawDebug2,
  _startProfilerIdleNotifier: _startProfilerIdleNotifier2,
  _stopProfilerIdleNotifier: _stopProfilerIdleNotifier2,
  _tickCallback: _tickCallback2,
  _disconnect: _disconnect2,
  _handleQueue: _handleQueue2,
  _pendingMessage: _pendingMessage2,
  _channel: _channel2,
  _send: _send2,
  _linkedBinding: _linkedBinding2
};
var process_default2 = _process2;
globalThis.process = process_default2;
var SITE = "https://hongguoduanju.com";
var UA = "Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
var CATEGORIES = ["real-drama", "comic-drama", "ai-drama"];
var BOARDS = ["hot-drama", "hot-real-drama", "hot-comic-drama", "hot-ai-drama"];
var ID = /^[1-9]\d{0,29}$/;
var EPISODE = /^[1-9]\d{0,29}$/;
function fail(message, code, status = 502) {
  const err = new Error(message);
  err.code = code;
  err.status = status;
  return err;
}
__name(fail, "fail");
__name2(fail, "fail");
function publicHttpsUrl(url, maxLen = 4096) {
  if (typeof url !== "string" || url.length > maxLen) return "";
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}
__name(publicHttpsUrl, "publicHttpsUrl");
__name2(publicHttpsUrl, "publicHttpsUrl");
function mediaAllowed(url) {
  if (!publicHttpsUrl(url)) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return ["hongguoduanju.com", "fqnovelpic.com", "qznovelpic.com", "byteimg.com", "fqnovel.com", "snssdk.com", "vip.12655.com"].some((d) => host === d || host.endsWith("." + d));
  } catch {
    return false;
  }
}
__name(mediaAllowed, "mediaAllowed");
__name2(mediaAllowed, "mediaAllowed");
function imageAllowed(url) {
  return mediaAllowed(url);
}
__name(imageAllowed, "imageAllowed");
__name2(imageAllowed, "imageAllowed");
function shareAllowed(url) {
  if (!publicHttpsUrl(url)) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return ["hongguoduanju.com", "novelquickapp.com", "changdunovel.com", "fqnovel.com", "snssdk.com"].some((d) => host === d || host.endsWith("." + d));
  } catch {
    return false;
  }
}
__name(shareAllowed, "shareAllowed");
__name2(shareAllowed, "shareAllowed");
function parseCatalog(html, { category, page: page3, genre }) {
  const items = [];
  const genreMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (genreMatch) {
    try {
      const data = JSON.parse(genreMatch[1]);
      const genres = data.props?.pageProps?.genres?.map((g) => ({ slug: g.slug, label: g.name })) || [];
      return { items, genres, total: data.props?.pageProps?.total || 0, page: page3, totalPages: data.props?.pageProps?.totalPages || 1 };
    } catch {
    }
  }
  const listMatch = html.match(/class="poster-grid"[\s\S]*?<\/div>\s*<\/div>/);
  if (listMatch) {
    const linkRegex = /<a[^>]+href="\/player\/(\d+)"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"[\s\S]*?<strong>([^<]+)<\/strong>/g;
    let match2;
    while ((match2 = linkRegex.exec(listMatch[0])) !== null) {
      items.push({ seriesId: match2[1], coverUrl: match2[2], title: match2[3].replace(/&amp;/g, "&"), episodeCount: 0, tags: [], heat: "" });
    }
  }
  return { items, genres: [], total: 0, page: page3, totalPages: 1 };
}
__name(parseCatalog, "parseCatalog");
__name2(parseCatalog, "parseCatalog");
function parseRanking(html, { category, page: page3 }) {
  const items = [];
  const listMatch = html.match(/class="poster-grid"[\s\S]*?<\/div>\s*<\/div>/);
  if (listMatch) {
    const linkRegex = /<a[^>]+href="\/player\/(\d+)"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"[\s\S]*?<strong>([^<]+)<\/strong>/g;
    let match2;
    let rank = 1;
    while ((match2 = linkRegex.exec(listMatch[0])) !== null) {
      items.push({ seriesId: match2[1], coverUrl: match2[2], title: match2[3].replace(/&amp;/g, "&"), episodeCount: 0, tags: [], heat: "", rank: rank++ });
    }
  }
  return { items, total: items.length, page: page3, totalPages: 1 };
}
__name(parseRanking, "parseRanking");
__name2(parseRanking, "parseRanking");
function parseSearchPayload(payload, { page: page3, requireExplicitEmpty }) {
  const items = [];
  if (payload?.data?.list) {
    for (const item of payload.data.list) {
      items.push({
        seriesId: String(item.series_id || item.video_series_id || ""),
        coverUrl: item.cover_url || item.cover || "",
        title: item.title || item.name || "",
        episodeCount: item.episode_count || item.total_episode || 0,
        tags: item.tags || [],
        heat: item.heat || item.play_count || ""
      });
    }
  }
  return { items, cursor: payload.data?.cursor || "", hasMore: !!payload.data?.has_more, total: payload.data?.total || 0, page: page3 };
}
__name(parseSearchPayload, "parseSearchPayload");
__name2(parseSearchPayload, "parseSearchPayload");
function parseSearchHtml(html, { keyword, page: page3 }) {
  const items = [];
  const listMatch = html.match(/class="poster-grid"[\s\S]*?<\/div>\s*<\/div>/);
  if (listMatch) {
    const linkRegex = /<a[^>]+href="\/player\/(\d+)"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"[\s\S]*?<strong>([^<]+)<\/strong>/g;
    let match2;
    while ((match2 = linkRegex.exec(listMatch[0])) !== null) {
      items.push({ seriesId: match2[1], coverUrl: match2[2], title: match2[3].replace(/&amp;/g, "&"), episodeCount: 0, tags: [], heat: "" });
    }
  }
  return { items, cursor: "", hasMore: items.length > 0, total: items.length, page: page3 };
}
__name(parseSearchHtml, "parseSearchHtml");
__name2(parseSearchHtml, "parseSearchHtml");
function parseDetail(html, seriesId) {
  const episodes = [];
  const epMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (epMatch) {
    try {
      const data = JSON.parse(epMatch[1]);
      const epList = data.props?.pageProps?.episodeList || data.props?.pageProps?.episodes || [];
      for (const ep of epList) {
        episodes.push({ vid: String(ep.video_id || ep.vid || ""), index: ep.index || ep.episode_index || 0, title: ep.title || `\u7B2C ${ep.index || 0} \u96C6` });
      }
      return {
        seriesId,
        title: data.props?.pageProps?.title || data.props?.pageProps?.seriesInfo?.title || "\u672A\u547D\u540D\u77ED\u5267",
        coverUrl: data.props?.pageProps?.cover_url || data.props?.pageProps?.seriesInfo?.cover_url || "",
        episodeCount: data.props?.pageProps?.total_episode || episodes.length,
        episodeLabel: data.props?.pageProps?.episode_label || "",
        tags: data.props?.pageProps?.tags || [],
        description: data.props?.pageProps?.description || data.props?.pageProps?.seriesInfo?.description || "",
        sourceUrl: data.props?.pageProps?.sourceUrl || `https://hongguoduanju.com/detail?series_id=${seriesId}`,
        episodes,
        previewOnly: !data.props?.pageProps?.isComplete
      };
    } catch {
    }
  }
  const titleMatch = html.match(/<title>([^<]+)<\/title>/);
  const coverMatch = html.match(/<meta property="og:image" content="([^"]+)"/);
  const descMatch = html.match(/<meta name="description" content="([^"]+)"/);
  return {
    seriesId,
    title: titleMatch ? titleMatch[1].replace(" - \u7EA2\u679C\u77ED\u5267", "") : "\u672A\u547D\u540D\u77ED\u5267",
    coverUrl: coverMatch ? coverMatch[1] : "",
    episodeCount: 0,
    tags: [],
    description: descMatch ? descMatch[1] : "",
    sourceUrl: `https://hongguoduanju.com/detail?series_id=${seriesId}`,
    episodes: [],
    previewOnly: true
  };
}
__name(parseDetail, "parseDetail");
__name2(parseDetail, "parseDetail");
function parsePlayback(html, seriesId, vid) {
  const urlMatch = html.match(/<video[^>]+src="([^"]+)"/) || html.match(/src:\s*["']([^"']+)["']/);
  const url = urlMatch ? urlMatch[1] : "";
  return { seriesId, vid, url, guestPlayback: !url, quality: "1080p", codec: "h264", width: 1920, height: 1080, expectedDurationSeconds: 0, urlExpiresAt: Date.now() + 36e5 };
}
__name(parsePlayback, "parsePlayback");
__name2(parsePlayback, "parsePlayback");
function parseGuest(payload, seriesId, vid, fallback) {
  return { ...fallback, url: payload.url || fallback.url, guestPlayback: true };
}
__name(parseGuest, "parseGuest");
__name2(parseGuest, "parseGuest");
function seriesIdFromInput(input) {
  const value = String(input || "").trim();
  if (ID.test(value)) return value;
  try {
    const url = new URL(value);
    const direct = url.searchParams.get("video_series_id") || url.searchParams.get("series_id");
    if (ID.test(direct || "")) return direct;
    const player = url.pathname.match(/^\/player\/([1-9]\d{0,29})(?:\/|$)/);
    if (player) return player[1];
  } catch {
  }
  return "";
}
__name(seriesIdFromInput, "seriesIdFromInput");
__name2(seriesIdFromInput, "seriesIdFromInput");
function getAccessPassword(options) {
  if (typeof options?.accessPassword === "string") return options.accessPassword;
  if (options?.env?.ACCESS_PASSWORD) return options.env.ACCESS_PASSWORD;
  if (typeof globalThis.ACCESS_PASSWORD === "string") return globalThis.ACCESS_PASSWORD;
  return "";
}
__name(getAccessPassword, "getAccessPassword");
__name2(getAccessPassword, "getAccessPassword");
var ACCESS_PASSWORD = getAccessPassword({});
function accessPassword(options) {
  return getAccessPassword(options);
}
__name(accessPassword, "accessPassword");
__name2(accessPassword, "accessPassword");
function sameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const url = new URL(request.url);
    return origin === `${url.protocol}//${url.host}`;
  } catch {
    return false;
  }
}
__name(sameOrigin, "sameOrigin");
__name2(sameOrigin, "sameOrigin");
async function contentAccount(request, options) {
  const password = accessPassword(options);
  if (!password) throw new Error("\u8BBF\u95EE\u5BC6\u7801\u672A\u914D\u7F6E");
  return { user: { id: "web-user", password }, background: options.waitUntil };
}
__name(contentAccount, "contentAccount");
__name2(contentAccount, "contentAccount");
async function handleAccountApi(request, options) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "");
  const password = accessPassword(options);
  if (path === "/api/auth/login" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const inputPassword = body.password || "";
    if (inputPassword === password) {
      return new Response(JSON.stringify({ user: { id: "web-user" } }), {
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
      });
    }
    return new Response(JSON.stringify({ error: "\u5BC6\u7801\u9519\u8BEF", code: "INVALID_PASSWORD" }), { status: 401, headers: { "Content-Type": "application/json" } });
  }
  if (path === "/api/auth/logout" && request.method === "POST") {
    return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  if (path === "/api/auth/status" && request.method === "GET") {
    return new Response(JSON.stringify({ configured: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  if (path === "/api/auth/session" && request.method === "GET") {
    return new Response(JSON.stringify({ user: { id: "web-user" } }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  return new Response(JSON.stringify({ error: "\u63A5\u53E3\u4E0D\u5B58\u5728" }), { status: 404, headers: { "Content-Type": "application/json" } });
}
__name(handleAccountApi, "handleAccountApi");
__name2(handleAccountApi, "handleAccountApi");
var DEFAULT_POLICY = {
  cenc: false,
  hls: true,
  dash: false,
  proxy: true,
  maxQuality: "1080p",
  fallbackUa: "com.hongguo.android/1.0"
};
var configCache = { policy: DEFAULT_POLICY, status: { changed: false, fetchedAt: 0 }, expires: 0 };
async function playbackConfig(fetcher, options = {}) {
  const { manual = false, stale = false, signal } = options;
  const now = Date.now();
  if (!manual && !stale && configCache.expires > now) {
    return configCache;
  }
  try {
    const response = await fetcher(`${globalThis.SITE || "https://hongguoduanju.com"}/api/playback/config`, {
      method: "GET",
      headers: { "User-Agent": globalThis.UA || "Mozilla/5.0", Accept: "application/json" },
      signal
    });
    if (response.ok) {
      const data = await response.json();
      const policy = data.policy || DEFAULT_POLICY;
      const changed = JSON.stringify(policy) !== JSON.stringify(configCache.policy);
      configCache = { policy, status: { changed, fetchedAt: now }, expires: now + 3e5 };
    }
  } catch {
  }
  return configCache;
}
__name(playbackConfig, "playbackConfig");
__name2(playbackConfig, "playbackConfig");
var APP_FALLBACK_UA = "com.hongguo.android/1.0";
var APP_MEDIA_UA = "ExoPlayerDemo/1.0 (Linux; Android 10)";
var identityCache = /* @__PURE__ */ new Map();
async function getAppIdentity(fetcher, userId, signal, background) {
  const cached3 = identityCache.get(userId);
  if (cached3 && cached3.expires > Date.now()) return cached3;
  try {
    const response = await fetcher(`${globalThis.SITE || "https://hongguoduanju.com"}/api/app/identity`, {
      method: "POST",
      headers: { "User-Agent": APP_FALLBACK_UA, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ user_id: userId }),
      signal
    });
    if (response.ok) {
      const data = await response.json();
      const identity = { userId: data.user_id, token: data.token, generation: data.generation || 1 };
      identityCache.set(userId, { ...identity, expires: Date.now() + 36e5 });
      return identity;
    }
  } catch {
  }
  return { userId, token: "anonymous", generation: 1 };
}
__name(getAppIdentity, "getAppIdentity");
__name2(getAppIdentity, "getAppIdentity");
async function appDetail(fetcher, identity, seriesId, policy, signal) {
  const response = await fetcher(`${globalThis.SITE || "https://hongguoduanju.com"}/api/app/detail`, {
    method: "POST",
    headers: { "User-Agent": APP_FALLBACK_UA, "Content-Type": "application/json", Accept: "application/json", "X-App-Token": identity.token },
    body: JSON.stringify({ series_id: seriesId, policy }),
    signal
  });
  if (!response.ok) {
    const err = new Error("App\u8BE6\u60C5\u83B7\u53D6\u5931\u8D25");
    err.code = response.status === 403 ? "BUSINESS_REJECTED" : "APP_EMPTY_RESPONSE";
    throw err;
  }
  return response.json();
}
__name(appDetail, "appDetail");
__name2(appDetail, "appDetail");
async function appPlayback(fetcher, userId, vid, policy, signal, background) {
  const identity = await getAppIdentity(fetcher, userId, signal, background);
  const response = await fetcher(`${globalThis.SITE || "https://hongguoduanju.com"}/api/app/playback`, {
    method: "POST",
    headers: { "User-Agent": APP_MEDIA_UA, "Content-Type": "application/json", Accept: "application/json", "X-App-Token": identity.token },
    body: JSON.stringify({ video_id: vid, policy }),
    signal
  });
  if (!response.ok) {
    const err = new Error("App\u64AD\u653E\u83B7\u53D6\u5931\u8D25");
    err.code = response.status === 403 ? "BUSINESS_REJECTED" : "APP_EMPTY_RESPONSE";
    throw err;
  }
  const data = await response.json();
  return { ...data, identityGeneration: identity.generation };
}
__name(appPlayback, "appPlayback");
__name2(appPlayback, "appPlayback");
function clearPlaybackRotation(userId) {
  identityCache.delete(userId);
}
__name(clearPlaybackRotation, "clearPlaybackRotation");
__name2(clearPlaybackRotation, "clearPlaybackRotation");
function searchCursor(token, keyword, page3) {
  return `${token}:${keyword}:${page3}`;
}
__name(searchCursor, "searchCursor");
__name2(searchCursor, "searchCursor");
function packSearchCursor(cursor, keyword, page3, identity, generation, password, userId) {
  if (!cursor) return { cursor: "", identity, generation };
  return { cursor: `${cursor}:${identity.userId}:${generation}`, identity, generation };
}
__name(packSearchCursor, "packSearchCursor");
__name2(packSearchCursor, "packSearchCursor");
async function unpackSearchCursor(packed, keyword, page3, password, userId) {
  if (!packed) return null;
  try {
    const parts = packed.split(":");
    if (parts.length < 4) return null;
    const [cursor, ...rest] = parts;
    const identityUserId = rest[rest.length - 2];
    const generation = parseInt(rest[rest.length - 1], 10);
    if (identityUserId !== userId) return null;
    return { cursor, identity: { userId: identityUserId }, generation };
  } catch {
    return null;
  }
}
__name(unpackSearchCursor, "unpackSearchCursor");
__name2(unpackSearchCursor, "unpackSearchCursor");
async function appSearch(fetcher, identity, keyword, page3, cursor, signal) {
  const response = await fetcher(`${globalThis.SITE || "https://hongguoduanju.com"}/api/app/search`, {
    method: "POST",
    headers: { "User-Agent": "com.hongguo.android/1.0", "Content-Type": "application/json", Accept: "application/json", "X-App-Token": identity.token },
    body: JSON.stringify({ query: keyword, page: page3, cursor }),
    signal
  });
  if (!response.ok) {
    const err = new Error("App\u641C\u7D22\u5931\u8D25");
    err.code = response.status === 403 ? "BUSINESS_REJECTED" : "APP_EMPTY_RESPONSE";
    throw err;
  }
  return response.json();
}
__name(appSearch, "appSearch");
__name2(appSearch, "appSearch");
var memoryStore = /* @__PURE__ */ new Map();
async function getMedia(env22, userId, seriesId, vid) {
  const key = `media:${userId}:${seriesId}:${vid}`;
  if (env22?.PLAYBACK_STORE) {
    const val = await env22.PLAYBACK_STORE.get(key, "json");
    if (val) return val;
  }
  return memoryStore.get(key) || null;
}
__name(getMedia, "getMedia");
__name2(getMedia, "getMedia");
async function saveMedia(env22, userId, seriesId, vid, data) {
  const key = `media:${userId}:${seriesId}:${vid}`;
  const value = { ...data, seriesId, vid, savedAt: Date.now() };
  if (env22?.PLAYBACK_STORE) {
    await env22.PLAYBACK_STORE.put(key, JSON.stringify(value), { expirationTtl: 86400 });
  } else {
    memoryStore.set(key, value);
  }
  return value;
}
__name(saveMedia, "saveMedia");
__name2(saveMedia, "saveMedia");
async function identityRow(env22, userId) {
  const key = `identity:${userId}`;
  if (env22?.PLAYBACK_STORE) {
    const val = await env22.PLAYBACK_STORE.get(key, "json");
    if (val) return val;
  }
  return memoryStore.get(key) || null;
}
__name(identityRow, "identityRow");
__name2(identityRow, "identityRow");
async function identityStatus(env22, userId) {
  const row = await identityRow(env22, userId);
  return row ? { generation: row.generation || 1, updatedAt: row.updatedAt || Date.now() } : { generation: 1 };
}
__name(identityStatus, "identityStatus");
__name2(identityStatus, "identityStatus");
async function resetIdentity(env22, userId) {
  const key = `identity:${userId}`;
  if (env22?.PLAYBACK_STORE) {
    await env22.PLAYBACK_STORE.delete(key);
  }
  memoryStore.delete(key);
  return { ok: true };
}
__name(resetIdentity, "resetIdentity");
__name2(resetIdentity, "resetIdentity");
var encoder = new TextEncoder();
async function getKey(password, salt) {
  const keyMaterial = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 1e5, hash: "SHA-256" }, keyMaterial, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
__name(getKey, "getKey");
__name2(getKey, "getKey");
async function packMediaToken(data, password, userId, seriesId, vid) {
  if (!password) return "";
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await getKey(password, salt);
  const plaintext = encoder.encode(JSON.stringify({ ...data, userId, seriesId, vid, t: Date.now() }));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
  const combined = new Uint8Array(salt.length + iv.length + ciphertext.byteLength);
  combined.set(salt, 0);
  combined.set(iv, salt.length);
  combined.set(new Uint8Array(ciphertext), salt.length + iv.length);
  return btoa(String.fromCharCode(...combined));
}
__name(packMediaToken, "packMediaToken");
__name2(packMediaToken, "packMediaToken");
async function unpackMediaToken(token, password, userId, seriesId, vid) {
  if (!token || !password) return null;
  try {
    const combined = new Uint8Array(atob(token).split("").map((c) => c.charCodeAt(0)));
    const salt = combined.slice(0, 16);
    const iv = combined.slice(16, 28);
    const ciphertext = combined.slice(28);
    const key = await getKey(password, salt);
    const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
    const data = JSON.parse(new TextDecoder().decode(plaintext));
    if (data.userId !== userId || data.seriesId !== seriesId || data.vid !== vid) return null;
    if (Date.now() - data.t > 864e5) return null;
    return data;
  } catch {
    return null;
  }
}
__name(unpackMediaToken, "unpackMediaToken");
__name2(unpackMediaToken, "unpackMediaToken");
var MAX_CENC_FILE = 48 * 1024 * 1024;
async function decryptCenc(data, contentKey) {
  if (!contentKey || data.byteLength < 32) return data;
  try {
    const key = new Uint8Array(atob(contentKey).split("").map((c) => c.charCodeAt(0)));
    if (key.length !== 16 && key.length !== 32) return data;
    const iv = data.slice(0, 16);
    const ciphertext = data.slice(16);
    const cryptoKey = await crypto.subtle.importKey("raw", key, "AES-CTR", false, ["decrypt"]);
    const decrypted3 = await crypto.subtle.decrypt({ name: "AES-CTR", counter: iv, length: 64 }, cryptoKey, ciphertext);
    return new Uint8Array(decrypted3);
  } catch {
    return data;
  }
}
__name(decryptCenc, "decryptCenc");
__name2(decryptCenc, "decryptCenc");
var cache = /* @__PURE__ */ new Map();
var pending = /* @__PURE__ */ new Map();
var CACHE_TTL = 6e4;
var PAGE_TIMEOUT = 11e3;
var MAX_JSON = 256 * 1024;
var MAX_PAGE = 8 * 1024 * 1024;
var MAX_IMAGE = 8 * 1024 * 1024;
var headers = { "User-Agent": UA, "Accept-Language": "zh-CN,zh;q=0.9", Referer: `${SITE}/` };
var decrypted = /* @__PURE__ */ new Map();
var decryptPending = /* @__PURE__ */ new Map();
var decryptCacheKey = /* @__PURE__ */ __name2((userId, seriesId, vid, url, contentKey) => `${userId}:${seriesId}:${vid}:${url}:${contentKey || ""}`, "decryptCacheKey");
function clearDecrypted(userId) {
  for (const key of decrypted.keys()) if (key.startsWith(`${userId}:`)) decrypted.delete(key);
  for (const key of decryptPending.keys()) if (key.startsWith(`${userId}:`)) decryptPending.delete(key);
}
__name(clearDecrypted, "clearDecrypted");
__name2(clearDecrypted, "clearDecrypted");
function json(value, status = 200, cacheControl = "no-store") {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cacheControl, "X-Content-Type-Options": "nosniff" }
  });
}
__name(json, "json");
__name2(json, "json");
function errorReply(error3) {
  const timeout = error3?.name === "AbortError" || /timeout|aborted/i.test(error3?.message || "");
  const transport = error3 instanceof TypeError || ["ECONNRESET", "ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "EHOSTUNREACH", "ENETUNREACH", "ETIMEDOUT", "ERR_NETWORK"].includes(error3?.code || error3?.cause?.code) || /fetch failed|network error|socket hang up/i.test(error3?.message || "");
  return json({ error: timeout ? "\u7EA2\u679C\u5B98\u7F51\u8FDE\u63A5\u8D85\u65F6\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002" : transport ? "\u7EA2\u679C\u4E0A\u6E38\u8FDE\u63A5\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002" : error3?.message || "\u7EA2\u679C\u5B98\u7F51\u6682\u65F6\u65E0\u6CD5\u8BBF\u95EE\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002", code: timeout ? "UPSTREAM_TIMEOUT" : transport ? "UPSTREAM_NETWORK" : error3?.code || "UPSTREAM_ERROR", ...error3?.reason ? { reason: error3.reason } : {} }, timeout ? 504 : error3?.status || 502);
}
__name(errorReply, "errorReply");
__name2(errorReply, "errorReply");
async function bounded(response, max, label, code = "SOURCE_INVALID") {
  const advertised = Number(response.headers.get("content-length"));
  if (Number.isFinite(advertised) && advertised > max) {
    await response.body?.cancel().catch(() => {
    });
    throw fail(`${label}\u8D85\u8FC7\u5927\u5C0F\u9650\u5236`, code);
  }
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > max) {
        await reader.cancel().catch(() => {
        });
        throw fail(`${label}\u8D85\u8FC7\u5927\u5C0F\u9650\u5236`, code);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}
__name(bounded, "bounded");
__name2(bounded, "bounded");
var officialPage = /* @__PURE__ */ __name2((value) => {
  try {
    const url = new URL(value);
    return publicHttpsUrl(value) && ["hongguoduanju.com", "www.hongguoduanju.com"].includes(url.hostname);
  } catch {
    return false;
  }
}, "officialPage");
async function requestUpstream(fetcher, input, options = {}, validator = officialPage) {
  const start = typeof input === "string" ? input : input.url;
  const initial = new URL(start);
  if (!validator(initial.href)) throw fail("\u4E0D\u652F\u6301\u8BE5\u4E0A\u6E38\u5730\u5740", "INVALID_UPSTREAM", 400);
  let target = initial;
  for (let hop = 0; hop < 4; hop++) {
    if (!validator(target.href)) throw fail("\u4E0A\u6E38\u8DF3\u8F6C\u5730\u5740\u4E0D\u53D7\u652F\u6301", "INVALID_UPSTREAM", 400);
    const response = await fetcher(target.href, { ...options, redirect: "manual" });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get("location");
    if (!location || hop === 3 || options.method === "POST") {
      await response.body?.cancel().catch(() => {
      });
      throw fail("\u4E0A\u6E38\u8DF3\u8F6C\u6B21\u6570\u8FC7\u591A\u6216\u4E0D\u53D7\u652F\u6301", "UPSTREAM_REDIRECT");
    }
    await response.body?.cancel().catch(() => {
    });
    try {
      target = new URL(location, target);
    } catch {
      throw fail("\u4E0A\u6E38\u8DF3\u8F6C\u5730\u5740\u65E0\u6548", "UPSTREAM_REDIRECT");
    }
    if (!validator(target.href)) throw fail("\u4E0A\u6E38\u8DF3\u8F6C\u5730\u5740\u4E0D\u53D7\u652F\u6301", "INVALID_UPSTREAM", 400);
  }
  throw fail("\u4E0A\u6E38\u8DF3\u8F6C\u6B21\u6570\u8FC7\u591A", "UPSTREAM_REDIRECT");
}
__name(requestUpstream, "requestUpstream");
__name2(requestUpstream, "requestUpstream");
async function page(fetcher, url, signal, accept = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8") {
  const response = await requestUpstream(fetcher, url, { method: "GET", headers: { ...headers, Accept: accept }, signal });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {
    });
    throw fail(`\u7EA2\u679C\u5B98\u7F51\u6682\u65F6\u65E0\u6CD5\u8BBF\u95EE\uFF08HTTP ${response.status}\uFF09`, "UPSTREAM_HTTP", response.status === 404 ? 404 : 502);
  }
  return new TextDecoder().decode(await bounded(response, MAX_PAGE, "\u5B98\u7F51\u9875\u9762"));
}
__name(page, "page");
__name2(page, "page");
async function cached(key, action) {
  const entry = cache.get(key);
  if (entry && entry.expires > Date.now()) return entry.value;
  if (pending.has(key)) return pending.get(key);
  const task = Promise.resolve().then(action).then((value) => {
    cache.set(key, { value, expires: Date.now() + CACHE_TTL });
    if (cache.size > 80) cache.delete(cache.keys().next().value);
    return value;
  }).finally(() => {
    if (pending.get(key) === task) pending.delete(key);
  });
  pending.set(key, task);
  return task;
}
__name(cached, "cached");
__name2(cached, "cached");
function abortOptions(request, ms = PAGE_TIMEOUT) {
  const controller = new AbortController();
  const abort22 = /* @__PURE__ */ __name2(() => controller.abort(), "abort");
  request.signal.addEventListener("abort", abort22, { once: true });
  if (request.signal.aborted) abort22();
  const timer = setTimeout(abort22, ms);
  return { signal: controller.signal, cancel: abort22, done: /* @__PURE__ */ __name2(() => {
    clearTimeout(timer);
    request.signal.removeEventListener("abort", abort22);
  }, "done") };
}
__name(abortOptions, "abortOptions");
__name2(abortOptions, "abortOptions");
async function racePages(fetcher, urls, parse2, signal) {
  const controllers = urls.map(() => new AbortController());
  const abort22 = /* @__PURE__ */ __name2(() => controllers.forEach((controller) => controller.abort()), "abort");
  signal?.addEventListener("abort", abort22, { once: true });
  if (signal?.aborted) abort22();
  const tasks = urls.map((url, index) => page(fetcher, url, controllers[index].signal).then(parse2));
  tasks.forEach((task) => task.catch(() => {
  }));
  try {
    return await Promise.any(tasks);
  } catch (error3) {
    const errors = error3.errors || [];
    throw errors.find((item) => item?.status === 403) || errors.find((item) => item?.status === 400) || errors.find((item) => item?.status !== 404) || errors[0] || fail("\u5B98\u7F51\u6682\u672A\u8FD4\u56DE\u6709\u6548\u6570\u636E");
  } finally {
    signal?.removeEventListener("abort", abort22);
    controllers.forEach((controller) => controller.abort());
  }
}
__name(racePages, "racePages");
__name2(racePages, "racePages");
function parameter(url, key, max = 100) {
  const value = url.searchParams.get(key) || "";
  return value.length <= max ? value : "";
}
__name(parameter, "parameter");
__name2(parameter, "parameter");
function getPage(url) {
  const raw = url.searchParams.get("page");
  if (raw === null) return 1;
  if (!/^[1-9]\d{0,3}$/.test(raw) || Number(raw) > 1e3) throw fail("\u9875\u7801\u65E0\u6548", "INVALID_INPUT", 400);
  return Number(raw);
}
__name(getPage, "getPage");
__name2(getPage, "getPage");
function categoryUrl(category, page3, genre) {
  if (BOARDS.includes(category)) return `${SITE}/rank/${category}${page3 > 1 ? `?page=${page3}` : ""}`;
  return `${SITE}/category/${category}${genre ? `/${genre}` : ""}${page3 > 1 ? `?page=${page3}` : ""}`;
}
__name(categoryUrl, "categoryUrl");
__name2(categoryUrl, "categoryUrl");
async function catalog(fetcher, request, url) {
  const category = parameter(url, "category", 40) || "real-drama";
  const genre = parameter(url, "genre", 60);
  if (![...CATEGORIES, ...BOARDS].includes(category) || genre && (!/^[a-z0-9-]{1,60}$/.test(genre) || BOARDS.includes(category))) throw fail("\u76EE\u5F55\u5206\u7C7B\u6216\u9898\u6750\u65E0\u6548", "INVALID_INPUT", 400);
  const pageNumber = getPage(url);
  const target = categoryUrl(category, pageNumber, genre);
  const scope = abortOptions(request);
  try {
    const result = await cached(target, async () => {
      const html = await page(fetcher, target, scope.signal);
      return BOARDS.includes(category) ? parseRanking(html, { category, page: pageNumber }) : parseCatalog(html, { category, page: pageNumber, genre });
    });
    return json(result, 200, "private, no-store");
  } finally {
    scope.done();
  }
}
__name(catalog, "catalog");
__name2(catalog, "catalog");
async function officialSearch(fetcher, keyword, pageNumber, signal) {
  const endpoint = new URL("/api/search/result", SITE);
  endpoint.search = new URLSearchParams({ aid: "8662", query: keyword, page: String(pageNumber) }).toString();
  const apiScope = abortOptions({ signal });
  const htmlScope = abortOptions({ signal });
  let htmlTask, timer;
  const html = /* @__PURE__ */ __name2(() => {
    if (!htmlTask) {
      htmlTask = page(fetcher, `${SITE}/search/${encodeURIComponent(keyword)}`, htmlScope.signal).then((value) => parseSearchHtml(value, { keyword, page: pageNumber }));
      htmlTask.catch(() => {
      });
    }
    return htmlTask;
  }, "html");
  const api = (async () => {
    const response = await requestUpstream(fetcher, endpoint.href, { method: "GET", headers: { ...headers, Accept: "application/json, text/plain, */*" }, signal: apiScope.signal });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {
      });
      throw fail(`\u641C\u7D22\u670D\u52A1\u6682\u4E0D\u53EF\u7528\uFF08HTTP ${response.status}\uFF09`, "SEARCH_UNAVAILABLE");
    }
    const raw = new TextDecoder().decode(await bounded(response, MAX_JSON, "\u641C\u7D22\u54CD\u5E94"));
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      throw fail("\u641C\u7D22\u8FD4\u56DE\u5F02\u5E38\u6570\u636E", "SEARCH_FORMAT");
    }
    return parseSearchPayload(payload, { page: pageNumber, requireExplicitEmpty: true });
  })();
  try {
    if (pageNumber !== 1) return await api;
    const ready = new Promise((resolve3) => {
      timer = setTimeout(() => {
        html().then(resolve3, () => {
        });
      }, 2500);
    });
    try {
      return await Promise.race([api, ready]);
    } catch (error3) {
      if (error3?.status === 400 || signal?.aborted) throw error3;
      return await html();
    } finally {
      clearTimeout(timer);
      apiScope.cancel();
      htmlScope.cancel();
      apiScope.done();
      htmlScope.done();
    }
  } finally {
    clearTimeout(timer);
    apiScope.cancel();
    htmlScope.cancel();
    apiScope.done();
    htmlScope.done();
  }
}
__name(officialSearch, "officialSearch");
__name2(officialSearch, "officialSearch");
async function search(fetcher, request, url, account, password) {
  const keyword = (url.searchParams.get("q") || "").normalize("NFKC").trim();
  if (!keyword || keyword.length > 100) throw fail("\u8BF7\u8F93\u5165 1 \u81F3 100 \u5B57\u7684\u641C\u7D22\u8BCD", "INVALID_INPUT", 400);
  const pageNumber = getPage(url), rawToken = url.searchParams.get("cursor") || "", token = rawToken.length <= 8192 ? rawToken : "", packed = await unpackSearchCursor(token, keyword, pageNumber, password, account.user.id), cursor = packed?.cursor || searchCursor(token, keyword, pageNumber);
  const scope = abortOptions(request, 15e3);
  const key = `search:${account.user.id}:${keyword}:${pageNumber}:${token}`;
  try {
    const result = await cached(key, async () => {
      const websiteScope = abortOptions({ signal: scope.signal });
      let website, timer;
      const official = /* @__PURE__ */ __name2(() => {
        if (!website) {
          website = officialSearch(fetcher, keyword, pageNumber, websiteScope.signal);
          website.catch(() => {
          });
        }
        return website;
      }, "official");
      try {
        if (pageNumber <= 50 && keyword.length <= 80 && (pageNumber === 1 || cursor)) {
          const appScope = abortOptions({ signal: scope.signal }, 8e3);
          timer = setTimeout(official, 4e3);
          try {
            let identity = packed?.identity, generation = packed?.generation;
            if (identity) {
              const current = await identityRow(account.user.id);
              if (current && Number(current.generation || 0) > generation) throw fail("App \u641C\u7D22\u6E38\u6807\u5DF2\u5931\u6548", "APP_SEARCH_CURSOR");
            }
            if (!identity) ({ identity, generation } = await getAppIdentity(fetcher, account.user.id, appScope.signal, account.background));
            const result2 = await appSearch(fetcher, identity, keyword, pageNumber, cursor, appScope.signal);
            if (result2.cursor) result2.cursor = await packSearchCursor(result2.cursor, keyword, pageNumber + 1, identity, generation, password, account.user.id);
            if (result2.items.length || pageNumber !== 1) return result2;
            let emptyTimer;
            try {
              return await Promise.race([official().then((value) => value.items.length ? value : result2, () => result2), new Promise((resolve3) => {
                emptyTimer = setTimeout(() => resolve3(result2), 3500);
              })]);
            } finally {
              clearTimeout(emptyTimer);
            }
          } catch (error3) {
            if (request.signal.aborted) throw error3;
          } finally {
            clearTimeout(timer);
            appScope.done();
          }
        }
        return await official();
      } finally {
        clearTimeout(timer);
        websiteScope.cancel();
        websiteScope.done();
      }
    });
    return json(result, 200, "private, no-store");
  } finally {
    scope.done();
  }
}
__name(search, "search");
__name2(search, "search");
function websiteDetail(fetcher, seriesId, signal) {
  return cached(`detail:${seriesId}`, () => racePages(fetcher, [`${SITE}/player/${seriesId}`, `${SITE}/detail?series_id=${seriesId}`], (html) => parseDetail(html, seriesId), signal));
}
__name(websiteDetail, "websiteDetail");
__name2(websiteDetail, "websiteDetail");
function signedDetail(fetcher, seriesId, account, signal) {
  return cached(`appdetail:${account.user.id}:${seriesId}`, async () => {
    const policy = (await playbackConfig(fetcher, { signal })).policy;
    const { identity } = await getAppIdentity(fetcher, account.user.id, signal, account.background);
    try {
      return await appDetail(fetcher, identity, seriesId, policy, signal);
    } catch (error3) {
      if (signal?.aborted || !["BUSINESS_REJECTED", "APP_EMPTY_RESPONSE"].includes(error3?.code)) throw error3;
      const refreshed = await playbackConfig(fetcher, { auto: true, signal });
      if (!refreshed.status.changed) throw error3;
      return appDetail(fetcher, identity, seriesId, refreshed.policy, signal);
    }
  });
}
__name(signedDetail, "signedDetail");
__name2(signedDetail, "signedDetail");
async function detail(fetcher, request, seriesId, account) {
  if (!ID.test(seriesId)) throw fail("\u5267\u96C6\u7F16\u53F7\u65E0\u6548", "INVALID_INPUT", 400);
  const scope = abortOptions(request, 22e3);
  try {
    const [signed, publicPage] = await Promise.allSettled([signedDetail(fetcher, seriesId, account, scope.signal), websiteDetail(fetcher, seriesId, scope.signal)]);
    if (signed.status === "fulfilled") {
      const result = signed.value, web = publicPage.status === "fulfilled" ? publicPage.value : {};
      return json({ ...web, ...result, title: result.title === "\u672A\u547D\u540D\u77ED\u5267" ? web.title || result.title : result.title, coverUrl: result.coverUrl || web.coverUrl || "", description: result.description || web.description || "", sourceUrl: web.sourceUrl || `${SITE}/detail?series_id=${seriesId}`, source: "app", complete: true, previewOnly: false }, 200, "private, no-store");
    }
    if (publicPage.status === "fulfilled") return json({ ...publicPage.value, source: "web", appError: signed.reason?.message || "App \u5206\u96C6\u63A5\u53E3\u6682\u4E0D\u53EF\u7528" }, 200, "private, no-store");
    throw signed.reason || publicPage.reason;
  } finally {
    scope.done();
  }
}
__name(detail, "detail");
__name2(detail, "detail");
async function webPlayback(fetcher, seriesId, vid, scope) {
  if (!ID.test(seriesId) || !EPISODE.test(vid)) throw fail("\u5267\u96C6\u6216\u5206\u96C6\u7F16\u53F7\u65E0\u6548", "INVALID_INPUT", 400);
  const urls = [`${SITE}/player/${seriesId}/${vid}`];
  if (ID.test(vid)) urls.push(`${SITE}/player/_/${vid}`);
  const value = await racePages(fetcher, urls, (html) => parsePlayback(html, seriesId, vid), scope.signal);
  if (!value.guest) {
    if (!mediaAllowed(value.url)) throw fail("\u8BE5\u7247\u6E90\u6682\u4E0D\u652F\u6301\u540C\u6E90\u64AD\u653E", "INVALID_MEDIA_URL", 400);
    return value;
  }
  const response = await requestUpstream(fetcher, `${SITE}/api/video/protected/fallback-play-info`, { method: "POST", headers: { ...headers, Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ item_id: vid }), signal: scope.signal });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {
    });
    throw fail(`\u5B98\u7F51\u6E38\u5BA2\u64AD\u653E\u8BF7\u6C42\u672A\u83B7\u5141\u8BB8\uFF08HTTP ${response.status}\uFF09`, "EPISODE_UNAVAILABLE", 403);
  }
  const raw = new TextDecoder().decode(await bounded(response, 65536, "\u64AD\u653E\u4FE1\u606F"));
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    throw fail("\u5B98\u7F51\u6E38\u5BA2\u64AD\u653E\u4FE1\u606F\u683C\u5F0F\u65E0\u6548", "EPISODE_UNAVAILABLE", 403);
  }
  return parseGuest(payload, seriesId, vid, value);
}
__name(webPlayback, "webPlayback");
__name2(webPlayback, "webPlayback");
async function websiteEpisode(fetcher, seriesId, vid, scope, account) {
  try {
    return await webPlayback(fetcher, seriesId, vid, scope);
  } catch (error3) {
    if (!ID.test(vid) || scope.signal.aborted || error3?.code === "INVALID_INPUT") throw error3;
    const [signed, publicPage] = await Promise.allSettled([signedDetail(fetcher, seriesId, account, scope.signal), websiteDetail(fetcher, seriesId, scope.signal)]);
    if (signed.status === "fulfilled" && publicPage.status === "fulfilled") {
      const selected = signed.value.episodes.find((episode) => episode.vid === vid), preview = selected && publicPage.value.episodes.find((episode) => episode.index === selected.index);
      if (preview && /^v\d+_[A-Za-z0-9_-]{8,128}$/.test(preview.vid) && preview.vid !== vid) {
        const plan = await webPlayback(fetcher, seriesId, preview.vid, scope);
        return { ...plan, vid };
      }
    }
    throw error3;
  }
}
__name(websiteEpisode, "websiteEpisode");
__name2(websiteEpisode, "websiteEpisode");
function publicPlayback(plan, seriesId, vid) {
  const fields = ["seriesId", "vid", "source", "quality", "codec", "width", "height", "guestPlayback", "expectedDurationSeconds", "urlExpiresAt"];
  const result = Object.fromEntries(fields.filter((key) => key in plan).map((key) => [key, plan[key]]));
  return { ...result, seriesId, vid, proxyUrl: `/api/media/${seriesId}/${vid}` };
}
__name(publicPlayback, "publicPlayback");
__name2(publicPlayback, "publicPlayback");
async function getPlayback(fetcher, request, seriesId, vid, account, token = "", password = "") {
  if (!ID.test(seriesId) || !EPISODE.test(vid)) throw fail("\u5267\u96C6\u6216\u5206\u96C6\u7F16\u53F7\u65E0\u6548", "INVALID_INPUT", 400);
  const scope = abortOptions(request, 25e3);
  try {
    if (token) {
      const handed = await unpackMediaToken(token, password, account.user.id, seriesId, vid);
      const current = await identityRow(account.user.id);
      if (handed && (!current || Number(current.generation || 0) <= handed.identityGeneration)) {
        await saveMedia(account.user.id, seriesId, vid, handed);
        return handed;
      }
      throw fail("\u64AD\u653E\u5730\u5740\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u5206\u96C6", "MEDIA_TOKEN_EXPIRED", 410);
    }
    const stored = await getMedia(account.user.id, seriesId, vid);
    if (stored) {
      let variants = [];
      try {
        variants = JSON.parse(stored.variants || "[]");
      } catch {
      }
      return { ...stored.metadata, seriesId, vid, source: stored.source, url: stored.url, ...stored.content_key ? { contentKey: stored.content_key } : {}, variants: Array.isArray(variants) ? variants : [] };
    }
    const websiteScope = abortOptions({ signal: scope.signal }, 18e3);
    let website, timer;
    const official = /* @__PURE__ */ __name2(() => {
      if (!website) {
        website = websiteEpisode(fetcher, seriesId, vid, websiteScope, account);
        website.catch(() => {
        });
      }
      return website;
    }, "official");
    try {
      if (ID.test(vid)) {
        const appScope = abortOptions({ signal: scope.signal }, 12e3);
        timer = setTimeout(official, 4e3);
        try {
          const policy = (await playbackConfig(fetcher, { signal: appScope.signal })).policy;
          const plan = await appPlayback(fetcher, account.user.id, vid, policy, appScope.signal, account.background);
          await saveMedia(account.user.id, seriesId, vid, plan);
          return { ...plan, seriesId };
        } catch (error3) {
          if (scope.signal.aborted || error3?.code === "IDENTITY_MISMATCH") throw error3;
          if (error3?.code === "BUSINESS_REJECTED") {
            try {
              const value2 = await official();
              await saveMedia(account.user.id, seriesId, vid, value2);
              return value2;
            } catch (websiteError) {
              if (websiteError?.code === "LOGIN_REQUIRED" || websiteError?.code === "EPISODE_UNAVAILABLE") throw websiteError;
              throw error3;
            }
          }
        } finally {
          clearTimeout(timer);
          appScope.done();
        }
      }
      const value = await official();
      await saveMedia(account.user.id, seriesId, vid, value);
      return value;
    } finally {
      clearTimeout(timer);
      websiteScope.cancel();
      websiteScope.done();
    }
  } finally {
    scope.done();
  }
}
__name(getPlayback, "getPlayback");
__name2(getPlayback, "getPlayback");
async function playback(fetcher, request, seriesId, vid, account, password) {
  const value = await getPlayback(fetcher, request, seriesId, vid, account, "", password);
  const generation = Math.max(Number((await identityRow(account.user.id))?.generation || 0), Number(value.identityGeneration || 0));
  const mediaToken = await packMediaToken({ ...value, identityGeneration: generation }, password, account.user.id, seriesId, vid);
  return json({ ...publicPlayback(value, seriesId, vid), ...mediaToken ? { mediaToken } : {} });
}
__name(playback, "playback");
__name2(playback, "playback");
async function resolve(fetcher, request, url) {
  const raw = (url.searchParams.get("url") || "").trim();
  const direct = seriesIdFromInput(raw);
  if (direct) return json({ seriesId: direct });
  const value = publicHttpsUrl(raw, 4096);
  if (!value || !shareAllowed(value)) throw fail("\u4EC5\u652F\u6301\u7EA2\u679C\u5B98\u7F51\u6216\u5B98\u65B9\u5206\u4EAB\u94FE\u63A5", "INVALID_INPUT", 400);
  const scope = abortOptions(request);
  try {
    let target = new URL(value);
    for (let hop = 0; hop < 6; hop++) {
      const id = seriesIdFromInput(target.href);
      if (id) return json({ seriesId: id });
      if (!shareAllowed(target.href)) throw fail("\u5206\u4EAB\u94FE\u63A5\u8DF3\u8F6C\u5230\u4E0D\u53D7\u652F\u6301\u7684\u5730\u5740", "INVALID_INPUT", 400);
      const response = await fetcher(target.href, { method: "GET", redirect: "manual", headers: { "User-Agent": UA }, signal: scope.signal });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const next = response.headers.get("location");
        await response.body?.cancel().catch(() => {
        });
        if (!next || hop === 5) break;
        try {
          target = new URL(next, target);
        } catch {
          break;
        }
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel().catch(() => {
        });
        throw fail(`\u5206\u4EAB\u94FE\u63A5\u6682\u4E0D\u53EF\u7528\uFF08HTTP ${response.status}\uFF09`, "SHARE_UNAVAILABLE");
      }
      const body = new TextDecoder().decode(await bounded(response, 2 * 1024 * 1024, "\u5206\u4EAB\u9875\u9762"));
      const match2 = body.match(/video_series_id=(\d{1,30})(?!\d)/) || body.match(/"(?:video_id|series_id)"\s*:\s*"(\d{1,30})"/);
      if (match2 && ID.test(match2[1])) return json({ seriesId: match2[1] });
      break;
    }
    throw fail("\u672A\u80FD\u4ECE\u8BE5\u5206\u4EAB\u94FE\u63A5\u8BC6\u522B\u5267\u96C6\uFF0C\u8BF7\u6539\u7528\u5267\u540D\u6216\u6570\u5B57 ID", "SHARE_UNAVAILABLE", 422);
  } finally {
    scope.done();
  }
}
__name(resolve, "resolve");
__name2(resolve, "resolve");
async function cover(fetcher, request, url) {
  const value = publicHttpsUrl(url.searchParams.get("url"), 4096);
  if (!value || !imageAllowed(value)) throw fail("\u4E0D\u652F\u6301\u8BE5\u5C01\u9762\u5730\u5740", "INVALID_INPUT", 400);
  const scope = abortOptions(request);
  try {
    const response = await requestUpstream(fetcher, value, { method: "GET", headers: { "User-Agent": UA, Referer: `${SITE}/`, Accept: "image/avif,image/webp,image/*;q=0.8,*/*;q=0.5" }, signal: scope.signal }, imageAllowed);
    if (!response.ok) {
      await response.body?.cancel().catch(() => {
      });
      throw fail("\u5C01\u9762\u6682\u4E0D\u53EF\u7528", "COVER_UNAVAILABLE", 404);
    }
    const type = response.headers.get("content-type") || "";
    if (!/^image\/(?:jpeg|jpg|png|webp|avif|gif|heic|heif|x-icon|vnd\.microsoft\.icon)(?:;|$)/i.test(type)) {
      await response.body?.cancel().catch(() => {
      });
      throw fail("\u5C01\u9762\u683C\u5F0F\u4E0D\u53D7\u652F\u6301", "COVER_UNAVAILABLE", 404);
    }
    const bytes = await bounded(response, MAX_IMAGE, "\u5C01\u9762");
    return new Response(bytes, { headers: { "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } finally {
    scope.done();
  }
}
__name(cover, "cover");
__name2(cover, "cover");
function mediaType(response) {
  const type = response.headers.get("content-type") || "";
  if (type && !/^(?:video\/|application\/(?:octet-stream|mp4|vnd\.apple\.mpegurl)|binary\/octet-stream)/i.test(type) && response.status !== 304) {
    response.body?.cancel().catch(() => {
    });
    throw fail("\u7247\u6E90\u672A\u8FD4\u56DE\u89C6\u9891\u5185\u5BB9", "MEDIA_UNAVAILABLE", 502);
  }
  return type || "video/mp4";
}
__name(mediaType, "mediaType");
__name2(mediaType, "mediaType");
function rangeReply(request, data, type, seriesId, vid) {
  const headers3 = { "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes", "Content-Length": String(data.length) };
  if (new URL(request.url).searchParams.get("download") === "1") headers3["Content-Disposition"] = `attachment; filename="hongguo-${seriesId}-${vid}.mp4"`;
  const raw = request.headers.get("range");
  let start = 0, end = data.length - 1, status = 200;
  if (raw) {
    const match2 = /^bytes=(\d*)-(\d*)$/.exec(raw);
    if (!match2 || !match2[1] && !match2[2]) return new Response(null, { status: 416, headers: { ...headers3, "Content-Range": `bytes */${data.length}`, "Content-Length": "0" } });
    if (!match2[1]) {
      const suffix = Number(match2[2]);
      if (!Number.isSafeInteger(suffix) || suffix <= 0) return new Response(null, { status: 416, headers: { ...headers3, "Content-Range": `bytes */${data.length}`, "Content-Length": "0" } });
      start = Math.max(0, data.length - suffix);
    } else {
      start = Number(match2[1]);
      if (!Number.isSafeInteger(start) || start >= data.length) return new Response(null, { status: 416, headers: { ...headers3, "Content-Range": `bytes */${data.length}`, "Content-Length": "0" } });
      if (match2[2]) {
        end = Number(match2[2]);
        if (!Number.isSafeInteger(end) || end < start) return new Response(null, { status: 416, headers: { ...headers3, "Content-Range": `bytes */${data.length}`, "Content-Length": "0" } });
      }
    }
    end = Math.min(end, data.length - 1);
    status = 206;
    headers3["Content-Range"] = `bytes ${start}-${end}/${data.length}`;
    headers3["Content-Length"] = String(end - start + 1);
  }
  return new Response(request.method === "HEAD" ? null : data.subarray(start, end + 1), { status, headers: headers3 });
}
__name(rangeReply, "rangeReply");
__name2(rangeReply, "rangeReply");
async function mediaPlan(fetcher, request, seriesId, vid, account, play, scope) {
  if (!mediaAllowed(play.url)) throw fail("\u8BE5\u7247\u6E90\u6682\u4E0D\u652F\u6301\u540C\u6E90\u64AD\u653E", "INVALID_MEDIA_URL", 400);
  const upstreamHeaders = play.source === "app" ? { "User-Agent": [APP_MEDIA_UA, APP_FALLBACK_UA].includes(play.userAgent) ? play.userAgent : APP_MEDIA_UA } : { "User-Agent": UA, Referer: `${SITE}/` };
  for (const key of ["range", "if-range", "if-none-match", "if-modified-since"]) {
    const value = request.headers.get(key);
    if (value && value.length < 512 && !(play.contentKey && key !== "range" || play.contentKey && key === "range" && request.method !== "HEAD")) upstreamHeaders[key] = value;
  }
  try {
    if (play.contentKey && request.method !== "HEAD") {
      const key = decryptCacheKey(account.user.id, seriesId, vid, play.url, play.contentKey);
      const hit = decrypted.get(key);
      if (hit && hit.expires > Date.now()) return rangeReply(request, hit.data, hit.type, seriesId, vid);
      if (decryptPending.has(key)) {
        const value = await decryptPending.get(key);
        return rangeReply(request, value.data, value.type, seriesId, vid);
      }
      const task = (async () => {
        const response2 = await requestUpstream(fetcher, play.url, { method: "GET", headers: upstreamHeaders, signal: scope.signal }, mediaAllowed);
        if (!response2.ok) {
          await response2.body?.cancel().catch(() => {
          });
          throw fail(`\u7247\u6E90\u6682\u4E0D\u53EF\u7528\uFF08HTTP ${response2.status}\uFF09`, "MEDIA_UNAVAILABLE", response2.status === 404 ? 404 : 502);
        }
        const type2 = mediaType(response2);
        if (/mpegurl/i.test(type2)) {
          await response2.body?.cancel().catch(() => {
          });
          throw fail("\u8BE5\u52A0\u5BC6\u64AD\u653E\u5217\u8868\u6682\u4E0D\u652F\u6301\u7F51\u9875\u89E3\u5BC6", "CENC_UNSUPPORTED", 502);
        }
        if (response2.status === 206) {
          await response2.body?.cancel().catch(() => {
          });
          throw fail("\u52A0\u5BC6\u7247\u6E90\u672A\u8FD4\u56DE\u5B8C\u6574\u6587\u4EF6\uFF0C\u6682\u4E0D\u80FD\u5728\u7F51\u9875\u89E3\u5BC6", "MEDIA_UNAVAILABLE", 502);
        }
        const bytes = await bounded(response2, MAX_CENC_FILE, "\u7F51\u9875\u52A0\u5BC6\u7247\u6E90\uFF08\u4E0A\u9650 48 MB\uFF09", "MEDIA_UNAVAILABLE");
        const data = await decryptCenc(bytes, play.contentKey);
        const entry = { data, type: /octet-stream|application\/mp4/i.test(type2) ? "video/mp4" : type2, expires: Date.now() + 6e4 };
        let total = [...decrypted.values()].reduce((sum, item) => sum + item.data.length, 0);
        while (decrypted.size && (decrypted.size >= 2 || total + data.length > MAX_CENC_FILE)) {
          const oldest = decrypted.keys().next().value;
          total -= decrypted.get(oldest).data.length;
          decrypted.delete(oldest);
        }
        decrypted.set(key, entry);
        return entry;
      })();
      decryptPending.set(key, task);
      try {
        const value = await task;
        return rangeReply(request, value.data, value.type, seriesId, vid);
      } finally {
        if (decryptPending.get(key) === task) decryptPending.delete(key);
      }
    }
    const response = await requestUpstream(fetcher, play.url, { method: request.method, headers: upstreamHeaders, signal: scope.signal }, mediaAllowed);
    if (!response.ok && response.status !== 304) {
      await response.body?.cancel().catch(() => {
      });
      throw fail(`\u7247\u6E90\u6682\u4E0D\u53EF\u7528\uFF08HTTP ${response.status}\uFF09`, "MEDIA_UNAVAILABLE", response.status === 404 ? 404 : 502);
    }
    const type = mediaType(response);
    const output = new Headers({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
    for (const key of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
      if (play.contentKey && ["etag", "last-modified"].includes(key)) continue;
      const value = response.headers.get(key);
      if (value) output.set(key, value);
    }
    if (!output.has("content-type") && type) output.set("Content-Type", type);
    if (/octet-stream|application\/mp4/i.test(output.get("content-type") || "")) output.set("Content-Type", "video/mp4");
    if (new URL(request.url).searchParams.get("download") === "1") output.set("Content-Disposition", `attachment; filename="hongguo-${seriesId}-${vid}.mp4"`);
    return new Response(request.method === "HEAD" ? null : response.body, { status: response.status, headers: output });
  } finally {
  }
}
__name(mediaPlan, "mediaPlan");
__name2(mediaPlan, "mediaPlan");
async function media(fetcher, request, seriesId, vid, account, password) {
  const token = new URL(request.url).searchParams.get("token") || "";
  const plan = await getPlayback(fetcher, request, seriesId, vid, account, token, password);
  const scope = abortOptions(request, 35e3);
  try {
    const candidates = [plan, ...Array.isArray(plan.variants) ? plan.variants : []].filter((item) => item && mediaAllowed(item.url));
    const seen = /* @__PURE__ */ new Set();
    let failure;
    for (const candidate of candidates) {
      const key = `${candidate.url}:${candidate.contentKey || ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      try {
        return await mediaPlan(fetcher, request, seriesId, vid, account, candidate, scope);
      } catch (error3) {
        if (scope.signal.aborted) throw error3;
        if (["MEDIA_UNAVAILABLE", "INVALID_UPSTREAM", "UPSTREAM_REDIRECT", "CENC_INVALID", "CENC_UNSUPPORTED"].includes(error3?.code)) failure = error3;
        else if (error3 instanceof TypeError || ["ECONNRESET", "ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "EHOSTUNREACH", "ENETUNREACH", "ETIMEDOUT", "ERR_NETWORK"].includes(error3?.code)) failure = fail("\u7247\u6E90\u8FDE\u63A5\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u6216\u5207\u6362\u5206\u96C6", "MEDIA_UNAVAILABLE", 502);
        else throw error3;
      }
      if (seen.size >= 4) break;
    }
    throw failure || fail("\u8BE5\u7247\u6E90\u6682\u4E0D\u652F\u6301\u540C\u6E90\u64AD\u653E", "INVALID_MEDIA_URL", 400);
  } finally {
    scope.done();
  }
}
__name(media, "media");
__name2(media, "media");
async function handleApi(request, options = {}) {
  const fetcher = options.fetch || globalThis.fetch;
  try {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "");
    if (/^\/api\/(auth|account|admin)(?:\/|$)/.test(path)) return await handleAccountApi(request, options);
    const account = await contentAccount(request, options);
    if (typeof options.waitUntil === "function") account.background = options.waitUntil;
    if (path === "/api/playback/config" && ["GET", "POST"].includes(request.method)) {
      if (request.method === "POST" && !sameOrigin(request)) throw fail("\u8BF7\u6C42\u6765\u6E90\u4E0D\u53D7\u652F\u6301", "ORIGIN_DENIED", 403);
      const result = await playbackConfig(fetcher, { manual: request.method === "POST", stale: request.method === "GET", signal: request.signal });
      return json({ ...result.status, policy: result.policy });
    }
    if (path === "/api/playback/identity" && ["GET", "DELETE"].includes(request.method)) {
      if (request.method === "DELETE" && !sameOrigin(request)) throw fail("\u8BF7\u6C42\u6765\u6E90\u4E0D\u53D7\u652F\u6301", "ORIGIN_DENIED", 403);
      if (request.method === "GET") return json(await identityStatus(account.user.id));
      const result = await resetIdentity(account.user.id);
      clearPlaybackRotation(account.user.id);
      clearDecrypted(account.user.id);
      for (const key of cache.keys()) if (key.startsWith(`appdetail:${account.user.id}:`) || key.startsWith(`search:${account.user.id}:`)) cache.delete(key);
      return json(result);
    }
    if (!["GET", "HEAD"].includes(request.method)) return json({ error: "\u4E0D\u652F\u6301\u8BE5\u8BF7\u6C42\u65B9\u5F0F" }, 405);
    if (path === "/api/catalog") return await catalog(fetcher, request, url);
    if (path === "/api/search") return await search(fetcher, request, url, account, accessPassword(options));
    if (path === "/api/resolve") return await resolve(fetcher, request, url);
    if (path === "/api/cover") return await cover(fetcher, request, url);
    const detailMatch = /^\/api\/detail\/([^/]+)$/.exec(path);
    if (detailMatch) return await detail(fetcher, request, detailMatch[1], account);
    const playbackMatch = /^\/api\/playback\/([^/]+)\/([^/]+)$/.exec(path);
    if (playbackMatch) return await playback(fetcher, request, playbackMatch[1], playbackMatch[2], account, accessPassword(options));
    const mediaMatch = /^\/api\/media\/([^/]+)\/([^/]+)$/.exec(path);
    if (mediaMatch) return await media(fetcher, request, mediaMatch[1], mediaMatch[2], account, accessPassword(options));
    return json({ error: "\u63A5\u53E3\u4E0D\u5B58\u5728" }, 404);
  } catch (error3) {
    return errorReply(error3);
  }
}
__name(handleApi, "handleApi");
__name2(handleApi, "handleApi");
async function onRequestGet(context2) {
  return handleApi(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestGet, "onRequestGet");
__name2(onRequestGet, "onRequestGet");
async function onRequestPost(context2) {
  return handleAccountApi(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestPost, "onRequestPost");
__name2(onRequestPost, "onRequestPost");
async function onRequestOptions(context2) {
  return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" } });
}
__name(onRequestOptions, "onRequestOptions");
__name2(onRequestOptions, "onRequestOptions");
async function onRequestPost2(context2) {
  return handleAccountApi(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestPost2, "onRequestPost2");
__name2(onRequestPost2, "onRequestPost");
async function onRequestGet2(context2) {
  return handleAccountApi(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestGet2, "onRequestGet2");
__name2(onRequestGet2, "onRequestGet");
async function onRequestGet3(context2) {
  return handleAccountApi(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestGet3, "onRequestGet3");
__name2(onRequestGet3, "onRequestGet");
var SITE2 = "https://hongguoduanju.com";
var UA2 = "Mozilla/5.0 (Linux; Android 10; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36";
var CATEGORIES2 = ["real-drama", "comic-drama", "ai-drama"];
var BOARDS2 = ["hot-drama", "hot-real-drama", "hot-comic-drama", "hot-ai-drama"];
var ID2 = /^[1-9]\d{0,29}$/;
var EPISODE2 = /^[1-9]\d{0,29}$/;
function fail2(message, code, status = 502) {
  const err = new Error(message);
  err.code = code;
  err.status = status;
  return err;
}
__name(fail2, "fail2");
__name2(fail2, "fail");
function publicHttpsUrl2(url, maxLen = 4096) {
  if (typeof url !== "string" || url.length > maxLen) return "";
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}
__name(publicHttpsUrl2, "publicHttpsUrl2");
__name2(publicHttpsUrl2, "publicHttpsUrl");
function mediaAllowed2(url) {
  if (!publicHttpsUrl2(url)) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return ["hongguoduanju.com", "fqnovelpic.com", "qznovelpic.com", "byteimg.com", "fqnovel.com", "snssdk.com", "vip.12655.com"].some((d) => host === d || host.endsWith("." + d));
  } catch {
    return false;
  }
}
__name(mediaAllowed2, "mediaAllowed2");
__name2(mediaAllowed2, "mediaAllowed");
function imageAllowed2(url) {
  return mediaAllowed2(url);
}
__name(imageAllowed2, "imageAllowed2");
__name2(imageAllowed2, "imageAllowed");
function shareAllowed2(url) {
  if (!publicHttpsUrl2(url)) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return ["hongguoduanju.com", "novelquickapp.com", "changdunovel.com", "fqnovel.com", "snssdk.com"].some((d) => host === d || host.endsWith("." + d));
  } catch {
    return false;
  }
}
__name(shareAllowed2, "shareAllowed2");
__name2(shareAllowed2, "shareAllowed");
function parseCatalog2(html, { category, page: page3, genre }) {
  const items = [];
  const genreMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (genreMatch) {
    try {
      const data = JSON.parse(genreMatch[1]);
      const genres = data.props?.pageProps?.genres?.map((g) => ({ slug: g.slug, label: g.name })) || [];
      return { items, genres, total: data.props?.pageProps?.total || 0, page: page3, totalPages: data.props?.pageProps?.totalPages || 1 };
    } catch {
    }
  }
  const listMatch = html.match(/class="poster-grid"[\s\S]*?<\/div>\s*<\/div>/);
  if (listMatch) {
    const linkRegex = /<a[^>]+href="\/player\/(\d+)"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"[\s\S]*?<strong>([^<]+)<\/strong>/g;
    let match2;
    while ((match2 = linkRegex.exec(listMatch[0])) !== null) {
      items.push({ seriesId: match2[1], coverUrl: match2[2], title: match2[3].replace(/&amp;/g, "&"), episodeCount: 0, tags: [], heat: "" });
    }
  }
  return { items, genres: [], total: 0, page: page3, totalPages: 1 };
}
__name(parseCatalog2, "parseCatalog2");
__name2(parseCatalog2, "parseCatalog");
function parseRanking2(html, { category, page: page3 }) {
  const items = [];
  const listMatch = html.match(/class="poster-grid"[\s\S]*?<\/div>\s*<\/div>/);
  if (listMatch) {
    const linkRegex = /<a[^>]+href="\/player\/(\d+)"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"[\s\S]*?<strong>([^<]+)<\/strong>/g;
    let match2;
    let rank = 1;
    while ((match2 = linkRegex.exec(listMatch[0])) !== null) {
      items.push({ seriesId: match2[1], coverUrl: match2[2], title: match2[3].replace(/&amp;/g, "&"), episodeCount: 0, tags: [], heat: "", rank: rank++ });
    }
  }
  return { items, total: items.length, page: page3, totalPages: 1 };
}
__name(parseRanking2, "parseRanking2");
__name2(parseRanking2, "parseRanking");
function parseSearchPayload2(payload, { page: page3, requireExplicitEmpty }) {
  const items = [];
  if (payload?.data?.list) {
    for (const item of payload.data.list) {
      items.push({
        seriesId: String(item.series_id || item.video_series_id || ""),
        coverUrl: item.cover_url || item.cover || "",
        title: item.title || item.name || "",
        episodeCount: item.episode_count || item.total_episode || 0,
        tags: item.tags || [],
        heat: item.heat || item.play_count || ""
      });
    }
  }
  return { items, cursor: payload.data?.cursor || "", hasMore: !!payload.data?.has_more, total: payload.data?.total || 0, page: page3 };
}
__name(parseSearchPayload2, "parseSearchPayload2");
__name2(parseSearchPayload2, "parseSearchPayload");
function parseSearchHtml2(html, { keyword, page: page3 }) {
  const items = [];
  const listMatch = html.match(/class="poster-grid"[\s\S]*?<\/div>\s*<\/div>/);
  if (listMatch) {
    const linkRegex = /<a[^>]+href="\/player\/(\d+)"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"[\s\S]*?<strong>([^<]+)<\/strong>/g;
    let match2;
    while ((match2 = linkRegex.exec(listMatch[0])) !== null) {
      items.push({ seriesId: match2[1], coverUrl: match2[2], title: match2[3].replace(/&amp;/g, "&"), episodeCount: 0, tags: [], heat: "" });
    }
  }
  return { items, cursor: "", hasMore: items.length > 0, total: items.length, page: page3 };
}
__name(parseSearchHtml2, "parseSearchHtml2");
__name2(parseSearchHtml2, "parseSearchHtml");
function parseDetail2(html, seriesId) {
  const episodes = [];
  const epMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (epMatch) {
    try {
      const data = JSON.parse(epMatch[1]);
      const epList = data.props?.pageProps?.episodeList || data.props?.pageProps?.episodes || [];
      for (const ep of epList) {
        episodes.push({ vid: String(ep.video_id || ep.vid || ""), index: ep.index || ep.episode_index || 0, title: ep.title || `\u7B2C ${ep.index || 0} \u96C6` });
      }
      return {
        seriesId,
        title: data.props?.pageProps?.title || data.props?.pageProps?.seriesInfo?.title || "\u672A\u547D\u540D\u77ED\u5267",
        coverUrl: data.props?.pageProps?.cover_url || data.props?.pageProps?.seriesInfo?.cover_url || "",
        episodeCount: data.props?.pageProps?.total_episode || episodes.length,
        episodeLabel: data.props?.pageProps?.episode_label || "",
        tags: data.props?.pageProps?.tags || [],
        description: data.props?.pageProps?.description || data.props?.pageProps?.seriesInfo?.description || "",
        sourceUrl: data.props?.pageProps?.sourceUrl || `https://hongguoduanju.com/detail?series_id=${seriesId}`,
        episodes,
        previewOnly: !data.props?.pageProps?.isComplete
      };
    } catch {
    }
  }
  const titleMatch = html.match(/<title>([^<]+)<\/title>/);
  const coverMatch = html.match(/<meta property="og:image" content="([^"]+)"/);
  const descMatch = html.match(/<meta name="description" content="([^"]+)"/);
  return {
    seriesId,
    title: titleMatch ? titleMatch[1].replace(" - \u7EA2\u679C\u77ED\u5267", "") : "\u672A\u547D\u540D\u77ED\u5267",
    coverUrl: coverMatch ? coverMatch[1] : "",
    episodeCount: 0,
    tags: [],
    description: descMatch ? descMatch[1] : "",
    sourceUrl: `https://hongguoduanju.com/detail?series_id=${seriesId}`,
    episodes: [],
    previewOnly: true
  };
}
__name(parseDetail2, "parseDetail2");
__name2(parseDetail2, "parseDetail");
function parsePlayback2(html, seriesId, vid) {
  const urlMatch = html.match(/<video[^>]+src="([^"]+)"/) || html.match(/src:\s*["']([^"']+)["']/);
  const url = urlMatch ? urlMatch[1] : "";
  return { seriesId, vid, url, guestPlayback: !url, quality: "1080p", codec: "h264", width: 1920, height: 1080, expectedDurationSeconds: 0, urlExpiresAt: Date.now() + 36e5 };
}
__name(parsePlayback2, "parsePlayback2");
__name2(parsePlayback2, "parsePlayback");
function parseGuest2(payload, seriesId, vid, fallback) {
  return { ...fallback, url: payload.url || fallback.url, guestPlayback: true };
}
__name(parseGuest2, "parseGuest2");
__name2(parseGuest2, "parseGuest");
function seriesIdFromInput2(input) {
  const value = String(input || "").trim();
  if (ID2.test(value)) return value;
  try {
    const url = new URL(value);
    const direct = url.searchParams.get("video_series_id") || url.searchParams.get("series_id");
    if (ID2.test(direct || "")) return direct;
    const player = url.pathname.match(/^\/player\/([1-9]\d{0,29})(?:\/|$)/);
    if (player) return player[1];
  } catch {
  }
  return "";
}
__name(seriesIdFromInput2, "seriesIdFromInput2");
__name2(seriesIdFromInput2, "seriesIdFromInput");
function getAccessPassword2(options) {
  if (typeof options?.accessPassword === "string") return options.accessPassword;
  if (options?.env?.ACCESS_PASSWORD) return options.env.ACCESS_PASSWORD;
  if (typeof globalThis.ACCESS_PASSWORD === "string") return globalThis.ACCESS_PASSWORD;
  return "";
}
__name(getAccessPassword2, "getAccessPassword2");
__name2(getAccessPassword2, "getAccessPassword");
var ACCESS_PASSWORD2 = getAccessPassword2({});
function accessPassword2(options) {
  return getAccessPassword2(options);
}
__name(accessPassword2, "accessPassword2");
__name2(accessPassword2, "accessPassword");
function sameOrigin2(request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const url = new URL(request.url);
    return origin === `${url.protocol}//${url.host}`;
  } catch {
    return false;
  }
}
__name(sameOrigin2, "sameOrigin2");
__name2(sameOrigin2, "sameOrigin");
async function contentAccount2(request, options) {
  const password = accessPassword2(options);
  if (!password) throw new Error("\u8BBF\u95EE\u5BC6\u7801\u672A\u914D\u7F6E");
  return { user: { id: "web-user", password }, background: options.waitUntil };
}
__name(contentAccount2, "contentAccount2");
__name2(contentAccount2, "contentAccount");
async function handleAccountApi2(request, options) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "");
  const password = accessPassword2(options);
  if (path === "/api/auth/login" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const inputPassword = body.password || "";
    if (inputPassword === password) {
      return new Response(JSON.stringify({ user: { id: "web-user" } }), {
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
      });
    }
    return new Response(JSON.stringify({ error: "\u5BC6\u7801\u9519\u8BEF", code: "INVALID_PASSWORD" }), { status: 401, headers: { "Content-Type": "application/json" } });
  }
  if (path === "/api/auth/logout" && request.method === "POST") {
    return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  if (path === "/api/auth/status" && request.method === "GET") {
    return new Response(JSON.stringify({ configured: true }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  if (path === "/api/auth/session" && request.method === "GET") {
    return new Response(JSON.stringify({ user: { id: "web-user" } }), { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }
  return new Response(JSON.stringify({ error: "\u63A5\u53E3\u4E0D\u5B58\u5728" }), { status: 404, headers: { "Content-Type": "application/json" } });
}
__name(handleAccountApi2, "handleAccountApi2");
__name2(handleAccountApi2, "handleAccountApi");
var DEFAULT_POLICY2 = {
  cenc: false,
  hls: true,
  dash: false,
  proxy: true,
  maxQuality: "1080p",
  fallbackUa: "com.hongguo.android/1.0"
};
var configCache2 = { policy: DEFAULT_POLICY2, status: { changed: false, fetchedAt: 0 }, expires: 0 };
async function playbackConfig2(fetcher, options = {}) {
  const { manual = false, stale = false, signal } = options;
  const now = Date.now();
  if (!manual && !stale && configCache2.expires > now) {
    return configCache2;
  }
  try {
    const response = await fetcher(`${globalThis.SITE || "https://hongguoduanju.com"}/api/playback/config`, {
      method: "GET",
      headers: { "User-Agent": globalThis.UA || "Mozilla/5.0", Accept: "application/json" },
      signal
    });
    if (response.ok) {
      const data = await response.json();
      const policy = data.policy || DEFAULT_POLICY2;
      const changed = JSON.stringify(policy) !== JSON.stringify(configCache2.policy);
      configCache2 = { policy, status: { changed, fetchedAt: now }, expires: now + 3e5 };
    }
  } catch {
  }
  return configCache2;
}
__name(playbackConfig2, "playbackConfig2");
__name2(playbackConfig2, "playbackConfig");
var APP_FALLBACK_UA2 = "com.hongguo.android/1.0";
var APP_MEDIA_UA2 = "ExoPlayerDemo/1.0 (Linux; Android 10)";
var identityCache2 = /* @__PURE__ */ new Map();
async function getAppIdentity2(fetcher, userId, signal, background) {
  const cached3 = identityCache2.get(userId);
  if (cached3 && cached3.expires > Date.now()) return cached3;
  try {
    const response = await fetcher(`${globalThis.SITE || "https://hongguoduanju.com"}/api/app/identity`, {
      method: "POST",
      headers: { "User-Agent": APP_FALLBACK_UA2, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ user_id: userId }),
      signal
    });
    if (response.ok) {
      const data = await response.json();
      const identity = { userId: data.user_id, token: data.token, generation: data.generation || 1 };
      identityCache2.set(userId, { ...identity, expires: Date.now() + 36e5 });
      return identity;
    }
  } catch {
  }
  return { userId, token: "anonymous", generation: 1 };
}
__name(getAppIdentity2, "getAppIdentity2");
__name2(getAppIdentity2, "getAppIdentity");
async function appDetail2(fetcher, identity, seriesId, policy, signal) {
  const response = await fetcher(`${globalThis.SITE || "https://hongguoduanju.com"}/api/app/detail`, {
    method: "POST",
    headers: { "User-Agent": APP_FALLBACK_UA2, "Content-Type": "application/json", Accept: "application/json", "X-App-Token": identity.token },
    body: JSON.stringify({ series_id: seriesId, policy }),
    signal
  });
  if (!response.ok) {
    const err = new Error("App\u8BE6\u60C5\u83B7\u53D6\u5931\u8D25");
    err.code = response.status === 403 ? "BUSINESS_REJECTED" : "APP_EMPTY_RESPONSE";
    throw err;
  }
  return response.json();
}
__name(appDetail2, "appDetail2");
__name2(appDetail2, "appDetail");
async function appPlayback2(fetcher, userId, vid, policy, signal, background) {
  const identity = await getAppIdentity2(fetcher, userId, signal, background);
  const response = await fetcher(`${globalThis.SITE || "https://hongguoduanju.com"}/api/app/playback`, {
    method: "POST",
    headers: { "User-Agent": APP_MEDIA_UA2, "Content-Type": "application/json", Accept: "application/json", "X-App-Token": identity.token },
    body: JSON.stringify({ video_id: vid, policy }),
    signal
  });
  if (!response.ok) {
    const err = new Error("App\u64AD\u653E\u83B7\u53D6\u5931\u8D25");
    err.code = response.status === 403 ? "BUSINESS_REJECTED" : "APP_EMPTY_RESPONSE";
    throw err;
  }
  const data = await response.json();
  return { ...data, identityGeneration: identity.generation };
}
__name(appPlayback2, "appPlayback2");
__name2(appPlayback2, "appPlayback");
function clearPlaybackRotation2(userId) {
  identityCache2.delete(userId);
}
__name(clearPlaybackRotation2, "clearPlaybackRotation2");
__name2(clearPlaybackRotation2, "clearPlaybackRotation");
function searchCursor2(token, keyword, page3) {
  return `${token}:${keyword}:${page3}`;
}
__name(searchCursor2, "searchCursor2");
__name2(searchCursor2, "searchCursor");
function packSearchCursor2(cursor, keyword, page3, identity, generation, password, userId) {
  if (!cursor) return { cursor: "", identity, generation };
  return { cursor: `${cursor}:${identity.userId}:${generation}`, identity, generation };
}
__name(packSearchCursor2, "packSearchCursor2");
__name2(packSearchCursor2, "packSearchCursor");
async function unpackSearchCursor2(packed, keyword, page3, password, userId) {
  if (!packed) return null;
  try {
    const parts = packed.split(":");
    if (parts.length < 4) return null;
    const [cursor, ...rest] = parts;
    const identityUserId = rest[rest.length - 2];
    const generation = parseInt(rest[rest.length - 1], 10);
    if (identityUserId !== userId) return null;
    return { cursor, identity: { userId: identityUserId }, generation };
  } catch {
    return null;
  }
}
__name(unpackSearchCursor2, "unpackSearchCursor2");
__name2(unpackSearchCursor2, "unpackSearchCursor");
async function appSearch2(fetcher, identity, keyword, page3, cursor, signal) {
  const response = await fetcher(`${globalThis.SITE || "https://hongguoduanju.com"}/api/app/search`, {
    method: "POST",
    headers: { "User-Agent": "com.hongguo.android/1.0", "Content-Type": "application/json", Accept: "application/json", "X-App-Token": identity.token },
    body: JSON.stringify({ query: keyword, page: page3, cursor }),
    signal
  });
  if (!response.ok) {
    const err = new Error("App\u641C\u7D22\u5931\u8D25");
    err.code = response.status === 403 ? "BUSINESS_REJECTED" : "APP_EMPTY_RESPONSE";
    throw err;
  }
  return response.json();
}
__name(appSearch2, "appSearch2");
__name2(appSearch2, "appSearch");
var memoryStore2 = /* @__PURE__ */ new Map();
async function getMedia2(env22, userId, seriesId, vid) {
  const key = `media:${userId}:${seriesId}:${vid}`;
  if (env22?.PLAYBACK_STORE) {
    const val = await env22.PLAYBACK_STORE.get(key, "json");
    if (val) return val;
  }
  return memoryStore2.get(key) || null;
}
__name(getMedia2, "getMedia2");
__name2(getMedia2, "getMedia");
async function saveMedia2(env22, userId, seriesId, vid, data) {
  const key = `media:${userId}:${seriesId}:${vid}`;
  const value = { ...data, seriesId, vid, savedAt: Date.now() };
  if (env22?.PLAYBACK_STORE) {
    await env22.PLAYBACK_STORE.put(key, JSON.stringify(value), { expirationTtl: 86400 });
  } else {
    memoryStore2.set(key, value);
  }
  return value;
}
__name(saveMedia2, "saveMedia2");
__name2(saveMedia2, "saveMedia");
async function identityRow2(env22, userId) {
  const key = `identity:${userId}`;
  if (env22?.PLAYBACK_STORE) {
    const val = await env22.PLAYBACK_STORE.get(key, "json");
    if (val) return val;
  }
  return memoryStore2.get(key) || null;
}
__name(identityRow2, "identityRow2");
__name2(identityRow2, "identityRow");
async function identityStatus2(env22, userId) {
  const row = await identityRow2(env22, userId);
  return row ? { generation: row.generation || 1, updatedAt: row.updatedAt || Date.now() } : { generation: 1 };
}
__name(identityStatus2, "identityStatus2");
__name2(identityStatus2, "identityStatus");
async function resetIdentity2(env22, userId) {
  const key = `identity:${userId}`;
  if (env22?.PLAYBACK_STORE) {
    await env22.PLAYBACK_STORE.delete(key);
  }
  memoryStore2.delete(key);
  return { ok: true };
}
__name(resetIdentity2, "resetIdentity2");
__name2(resetIdentity2, "resetIdentity");
var encoder2 = new TextEncoder();
async function getKey2(password, salt) {
  const keyMaterial = await crypto.subtle.importKey("raw", encoder2.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 1e5, hash: "SHA-256" }, keyMaterial, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
__name(getKey2, "getKey2");
__name2(getKey2, "getKey");
async function packMediaToken2(data, password, userId, seriesId, vid) {
  if (!password) return "";
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await getKey2(password, salt);
  const plaintext = encoder2.encode(JSON.stringify({ ...data, userId, seriesId, vid, t: Date.now() }));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
  const combined = new Uint8Array(salt.length + iv.length + ciphertext.byteLength);
  combined.set(salt, 0);
  combined.set(iv, salt.length);
  combined.set(new Uint8Array(ciphertext), salt.length + iv.length);
  return btoa(String.fromCharCode(...combined));
}
__name(packMediaToken2, "packMediaToken2");
__name2(packMediaToken2, "packMediaToken");
async function unpackMediaToken2(token, password, userId, seriesId, vid) {
  if (!token || !password) return null;
  try {
    const combined = new Uint8Array(atob(token).split("").map((c) => c.charCodeAt(0)));
    const salt = combined.slice(0, 16);
    const iv = combined.slice(16, 28);
    const ciphertext = combined.slice(28);
    const key = await getKey2(password, salt);
    const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
    const data = JSON.parse(new TextDecoder().decode(plaintext));
    if (data.userId !== userId || data.seriesId !== seriesId || data.vid !== vid) return null;
    if (Date.now() - data.t > 864e5) return null;
    return data;
  } catch {
    return null;
  }
}
__name(unpackMediaToken2, "unpackMediaToken2");
__name2(unpackMediaToken2, "unpackMediaToken");
var MAX_CENC_FILE2 = 48 * 1024 * 1024;
async function decryptCenc2(data, contentKey) {
  if (!contentKey || data.byteLength < 32) return data;
  try {
    const key = new Uint8Array(atob(contentKey).split("").map((c) => c.charCodeAt(0)));
    if (key.length !== 16 && key.length !== 32) return data;
    const iv = data.slice(0, 16);
    const ciphertext = data.slice(16);
    const cryptoKey = await crypto.subtle.importKey("raw", key, "AES-CTR", false, ["decrypt"]);
    const decrypted3 = await crypto.subtle.decrypt({ name: "AES-CTR", counter: iv, length: 64 }, cryptoKey, ciphertext);
    return new Uint8Array(decrypted3);
  } catch {
    return data;
  }
}
__name(decryptCenc2, "decryptCenc2");
__name2(decryptCenc2, "decryptCenc");
var cache2 = /* @__PURE__ */ new Map();
var pending2 = /* @__PURE__ */ new Map();
var CACHE_TTL2 = 6e4;
var PAGE_TIMEOUT2 = 11e3;
var MAX_JSON2 = 256 * 1024;
var MAX_PAGE2 = 8 * 1024 * 1024;
var MAX_IMAGE2 = 8 * 1024 * 1024;
var headers2 = { "User-Agent": UA2, "Accept-Language": "zh-CN,zh;q=0.9", Referer: `${SITE2}/` };
var decrypted2 = /* @__PURE__ */ new Map();
var decryptPending2 = /* @__PURE__ */ new Map();
var decryptCacheKey2 = /* @__PURE__ */ __name2((userId, seriesId, vid, url, contentKey) => `${userId}:${seriesId}:${vid}:${url}:${contentKey || ""}`, "decryptCacheKey");
function clearDecrypted2(userId) {
  for (const key of decrypted2.keys()) if (key.startsWith(`${userId}:`)) decrypted2.delete(key);
  for (const key of decryptPending2.keys()) if (key.startsWith(`${userId}:`)) decryptPending2.delete(key);
}
__name(clearDecrypted2, "clearDecrypted2");
__name2(clearDecrypted2, "clearDecrypted");
function json2(value, status = 200, cacheControl = "no-store") {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cacheControl, "X-Content-Type-Options": "nosniff" }
  });
}
__name(json2, "json2");
__name2(json2, "json");
function errorReply2(error3) {
  const timeout = error3?.name === "AbortError" || /timeout|aborted/i.test(error3?.message || "");
  const transport = error3 instanceof TypeError || ["ECONNRESET", "ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "EHOSTUNREACH", "ENETUNREACH", "ETIMEDOUT", "ERR_NETWORK"].includes(error3?.code || error3?.cause?.code) || /fetch failed|network error|socket hang up/i.test(error3?.message || "");
  return json2({ error: timeout ? "\u7EA2\u679C\u5B98\u7F51\u8FDE\u63A5\u8D85\u65F6\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002" : transport ? "\u7EA2\u679C\u4E0A\u6E38\u8FDE\u63A5\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002" : error3?.message || "\u7EA2\u679C\u5B98\u7F51\u6682\u65F6\u65E0\u6CD5\u8BBF\u95EE\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002", code: timeout ? "UPSTREAM_TIMEOUT" : transport ? "UPSTREAM_NETWORK" : error3?.code || "UPSTREAM_ERROR", ...error3?.reason ? { reason: error3.reason } : {} }, timeout ? 504 : error3?.status || 502);
}
__name(errorReply2, "errorReply2");
__name2(errorReply2, "errorReply");
async function bounded2(response, max, label, code = "SOURCE_INVALID") {
  const advertised = Number(response.headers.get("content-length"));
  if (Number.isFinite(advertised) && advertised > max) {
    await response.body?.cancel().catch(() => {
    });
    throw fail2(`${label}\u8D85\u8FC7\u5927\u5C0F\u9650\u5236`, code);
  }
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > max) {
        await reader.cancel().catch(() => {
        });
        throw fail2(`${label}\u8D85\u8FC7\u5927\u5C0F\u9650\u5236`, code);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}
__name(bounded2, "bounded2");
__name2(bounded2, "bounded");
var officialPage2 = /* @__PURE__ */ __name2((value) => {
  try {
    const url = new URL(value);
    return publicHttpsUrl2(value) && ["hongguoduanju.com", "www.hongguoduanju.com"].includes(url.hostname);
  } catch {
    return false;
  }
}, "officialPage");
async function requestUpstream2(fetcher, input, options = {}, validator = officialPage2) {
  const start = typeof input === "string" ? input : input.url;
  const initial = new URL(start);
  if (!validator(initial.href)) throw fail2("\u4E0D\u652F\u6301\u8BE5\u4E0A\u6E38\u5730\u5740", "INVALID_UPSTREAM", 400);
  let target = initial;
  for (let hop = 0; hop < 4; hop++) {
    if (!validator(target.href)) throw fail2("\u4E0A\u6E38\u8DF3\u8F6C\u5730\u5740\u4E0D\u53D7\u652F\u6301", "INVALID_UPSTREAM", 400);
    const response = await fetcher(target.href, { ...options, redirect: "manual" });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get("location");
    if (!location || hop === 3 || options.method === "POST") {
      await response.body?.cancel().catch(() => {
      });
      throw fail2("\u4E0A\u6E38\u8DF3\u8F6C\u6B21\u6570\u8FC7\u591A\u6216\u4E0D\u53D7\u652F\u6301", "UPSTREAM_REDIRECT");
    }
    await response.body?.cancel().catch(() => {
    });
    try {
      target = new URL(location, target);
    } catch {
      throw fail2("\u4E0A\u6E38\u8DF3\u8F6C\u5730\u5740\u65E0\u6548", "UPSTREAM_REDIRECT");
    }
    if (!validator(target.href)) throw fail2("\u4E0A\u6E38\u8DF3\u8F6C\u5730\u5740\u4E0D\u53D7\u652F\u6301", "INVALID_UPSTREAM", 400);
  }
  throw fail2("\u4E0A\u6E38\u8DF3\u8F6C\u6B21\u6570\u8FC7\u591A", "UPSTREAM_REDIRECT");
}
__name(requestUpstream2, "requestUpstream2");
__name2(requestUpstream2, "requestUpstream");
async function page2(fetcher, url, signal, accept = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8") {
  const response = await requestUpstream2(fetcher, url, { method: "GET", headers: { ...headers2, Accept: accept }, signal });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {
    });
    throw fail2(`\u7EA2\u679C\u5B98\u7F51\u6682\u65F6\u65E0\u6CD5\u8BBF\u95EE\uFF08HTTP ${response.status}\uFF09`, "UPSTREAM_HTTP", response.status === 404 ? 404 : 502);
  }
  return new TextDecoder().decode(await bounded2(response, MAX_PAGE2, "\u5B98\u7F51\u9875\u9762"));
}
__name(page2, "page2");
__name2(page2, "page");
async function cached2(key, action) {
  const entry = cache2.get(key);
  if (entry && entry.expires > Date.now()) return entry.value;
  if (pending2.has(key)) return pending2.get(key);
  const task = Promise.resolve().then(action).then((value) => {
    cache2.set(key, { value, expires: Date.now() + CACHE_TTL2 });
    if (cache2.size > 80) cache2.delete(cache2.keys().next().value);
    return value;
  }).finally(() => {
    if (pending2.get(key) === task) pending2.delete(key);
  });
  pending2.set(key, task);
  return task;
}
__name(cached2, "cached2");
__name2(cached2, "cached");
function abortOptions2(request, ms = PAGE_TIMEOUT2) {
  const controller = new AbortController();
  const abort22 = /* @__PURE__ */ __name2(() => controller.abort(), "abort");
  request.signal.addEventListener("abort", abort22, { once: true });
  if (request.signal.aborted) abort22();
  const timer = setTimeout(abort22, ms);
  return { signal: controller.signal, cancel: abort22, done: /* @__PURE__ */ __name2(() => {
    clearTimeout(timer);
    request.signal.removeEventListener("abort", abort22);
  }, "done") };
}
__name(abortOptions2, "abortOptions2");
__name2(abortOptions2, "abortOptions");
async function racePages2(fetcher, urls, parse2, signal) {
  const controllers = urls.map(() => new AbortController());
  const abort22 = /* @__PURE__ */ __name2(() => controllers.forEach((controller) => controller.abort()), "abort");
  signal?.addEventListener("abort", abort22, { once: true });
  if (signal?.aborted) abort22();
  const tasks = urls.map((url, index) => page2(fetcher, url, controllers[index].signal).then(parse2));
  tasks.forEach((task) => task.catch(() => {
  }));
  try {
    return await Promise.any(tasks);
  } catch (error3) {
    const errors = error3.errors || [];
    throw errors.find((item) => item?.status === 403) || errors.find((item) => item?.status === 400) || errors.find((item) => item?.status !== 404) || errors[0] || fail2("\u5B98\u7F51\u6682\u672A\u8FD4\u56DE\u6709\u6548\u6570\u636E");
  } finally {
    signal?.removeEventListener("abort", abort22);
    controllers.forEach((controller) => controller.abort());
  }
}
__name(racePages2, "racePages2");
__name2(racePages2, "racePages");
function parameter2(url, key, max = 100) {
  const value = url.searchParams.get(key) || "";
  return value.length <= max ? value : "";
}
__name(parameter2, "parameter2");
__name2(parameter2, "parameter");
function getPage2(url) {
  const raw = url.searchParams.get("page");
  if (raw === null) return 1;
  if (!/^[1-9]\d{0,3}$/.test(raw) || Number(raw) > 1e3) throw fail2("\u9875\u7801\u65E0\u6548", "INVALID_INPUT", 400);
  return Number(raw);
}
__name(getPage2, "getPage2");
__name2(getPage2, "getPage");
function categoryUrl2(category, page3, genre) {
  if (BOARDS2.includes(category)) return `${SITE2}/rank/${category}${page3 > 1 ? `?page=${page3}` : ""}`;
  return `${SITE2}/category/${category}${genre ? `/${genre}` : ""}${page3 > 1 ? `?page=${page3}` : ""}`;
}
__name(categoryUrl2, "categoryUrl2");
__name2(categoryUrl2, "categoryUrl");
async function catalog2(fetcher, request, url) {
  const category = parameter2(url, "category", 40) || "real-drama";
  const genre = parameter2(url, "genre", 60);
  if (![...CATEGORIES2, ...BOARDS2].includes(category) || genre && (!/^[a-z0-9-]{1,60}$/.test(genre) || BOARDS2.includes(category))) throw fail2("\u76EE\u5F55\u5206\u7C7B\u6216\u9898\u6750\u65E0\u6548", "INVALID_INPUT", 400);
  const pageNumber = getPage2(url);
  const target = categoryUrl2(category, pageNumber, genre);
  const scope = abortOptions2(request);
  try {
    const result = await cached2(target, async () => {
      const html = await page2(fetcher, target, scope.signal);
      return BOARDS2.includes(category) ? parseRanking2(html, { category, page: pageNumber }) : parseCatalog2(html, { category, page: pageNumber, genre });
    });
    return json2(result, 200, "private, no-store");
  } finally {
    scope.done();
  }
}
__name(catalog2, "catalog2");
__name2(catalog2, "catalog");
async function officialSearch2(fetcher, keyword, pageNumber, signal) {
  const endpoint = new URL("/api/search/result", SITE2);
  endpoint.search = new URLSearchParams({ aid: "8662", query: keyword, page: String(pageNumber) }).toString();
  const apiScope = abortOptions2({ signal });
  const htmlScope = abortOptions2({ signal });
  let htmlTask, timer;
  const html = /* @__PURE__ */ __name2(() => {
    if (!htmlTask) {
      htmlTask = page2(fetcher, `${SITE2}/search/${encodeURIComponent(keyword)}`, htmlScope.signal).then((value) => parseSearchHtml2(value, { keyword, page: pageNumber }));
      htmlTask.catch(() => {
      });
    }
    return htmlTask;
  }, "html");
  const api = (async () => {
    const response = await requestUpstream2(fetcher, endpoint.href, { method: "GET", headers: { ...headers2, Accept: "application/json, text/plain, */*" }, signal: apiScope.signal });
    if (!response.ok) {
      await response.body?.cancel().catch(() => {
      });
      throw fail2(`\u641C\u7D22\u670D\u52A1\u6682\u4E0D\u53EF\u7528\uFF08HTTP ${response.status}\uFF09`, "SEARCH_UNAVAILABLE");
    }
    const raw = new TextDecoder().decode(await bounded2(response, MAX_JSON2, "\u641C\u7D22\u54CD\u5E94"));
    let payload;
    try {
      payload = JSON.parse(raw);
    } catch {
      throw fail2("\u641C\u7D22\u8FD4\u56DE\u5F02\u5E38\u6570\u636E", "SEARCH_FORMAT");
    }
    return parseSearchPayload2(payload, { page: pageNumber, requireExplicitEmpty: true });
  })();
  try {
    if (pageNumber !== 1) return await api;
    const ready = new Promise((resolve3) => {
      timer = setTimeout(() => {
        html().then(resolve3, () => {
        });
      }, 2500);
    });
    try {
      return await Promise.race([api, ready]);
    } catch (error3) {
      if (error3?.status === 400 || signal?.aborted) throw error3;
      return await html();
    } finally {
      clearTimeout(timer);
      apiScope.cancel();
      htmlScope.cancel();
      apiScope.done();
      htmlScope.done();
    }
  } finally {
    clearTimeout(timer);
    apiScope.cancel();
    htmlScope.cancel();
    apiScope.done();
    htmlScope.done();
  }
}
__name(officialSearch2, "officialSearch2");
__name2(officialSearch2, "officialSearch");
async function search2(fetcher, request, url, account, password) {
  const keyword = (url.searchParams.get("q") || "").normalize("NFKC").trim();
  if (!keyword || keyword.length > 100) throw fail2("\u8BF7\u8F93\u5165 1 \u81F3 100 \u5B57\u7684\u641C\u7D22\u8BCD", "INVALID_INPUT", 400);
  const pageNumber = getPage2(url), rawToken = url.searchParams.get("cursor") || "", token = rawToken.length <= 8192 ? rawToken : "", packed = await unpackSearchCursor2(token, keyword, pageNumber, password, account.user.id), cursor = packed?.cursor || searchCursor2(token, keyword, pageNumber);
  const scope = abortOptions2(request, 15e3);
  const key = `search:${account.user.id}:${keyword}:${pageNumber}:${token}`;
  try {
    const result = await cached2(key, async () => {
      const websiteScope = abortOptions2({ signal: scope.signal });
      let website, timer;
      const official = /* @__PURE__ */ __name2(() => {
        if (!website) {
          website = officialSearch2(fetcher, keyword, pageNumber, websiteScope.signal);
          website.catch(() => {
          });
        }
        return website;
      }, "official");
      try {
        if (pageNumber <= 50 && keyword.length <= 80 && (pageNumber === 1 || cursor)) {
          const appScope = abortOptions2({ signal: scope.signal }, 8e3);
          timer = setTimeout(official, 4e3);
          try {
            let identity = packed?.identity, generation = packed?.generation;
            if (identity) {
              const current = await identityRow2(account.user.id);
              if (current && Number(current.generation || 0) > generation) throw fail2("App \u641C\u7D22\u6E38\u6807\u5DF2\u5931\u6548", "APP_SEARCH_CURSOR");
            }
            if (!identity) ({ identity, generation } = await getAppIdentity2(fetcher, account.user.id, appScope.signal, account.background));
            const result2 = await appSearch2(fetcher, identity, keyword, pageNumber, cursor, appScope.signal);
            if (result2.cursor) result2.cursor = await packSearchCursor2(result2.cursor, keyword, pageNumber + 1, identity, generation, password, account.user.id);
            if (result2.items.length || pageNumber !== 1) return result2;
            let emptyTimer;
            try {
              return await Promise.race([official().then((value) => value.items.length ? value : result2, () => result2), new Promise((resolve3) => {
                emptyTimer = setTimeout(() => resolve3(result2), 3500);
              })]);
            } finally {
              clearTimeout(emptyTimer);
            }
          } catch (error3) {
            if (request.signal.aborted) throw error3;
          } finally {
            clearTimeout(timer);
            appScope.done();
          }
        }
        return await official();
      } finally {
        clearTimeout(timer);
        websiteScope.cancel();
        websiteScope.done();
      }
    });
    return json2(result, 200, "private, no-store");
  } finally {
    scope.done();
  }
}
__name(search2, "search2");
__name2(search2, "search");
function websiteDetail2(fetcher, seriesId, signal) {
  return cached2(`detail:${seriesId}`, () => racePages2(fetcher, [`${SITE2}/player/${seriesId}`, `${SITE2}/detail?series_id=${seriesId}`], (html) => parseDetail2(html, seriesId), signal));
}
__name(websiteDetail2, "websiteDetail2");
__name2(websiteDetail2, "websiteDetail");
function signedDetail2(fetcher, seriesId, account, signal) {
  return cached2(`appdetail:${account.user.id}:${seriesId}`, async () => {
    const policy = (await playbackConfig2(fetcher, { signal })).policy;
    const { identity } = await getAppIdentity2(fetcher, account.user.id, signal, account.background);
    try {
      return await appDetail2(fetcher, identity, seriesId, policy, signal);
    } catch (error3) {
      if (signal?.aborted || !["BUSINESS_REJECTED", "APP_EMPTY_RESPONSE"].includes(error3?.code)) throw error3;
      const refreshed = await playbackConfig2(fetcher, { auto: true, signal });
      if (!refreshed.status.changed) throw error3;
      return appDetail2(fetcher, identity, seriesId, refreshed.policy, signal);
    }
  });
}
__name(signedDetail2, "signedDetail2");
__name2(signedDetail2, "signedDetail");
async function detail2(fetcher, request, seriesId, account) {
  if (!ID2.test(seriesId)) throw fail2("\u5267\u96C6\u7F16\u53F7\u65E0\u6548", "INVALID_INPUT", 400);
  const scope = abortOptions2(request, 22e3);
  try {
    const [signed, publicPage] = await Promise.allSettled([signedDetail2(fetcher, seriesId, account, scope.signal), websiteDetail2(fetcher, seriesId, scope.signal)]);
    if (signed.status === "fulfilled") {
      const result = signed.value, web = publicPage.status === "fulfilled" ? publicPage.value : {};
      return json2({ ...web, ...result, title: result.title === "\u672A\u547D\u540D\u77ED\u5267" ? web.title || result.title : result.title, coverUrl: result.coverUrl || web.coverUrl || "", description: result.description || web.description || "", sourceUrl: web.sourceUrl || `${SITE2}/detail?series_id=${seriesId}`, source: "app", complete: true, previewOnly: false }, 200, "private, no-store");
    }
    if (publicPage.status === "fulfilled") return json2({ ...publicPage.value, source: "web", appError: signed.reason?.message || "App \u5206\u96C6\u63A5\u53E3\u6682\u4E0D\u53EF\u7528" }, 200, "private, no-store");
    throw signed.reason || publicPage.reason;
  } finally {
    scope.done();
  }
}
__name(detail2, "detail2");
__name2(detail2, "detail");
async function webPlayback2(fetcher, seriesId, vid, scope) {
  if (!ID2.test(seriesId) || !EPISODE2.test(vid)) throw fail2("\u5267\u96C6\u6216\u5206\u96C6\u7F16\u53F7\u65E0\u6548", "INVALID_INPUT", 400);
  const urls = [`${SITE2}/player/${seriesId}/${vid}`];
  if (ID2.test(vid)) urls.push(`${SITE2}/player/_/${vid}`);
  const value = await racePages2(fetcher, urls, (html) => parsePlayback2(html, seriesId, vid), scope.signal);
  if (!value.guest) {
    if (!mediaAllowed2(value.url)) throw fail2("\u8BE5\u7247\u6E90\u6682\u4E0D\u652F\u6301\u540C\u6E90\u64AD\u653E", "INVALID_MEDIA_URL", 400);
    return value;
  }
  const response = await requestUpstream2(fetcher, `${SITE2}/api/video/protected/fallback-play-info`, { method: "POST", headers: { ...headers2, Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify({ item_id: vid }), signal: scope.signal });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {
    });
    throw fail2(`\u5B98\u7F51\u6E38\u5BA2\u64AD\u653E\u8BF7\u6C42\u672A\u83B7\u5141\u8BB8\uFF08HTTP ${response.status}\uFF09`, "EPISODE_UNAVAILABLE", 403);
  }
  const raw = new TextDecoder().decode(await bounded2(response, 65536, "\u64AD\u653E\u4FE1\u606F"));
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    throw fail2("\u5B98\u7F51\u6E38\u5BA2\u64AD\u653E\u4FE1\u606F\u683C\u5F0F\u65E0\u6548", "EPISODE_UNAVAILABLE", 403);
  }
  return parseGuest2(payload, seriesId, vid, value);
}
__name(webPlayback2, "webPlayback2");
__name2(webPlayback2, "webPlayback");
async function websiteEpisode2(fetcher, seriesId, vid, scope, account) {
  try {
    return await webPlayback2(fetcher, seriesId, vid, scope);
  } catch (error3) {
    if (!ID2.test(vid) || scope.signal.aborted || error3?.code === "INVALID_INPUT") throw error3;
    const [signed, publicPage] = await Promise.allSettled([signedDetail2(fetcher, seriesId, account, scope.signal), websiteDetail2(fetcher, seriesId, scope.signal)]);
    if (signed.status === "fulfilled" && publicPage.status === "fulfilled") {
      const selected = signed.value.episodes.find((episode) => episode.vid === vid), preview = selected && publicPage.value.episodes.find((episode) => episode.index === selected.index);
      if (preview && /^v\d+_[A-Za-z0-9_-]{8,128}$/.test(preview.vid) && preview.vid !== vid) {
        const plan = await webPlayback2(fetcher, seriesId, preview.vid, scope);
        return { ...plan, vid };
      }
    }
    throw error3;
  }
}
__name(websiteEpisode2, "websiteEpisode2");
__name2(websiteEpisode2, "websiteEpisode");
function publicPlayback2(plan, seriesId, vid) {
  const fields = ["seriesId", "vid", "source", "quality", "codec", "width", "height", "guestPlayback", "expectedDurationSeconds", "urlExpiresAt"];
  const result = Object.fromEntries(fields.filter((key) => key in plan).map((key) => [key, plan[key]]));
  return { ...result, seriesId, vid, proxyUrl: `/api/media/${seriesId}/${vid}` };
}
__name(publicPlayback2, "publicPlayback2");
__name2(publicPlayback2, "publicPlayback");
async function getPlayback2(fetcher, request, seriesId, vid, account, token = "", password = "") {
  if (!ID2.test(seriesId) || !EPISODE2.test(vid)) throw fail2("\u5267\u96C6\u6216\u5206\u96C6\u7F16\u53F7\u65E0\u6548", "INVALID_INPUT", 400);
  const scope = abortOptions2(request, 25e3);
  try {
    if (token) {
      const handed = await unpackMediaToken2(token, password, account.user.id, seriesId, vid);
      const current = await identityRow2(account.user.id);
      if (handed && (!current || Number(current.generation || 0) <= handed.identityGeneration)) {
        await saveMedia2(account.user.id, seriesId, vid, handed);
        return handed;
      }
      throw fail2("\u64AD\u653E\u5730\u5740\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u6253\u5F00\u5206\u96C6", "MEDIA_TOKEN_EXPIRED", 410);
    }
    const stored = await getMedia2(account.user.id, seriesId, vid);
    if (stored) {
      let variants = [];
      try {
        variants = JSON.parse(stored.variants || "[]");
      } catch {
      }
      return { ...stored.metadata, seriesId, vid, source: stored.source, url: stored.url, ...stored.content_key ? { contentKey: stored.content_key } : {}, variants: Array.isArray(variants) ? variants : [] };
    }
    const websiteScope = abortOptions2({ signal: scope.signal }, 18e3);
    let website, timer;
    const official = /* @__PURE__ */ __name2(() => {
      if (!website) {
        website = websiteEpisode2(fetcher, seriesId, vid, websiteScope, account);
        website.catch(() => {
        });
      }
      return website;
    }, "official");
    try {
      if (ID2.test(vid)) {
        const appScope = abortOptions2({ signal: scope.signal }, 12e3);
        timer = setTimeout(official, 4e3);
        try {
          const policy = (await playbackConfig2(fetcher, { signal: appScope.signal })).policy;
          const plan = await appPlayback2(fetcher, account.user.id, vid, policy, appScope.signal, account.background);
          await saveMedia2(account.user.id, seriesId, vid, plan);
          return { ...plan, seriesId };
        } catch (error3) {
          if (scope.signal.aborted || error3?.code === "IDENTITY_MISMATCH") throw error3;
          if (error3?.code === "BUSINESS_REJECTED") {
            try {
              const value2 = await official();
              await saveMedia2(account.user.id, seriesId, vid, value2);
              return value2;
            } catch (websiteError) {
              if (websiteError?.code === "LOGIN_REQUIRED" || websiteError?.code === "EPISODE_UNAVAILABLE") throw websiteError;
              throw error3;
            }
          }
        } finally {
          clearTimeout(timer);
          appScope.done();
        }
      }
      const value = await official();
      await saveMedia2(account.user.id, seriesId, vid, value);
      return value;
    } finally {
      clearTimeout(timer);
      websiteScope.cancel();
      websiteScope.done();
    }
  } finally {
    scope.done();
  }
}
__name(getPlayback2, "getPlayback2");
__name2(getPlayback2, "getPlayback");
async function playback2(fetcher, request, seriesId, vid, account, password) {
  const value = await getPlayback2(fetcher, request, seriesId, vid, account, "", password);
  const generation = Math.max(Number((await identityRow2(account.user.id))?.generation || 0), Number(value.identityGeneration || 0));
  const mediaToken = await packMediaToken2({ ...value, identityGeneration: generation }, password, account.user.id, seriesId, vid);
  return json2({ ...publicPlayback2(value, seriesId, vid), ...mediaToken ? { mediaToken } : {} });
}
__name(playback2, "playback2");
__name2(playback2, "playback");
async function resolve2(fetcher, request, url) {
  const raw = (url.searchParams.get("url") || "").trim();
  const direct = seriesIdFromInput2(raw);
  if (direct) return json2({ seriesId: direct });
  const value = publicHttpsUrl2(raw, 4096);
  if (!value || !shareAllowed2(value)) throw fail2("\u4EC5\u652F\u6301\u7EA2\u679C\u5B98\u7F51\u6216\u5B98\u65B9\u5206\u4EAB\u94FE\u63A5", "INVALID_INPUT", 400);
  const scope = abortOptions2(request);
  try {
    let target = new URL(value);
    for (let hop = 0; hop < 6; hop++) {
      const id = seriesIdFromInput2(target.href);
      if (id) return json2({ seriesId: id });
      if (!shareAllowed2(target.href)) throw fail2("\u5206\u4EAB\u94FE\u63A5\u8DF3\u8F6C\u5230\u4E0D\u53D7\u652F\u6301\u7684\u5730\u5740", "INVALID_INPUT", 400);
      const response = await fetcher(target.href, { method: "GET", redirect: "manual", headers: { "User-Agent": UA2 }, signal: scope.signal });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const next = response.headers.get("location");
        await response.body?.cancel().catch(() => {
        });
        if (!next || hop === 5) break;
        try {
          target = new URL(next, target);
        } catch {
          break;
        }
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel().catch(() => {
        });
        throw fail2(`\u5206\u4EAB\u94FE\u63A5\u6682\u4E0D\u53EF\u7528\uFF08HTTP ${response.status}\uFF09`, "SHARE_UNAVAILABLE");
      }
      const body = new TextDecoder().decode(await bounded2(response, 2 * 1024 * 1024, "\u5206\u4EAB\u9875\u9762"));
      const match2 = body.match(/video_series_id=(\d{1,30})(?!\d)/) || body.match(/"(?:video_id|series_id)"\s*:\s*"(\d{1,30})"/);
      if (match2 && ID2.test(match2[1])) return json2({ seriesId: match2[1] });
      break;
    }
    throw fail2("\u672A\u80FD\u4ECE\u8BE5\u5206\u4EAB\u94FE\u63A5\u8BC6\u522B\u5267\u96C6\uFF0C\u8BF7\u6539\u7528\u5267\u540D\u6216\u6570\u5B57 ID", "SHARE_UNAVAILABLE", 422);
  } finally {
    scope.done();
  }
}
__name(resolve2, "resolve2");
__name2(resolve2, "resolve");
async function cover2(fetcher, request, url) {
  const value = publicHttpsUrl2(url.searchParams.get("url"), 4096);
  if (!value || !imageAllowed2(value)) throw fail2("\u4E0D\u652F\u6301\u8BE5\u5C01\u9762\u5730\u5740", "INVALID_INPUT", 400);
  const scope = abortOptions2(request);
  try {
    const response = await requestUpstream2(fetcher, value, { method: "GET", headers: { "User-Agent": UA2, Referer: `${SITE2}/`, Accept: "image/avif,image/webp,image/*;q=0.8,*/*;q=0.5" }, signal: scope.signal }, imageAllowed2);
    if (!response.ok) {
      await response.body?.cancel().catch(() => {
      });
      throw fail2("\u5C01\u9762\u6682\u4E0D\u53EF\u7528", "COVER_UNAVAILABLE", 404);
    }
    const type = response.headers.get("content-type") || "";
    if (!/^image\/(?:jpeg|jpg|png|webp|avif|gif|heic|heif|x-icon|vnd\.microsoft\.icon)(?:;|$)/i.test(type)) {
      await response.body?.cancel().catch(() => {
      });
      throw fail2("\u5C01\u9762\u683C\u5F0F\u4E0D\u53D7\u652F\u6301", "COVER_UNAVAILABLE", 404);
    }
    const bytes = await bounded2(response, MAX_IMAGE2, "\u5C01\u9762");
    return new Response(bytes, { headers: { "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } finally {
    scope.done();
  }
}
__name(cover2, "cover2");
__name2(cover2, "cover");
function mediaType2(response) {
  const type = response.headers.get("content-type") || "";
  if (type && !/^(?:video\/|application\/(?:octet-stream|mp4|vnd\.apple\.mpegurl)|binary\/octet-stream)/i.test(type) && response.status !== 304) {
    response.body?.cancel().catch(() => {
    });
    throw fail2("\u7247\u6E90\u672A\u8FD4\u56DE\u89C6\u9891\u5185\u5BB9", "MEDIA_UNAVAILABLE", 502);
  }
  return type || "video/mp4";
}
__name(mediaType2, "mediaType2");
__name2(mediaType2, "mediaType");
function rangeReply2(request, data, type, seriesId, vid) {
  const headers3 = { "Content-Type": type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes", "Content-Length": String(data.length) };
  if (new URL(request.url).searchParams.get("download") === "1") headers3["Content-Disposition"] = `attachment; filename="hongguo-${seriesId}-${vid}.mp4"`;
  const raw = request.headers.get("range");
  let start = 0, end = data.length - 1, status = 200;
  if (raw) {
    const match2 = /^bytes=(\d*)-(\d*)$/.exec(raw);
    if (!match2 || !match2[1] && !match2[2]) return new Response(null, { status: 416, headers: { ...headers3, "Content-Range": `bytes */${data.length}`, "Content-Length": "0" } });
    if (!match2[1]) {
      const suffix = Number(match2[2]);
      if (!Number.isSafeInteger(suffix) || suffix <= 0) return new Response(null, { status: 416, headers: { ...headers3, "Content-Range": `bytes */${data.length}`, "Content-Length": "0" } });
      start = Math.max(0, data.length - suffix);
    } else {
      start = Number(match2[1]);
      if (!Number.isSafeInteger(start) || start >= data.length) return new Response(null, { status: 416, headers: { ...headers3, "Content-Range": `bytes */${data.length}`, "Content-Length": "0" } });
      if (match2[2]) {
        end = Number(match2[2]);
        if (!Number.isSafeInteger(end) || end < start) return new Response(null, { status: 416, headers: { ...headers3, "Content-Range": `bytes */${data.length}`, "Content-Length": "0" } });
      }
    }
    end = Math.min(end, data.length - 1);
    status = 206;
    headers3["Content-Range"] = `bytes ${start}-${end}/${data.length}`;
    headers3["Content-Length"] = String(end - start + 1);
  }
  return new Response(request.method === "HEAD" ? null : data.subarray(start, end + 1), { status, headers: headers3 });
}
__name(rangeReply2, "rangeReply2");
__name2(rangeReply2, "rangeReply");
async function mediaPlan2(fetcher, request, seriesId, vid, account, play, scope) {
  if (!mediaAllowed2(play.url)) throw fail2("\u8BE5\u7247\u6E90\u6682\u4E0D\u652F\u6301\u540C\u6E90\u64AD\u653E", "INVALID_MEDIA_URL", 400);
  const upstreamHeaders = play.source === "app" ? { "User-Agent": [APP_MEDIA_UA2, APP_FALLBACK_UA2].includes(play.userAgent) ? play.userAgent : APP_MEDIA_UA2 } : { "User-Agent": UA2, Referer: `${SITE2}/` };
  for (const key of ["range", "if-range", "if-none-match", "if-modified-since"]) {
    const value = request.headers.get(key);
    if (value && value.length < 512 && !(play.contentKey && key !== "range" || play.contentKey && key === "range" && request.method !== "HEAD")) upstreamHeaders[key] = value;
  }
  try {
    if (play.contentKey && request.method !== "HEAD") {
      const key = decryptCacheKey2(account.user.id, seriesId, vid, play.url, play.contentKey);
      const hit = decrypted2.get(key);
      if (hit && hit.expires > Date.now()) return rangeReply2(request, hit.data, hit.type, seriesId, vid);
      if (decryptPending2.has(key)) {
        const value = await decryptPending2.get(key);
        return rangeReply2(request, value.data, value.type, seriesId, vid);
      }
      const task = (async () => {
        const response2 = await requestUpstream2(fetcher, play.url, { method: "GET", headers: upstreamHeaders, signal: scope.signal }, mediaAllowed2);
        if (!response2.ok) {
          await response2.body?.cancel().catch(() => {
          });
          throw fail2(`\u7247\u6E90\u6682\u4E0D\u53EF\u7528\uFF08HTTP ${response2.status}\uFF09`, "MEDIA_UNAVAILABLE", response2.status === 404 ? 404 : 502);
        }
        const type2 = mediaType2(response2);
        if (/mpegurl/i.test(type2)) {
          await response2.body?.cancel().catch(() => {
          });
          throw fail2("\u8BE5\u52A0\u5BC6\u64AD\u653E\u5217\u8868\u6682\u4E0D\u652F\u6301\u7F51\u9875\u89E3\u5BC6", "CENC_UNSUPPORTED", 502);
        }
        if (response2.status === 206) {
          await response2.body?.cancel().catch(() => {
          });
          throw fail2("\u52A0\u5BC6\u7247\u6E90\u672A\u8FD4\u56DE\u5B8C\u6574\u6587\u4EF6\uFF0C\u6682\u4E0D\u80FD\u5728\u7F51\u9875\u89E3\u5BC6", "MEDIA_UNAVAILABLE", 502);
        }
        const bytes = await bounded2(response2, MAX_CENC_FILE2, "\u7F51\u9875\u52A0\u5BC6\u7247\u6E90\uFF08\u4E0A\u9650 48 MB\uFF09", "MEDIA_UNAVAILABLE");
        const data = await decryptCenc2(bytes, play.contentKey);
        const entry = { data, type: /octet-stream|application\/mp4/i.test(type2) ? "video/mp4" : type2, expires: Date.now() + 6e4 };
        let total = [...decrypted2.values()].reduce((sum, item) => sum + item.data.length, 0);
        while (decrypted2.size && (decrypted2.size >= 2 || total + data.length > MAX_CENC_FILE2)) {
          const oldest = decrypted2.keys().next().value;
          total -= decrypted2.get(oldest).data.length;
          decrypted2.delete(oldest);
        }
        decrypted2.set(key, entry);
        return entry;
      })();
      decryptPending2.set(key, task);
      try {
        const value = await task;
        return rangeReply2(request, value.data, value.type, seriesId, vid);
      } finally {
        if (decryptPending2.get(key) === task) decryptPending2.delete(key);
      }
    }
    const response = await requestUpstream2(fetcher, play.url, { method: request.method, headers: upstreamHeaders, signal: scope.signal }, mediaAllowed2);
    if (!response.ok && response.status !== 304) {
      await response.body?.cancel().catch(() => {
      });
      throw fail2(`\u7247\u6E90\u6682\u4E0D\u53EF\u7528\uFF08HTTP ${response.status}\uFF09`, "MEDIA_UNAVAILABLE", response.status === 404 ? 404 : 502);
    }
    const type = mediaType2(response);
    const output = new Headers({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
    for (const key of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
      if (play.contentKey && ["etag", "last-modified"].includes(key)) continue;
      const value = response.headers.get(key);
      if (value) output.set(key, value);
    }
    if (!output.has("content-type") && type) output.set("Content-Type", type);
    if (/octet-stream|application\/mp4/i.test(output.get("content-type") || "")) output.set("Content-Type", "video/mp4");
    if (new URL(request.url).searchParams.get("download") === "1") output.set("Content-Disposition", `attachment; filename="hongguo-${seriesId}-${vid}.mp4"`);
    return new Response(request.method === "HEAD" ? null : response.body, { status: response.status, headers: output });
  } finally {
  }
}
__name(mediaPlan2, "mediaPlan2");
__name2(mediaPlan2, "mediaPlan");
async function media2(fetcher, request, seriesId, vid, account, password) {
  const token = new URL(request.url).searchParams.get("token") || "";
  const plan = await getPlayback2(fetcher, request, seriesId, vid, account, token, password);
  const scope = abortOptions2(request, 35e3);
  try {
    const candidates = [plan, ...Array.isArray(plan.variants) ? plan.variants : []].filter((item) => item && mediaAllowed2(item.url));
    const seen = /* @__PURE__ */ new Set();
    let failure;
    for (const candidate of candidates) {
      const key = `${candidate.url}:${candidate.contentKey || ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      try {
        return await mediaPlan2(fetcher, request, seriesId, vid, account, candidate, scope);
      } catch (error3) {
        if (scope.signal.aborted) throw error3;
        if (["MEDIA_UNAVAILABLE", "INVALID_UPSTREAM", "UPSTREAM_REDIRECT", "CENC_INVALID", "CENC_UNSUPPORTED"].includes(error3?.code)) failure = error3;
        else if (error3 instanceof TypeError || ["ECONNRESET", "ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "EHOSTUNREACH", "ENETUNREACH", "ETIMEDOUT", "ERR_NETWORK"].includes(error3?.code)) failure = fail2("\u7247\u6E90\u8FDE\u63A5\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\u6216\u5207\u6362\u5206\u96C6", "MEDIA_UNAVAILABLE", 502);
        else throw error3;
      }
      if (seen.size >= 4) break;
    }
    throw failure || fail2("\u8BE5\u7247\u6E90\u6682\u4E0D\u652F\u6301\u540C\u6E90\u64AD\u653E", "INVALID_MEDIA_URL", 400);
  } finally {
    scope.done();
  }
}
__name(media2, "media2");
__name2(media2, "media");
async function handleApi2(request, options = {}) {
  const fetcher = options.fetch || globalThis.fetch;
  try {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "");
    if (/^\/api\/(auth|account|admin)(?:\/|$)/.test(path)) return await handleAccountApi2(request, options);
    const account = await contentAccount2(request, options);
    if (typeof options.waitUntil === "function") account.background = options.waitUntil;
    if (path === "/api/playback/config" && ["GET", "POST"].includes(request.method)) {
      if (request.method === "POST" && !sameOrigin2(request)) throw fail2("\u8BF7\u6C42\u6765\u6E90\u4E0D\u53D7\u652F\u6301", "ORIGIN_DENIED", 403);
      const result = await playbackConfig2(fetcher, { manual: request.method === "POST", stale: request.method === "GET", signal: request.signal });
      return json2({ ...result.status, policy: result.policy });
    }
    if (path === "/api/playback/identity" && ["GET", "DELETE"].includes(request.method)) {
      if (request.method === "DELETE" && !sameOrigin2(request)) throw fail2("\u8BF7\u6C42\u6765\u6E90\u4E0D\u53D7\u652F\u6301", "ORIGIN_DENIED", 403);
      if (request.method === "GET") return json2(await identityStatus2(account.user.id));
      const result = await resetIdentity2(account.user.id);
      clearPlaybackRotation2(account.user.id);
      clearDecrypted2(account.user.id);
      for (const key of cache2.keys()) if (key.startsWith(`appdetail:${account.user.id}:`) || key.startsWith(`search:${account.user.id}:`)) cache2.delete(key);
      return json2(result);
    }
    if (!["GET", "HEAD"].includes(request.method)) return json2({ error: "\u4E0D\u652F\u6301\u8BE5\u8BF7\u6C42\u65B9\u5F0F" }, 405);
    if (path === "/api/catalog") return await catalog2(fetcher, request, url);
    if (path === "/api/search") return await search2(fetcher, request, url, account, accessPassword2(options));
    if (path === "/api/resolve") return await resolve2(fetcher, request, url);
    if (path === "/api/cover") return await cover2(fetcher, request, url);
    const detailMatch = /^\/api\/detail\/([^/]+)$/.exec(path);
    if (detailMatch) return await detail2(fetcher, request, detailMatch[1], account);
    const playbackMatch = /^\/api\/playback\/([^/]+)\/([^/]+)$/.exec(path);
    if (playbackMatch) return await playback2(fetcher, request, playbackMatch[1], playbackMatch[2], account, accessPassword2(options));
    const mediaMatch = /^\/api\/media\/([^/]+)\/([^/]+)$/.exec(path);
    if (mediaMatch) return await media2(fetcher, request, mediaMatch[1], mediaMatch[2], account, accessPassword2(options));
    return json2({ error: "\u63A5\u53E3\u4E0D\u5B58\u5728" }, 404);
  } catch (error3) {
    return errorReply2(error3);
  }
}
__name(handleApi2, "handleApi2");
__name2(handleApi2, "handleApi");
async function onRequestGet4(context2) {
  return handleApi2(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestGet4, "onRequestGet4");
__name2(onRequestGet4, "onRequestGet");
async function onRequestPost3(context2) {
  return handleApi2(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestPost3, "onRequestPost3");
__name2(onRequestPost3, "onRequestPost");
async function onRequestGet5(context2) {
  return handleApi2(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestGet5, "onRequestGet5");
__name2(onRequestGet5, "onRequestGet");
async function onRequestDelete(context2) {
  return handleApi2(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestDelete, "onRequestDelete");
__name2(onRequestDelete, "onRequestDelete");
async function onRequestGet6(context2) {
  return handleApi2(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestGet6, "onRequestGet6");
__name2(onRequestGet6, "onRequestGet");
async function onRequestGet7(context2) {
  return handleApi2(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestGet7, "onRequestGet7");
__name2(onRequestGet7, "onRequestGet");
async function onRequestGet8(context2) {
  return handleApi2(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestGet8, "onRequestGet8");
__name2(onRequestGet8, "onRequestGet");
async function onRequestGet9(context2) {
  return handleApi2(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestGet9, "onRequestGet9");
__name2(onRequestGet9, "onRequestGet");
async function onRequestGet10(context2) {
  return handleApi2(context2.request, { ...context2, waitUntil: context2.waitUntil });
}
__name(onRequestGet10, "onRequestGet10");
__name2(onRequestGet10, "onRequestGet");
var routes = [
  {
    routePath: "/api/playback/:seriesId/:vid",
    mountPath: "/api/playback/:seriesId",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  },
  {
    routePath: "/api/auth/login",
    mountPath: "/api/auth",
    method: "OPTIONS",
    middlewares: [],
    modules: [onRequestOptions]
  },
  {
    routePath: "/api/auth/login",
    mountPath: "/api/auth",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/auth/logout",
    mountPath: "/api/auth",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost2]
  },
  {
    routePath: "/api/auth/session",
    mountPath: "/api/auth",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet2]
  },
  {
    routePath: "/api/auth/status",
    mountPath: "/api/auth",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet3]
  },
  {
    routePath: "/api/playback/config",
    mountPath: "/api/playback",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet4]
  },
  {
    routePath: "/api/playback/config",
    mountPath: "/api/playback",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost3]
  },
  {
    routePath: "/api/playback/identity",
    mountPath: "/api/playback",
    method: "DELETE",
    middlewares: [],
    modules: [onRequestDelete]
  },
  {
    routePath: "/api/playback/identity",
    mountPath: "/api/playback",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet5]
  },
  {
    routePath: "/api/detail/:seriesId",
    mountPath: "/api/detail",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet6]
  },
  {
    routePath: "/api/catalog",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet7]
  },
  {
    routePath: "/api/cover",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet8]
  },
  {
    routePath: "/api/resolve",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet9]
  },
  {
    routePath: "/api/search",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet10]
  }
];
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count3 = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count3--;
          if (count3 === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count3++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count3)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
__name2(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name2(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name2(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name2(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name2(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name2(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
__name2(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
__name2(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name2(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
__name2(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
__name2(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
__name2(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
__name2(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
__name2(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
__name2(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
__name2(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");
__name2(pathToRegexp, "pathToRegexp");
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
__name2(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
__name2(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env22, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name2(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context2 = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env: env22,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name2(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context2);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env22["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error3) {
      if (isFailOpen) {
        const response = await env22["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error3;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name2((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
var drainBody = /* @__PURE__ */ __name2(async (request, env22, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env22);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
__name2(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name2(async (request, env22, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env22);
  } catch (e) {
    const error3 = reduceError(e);
    const body = JSON.stringify(error3);
    const headers3 = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers3["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers: headers3 });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = pages_template_worker_default;
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
__name2(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env22, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env22, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
__name2(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env22, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env22, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");
__name2(__facade_invoke__, "__facade_invoke__");
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  static {
    __name(this, "___Facade_ScheduledController__");
  }
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name2(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name2(function(request, env22, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env22, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env22, ctx) {
      const dispatcher = /* @__PURE__ */ __name2(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env22, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env22, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
__name2(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name2((request, env22, ctx) => {
      this.env = env22;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name2((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
__name2(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;

// ../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody2 = /* @__PURE__ */ __name(async (request, env3, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env3);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default2 = drainBody2;

// ../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError2(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError2(e.cause)
  };
}
__name(reduceError2, "reduceError");
var jsonError2 = /* @__PURE__ */ __name(async (request, env3, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env3);
  } catch (e) {
    const error3 = reduceError2(e);
    const body = JSON.stringify(error3);
    const headers3 = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers3["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers: headers3 });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default2 = jsonError2;

// .wrangler/tmp/bundle-RrSMkj/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__2 = [
  middleware_ensure_req_body_drained_default2,
  middleware_miniflare3_json_error_default2
];
var middleware_insertion_facade_default2 = middleware_loader_entry_default;

// ../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__2 = [];
function __facade_register__2(...args) {
  __facade_middleware__2.push(...args.flat());
}
__name(__facade_register__2, "__facade_register__");
function __facade_invokeChain__2(request, env3, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__2(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env3, ctx, middlewareCtx);
}
__name(__facade_invokeChain__2, "__facade_invokeChain__");
function __facade_invoke__2(request, env3, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__2(request, env3, ctx, dispatch, [
    ...__facade_middleware__2,
    finalMiddleware
  ]);
}
__name(__facade_invoke__2, "__facade_invoke__");

// .wrangler/tmp/bundle-RrSMkj/middleware-loader.entry.ts
var __Facade_ScheduledController__2 = class ___Facade_ScheduledController__2 {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__2)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler2(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env3, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env3, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env3, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__2(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env3, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__2(request, env3, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler2, "wrapExportedHandler");
function wrapWorkerEntrypoint2(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env3, ctx) => {
      this.env = env3;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__2(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__2(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint2, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY2;
if (typeof middleware_insertion_facade_default2 === "object") {
  WRAPPED_ENTRY2 = wrapExportedHandler2(middleware_insertion_facade_default2);
} else if (typeof middleware_insertion_facade_default2 === "function") {
  WRAPPED_ENTRY2 = wrapWorkerEntrypoint2(middleware_insertion_facade_default2);
}
var middleware_loader_entry_default2 = WRAPPED_ENTRY2;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__2 as __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default2 as default
};
//# sourceMappingURL=functionsWorker-0.6645425921016455.js.map
