import '../boot.js'
import '../../../src/go/apps/docs/src/preload/index'
import { startDocsStandalone } from '../../../src/go/apps/docs/src/main/docs-main'
import { app } from 'electron'
const f = (window as any).phoneFile
if (f?.path) app.emit('open-file', { preventDefault() {} }, f.path)
startDocsStandalone()
if (f?.path) app.emit('open-file', { preventDefault() {} }, f.path)
