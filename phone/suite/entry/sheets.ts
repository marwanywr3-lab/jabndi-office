import '../boot.js'
import '../../../src/go/apps/sheets/src/preload/index'
import { startSheetsStandalone, queueWorkbookForView } from '../../../src/go/apps/sheets/src/main/sheets-main'
import { webContents } from 'electron'
const f = (window as any).phoneFile
if (f?.path) queueWorkbookForView(webContents.fromId(1)!, f.path)
startSheetsStandalone()
