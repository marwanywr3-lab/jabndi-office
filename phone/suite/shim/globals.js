import { Buffer as B } from 'buffer'
export const Buffer = (globalThis.Buffer ||= B)
export const process = (globalThis.process ||= { env: {}, platform: 'linux', arch: 'arm64', argv: ['app'], execPath: '/app/bin', resourcesPath: '/app/res', pid: 1, version: 'v22.0.0', versions: { node: '22.0.0', electron: '43.0.0', chrome: '140' }, type: 'browser', cwd: () => '/', nextTick: (f, ...a) => queueMicrotask(() => f(...a)), on() { return this }, once() { return this }, off() { return this }, emit() {}, removeListener() { return this }, emitWarning() {}, exit() {}, uptime: () => performance.now() / 1000, hrtime: Object.assign(() => [0, 0], { bigint: () => BigInt(Math.round(performance.now() * 1e6)) }), memoryUsage: () => ({ rss: 0, heapUsed: 0 }), umask: () => 0, stdout: { write() {}, isTTY: false }, stderr: { write() {} }, getuid: () => 1 })
export const setImmediate = (globalThis.setImmediate ||= (f, ...a) => setTimeout(f, 0, ...a))
export const clearImmediate = (globalThis.clearImmediate ||= clearTimeout)
export const global = globalThis
