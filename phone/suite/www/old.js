// Runs first and in any browser engine: says what to do when the phone's engine is too old for the app.
var v = /Chrome\/(\d+)/.exec(navigator.userAgent)
if (v && +v[1] < 115) {
  window.tooOld = true
  document.write('<div id="old"><p dir="rtl">حدّث «Android System WebView» من متجر Google Play، ثم افتح التطبيق من جديد.</p><p>Update “Android System WebView” in Google Play, then open the app again.</p></div>')
}
