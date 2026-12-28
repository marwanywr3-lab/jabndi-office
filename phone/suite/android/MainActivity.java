package com.marwanbarbood.jabndi.@ID@;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import org.json.JSONObject;

/** The Android side: picks, reads, saves and shares files. Everything on screen is in assets/www. */
public class MainActivity extends Activity {
  private static final String HOST = "app.jabndi";
  private static final String MIME = "@MIME@";
  private static final int OPEN = 1, SAVE = 2, PICK = 3;
  private static final int RW = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
  private WebView web;
  private volatile Uri current;
  private Uri waiting;
  private boolean ready;
  private FileOutputStream out;
  private ValueCallback<Uri[]> picking;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
    web = new WebView(this);
    web.setBackgroundColor(0xfff4efe6);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    web.addJavascriptInterface(new Phone(), "Phone");
    web.setWebViewClient(new Pages());
    web.setWebChromeClient(new Pickers());
    FrameLayout root = new FrameLayout(this);
    root.setBackgroundColor(0xfff4efe6);
    root.addView(web);
    root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
      @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets i) {
        v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom());
        return i.consumeSystemWindowInsets();
      }
    });
    root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | 0x10 /* dark navigation icons */);
    setContentView(root);
    web.loadUrl("https://" + HOST + "/index.html");
    if (state == null) take(getIntent());
  }

  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); take(i); }

  /** A file opened or shared from another app. */
  private void take(Intent i) {
    if (i == null) return;
    Uri u = Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData()
        : Intent.ACTION_SEND.equals(i.getAction()) ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : null;
    if (u == null || !"content".equals(u.getScheme())) return;
    if (ready) show(u, false); else waiting = u;
  }

  private String nameOf(Uri u) {
    Cursor c = null;
    try {
      c = getContentResolver().query(u, new String[] {OpenableColumns.DISPLAY_NAME}, null, null, null);
      if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
    } catch (Exception ignored) {
    } finally { if (c != null) c.close(); }
    return "document.@EXT@";
  }

  private void show(Uri u, boolean keep) {
    current = u;
    try {
      JSONObject o = new JSONObject();
      o.put("name", nameOf(u)); o.put("uri", u.toString()); o.put("keep", keep);
      o.put("write", checkUriPermission(u, android.os.Process.myPid(), android.os.Process.myUid(), Intent.FLAG_GRANT_WRITE_URI_PERMISSION) == android.content.pm.PackageManager.PERMISSION_GRANTED);
      js("onFile(" + o + ")");
    } catch (Exception ignored) { }
  }

  private void js(final String code) {
    runOnUiThread(new Runnable() { @Override public void run() { web.evaluateJavascript(code, null); } });
  }

  private static void copy(InputStream in, OutputStream to) throws IOException {
    byte[] b = new byte[65536];
    for (int n; (n = in.read(b)) > 0; ) to.write(b, 0, n);
  }

  @Override protected void onActivityResult(int code, int result, Intent data) {
    super.onActivityResult(code, result, data);
    final Uri u = result == RESULT_OK && data != null ? data.getData() : null;
    if (code == OPEN && u != null) {
      boolean keep = false;
      try { getContentResolver().takePersistableUriPermission(u, data.getFlags() & RW); keep = true; } catch (SecurityException ignored) { }
      show(u, keep);
    }
    if (code == SAVE) {
      if (u == null) { js("onSaved(null)"); return; }
      try { getContentResolver().takePersistableUriPermission(u, data.getFlags() & RW); } catch (SecurityException ignored) { }
      write(u, true);
    }
    if (code == PICK && picking != null) { picking.onReceiveValue(u == null ? null : new Uri[] {u}); picking = null; }
  }

  /** Copies the finished file from the app's own folder to the place the person chose. */
  private void write(final Uri u, final boolean fresh) {
    new Thread(new Runnable() { @Override public void run() {
      boolean ok = false;
      InputStream in = null; OutputStream to = null;
      try {
        in = new FileInputStream(ShareProvider.file(MainActivity.this));
        to = getContentResolver().openOutputStream(u, "wt");
        copy(in, to); to.flush(); ok = true;
      } catch (Exception ignored) {
      } finally {
        try { if (in != null) in.close(); } catch (IOException ignored) { }
        try { if (to != null) to.close(); } catch (IOException e) { ok = false; }
      }
      if (ok && fresh) { current = u; js("onSaved(true," + JSONObject.quote(nameOf(u)) + "," + JSONObject.quote(u.toString()) + ")"); }
      else js("onSaved(" + ok + ")");
    } }).start();
  }

  @Override public void onBackPressed() {
    if (!ready) { super.onBackPressed(); return; }
    web.evaluateJavascript("onBack()", new ValueCallback<String>() {
      @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
    });
  }

  @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

  /** What the page may ask for. Only our own pages are ever loaded, see Pages. */
  private class Phone {
    @JavascriptInterface public void ready() {
      runOnUiThread(new Runnable() { @Override public void run() {
        ready = true;
        if (waiting != null) { show(waiting, false); waiting = null; }
      } });
    }
    @JavascriptInterface public void open() {
      runOnUiThread(new Runnable() { @Override public void run() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, new String[] {MIME, "application/octet-stream"});
        i.addFlags(RW | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try { startActivityForResult(i, OPEN); } catch (Exception e) { js("onSaved(false)"); }
      } });
    }
    /** Reopens a recent file, but only one the person picked before. */
    @JavascriptInterface public void load(final String uri) {
      final Uri u = Uri.parse(uri);
      boolean ok = false;
      for (UriPermission p : getContentResolver().getPersistedUriPermissions()) if (p.getUri().equals(u) && p.isReadPermission()) ok = true;
      if (ok) try { getContentResolver().openInputStream(u).close(); } catch (Exception e) { ok = false; }
      if (ok) runOnUiThread(new Runnable() { @Override public void run() { show(u, true); } });
      else js("onGone(" + JSONObject.quote(uri) + ")");
    }
    /** Opens a web link from a document in the browser. */
    @JavascriptInterface public void link(String url) {
      Uri u = Uri.parse(url);
      if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) return;
      try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (Exception ignored) { }
    }
    /** Hides the phone's bars while presenting. */
    @JavascriptInterface public void full(final boolean on) {
      runOnUiThread(new Runnable() { @Override public void run() {
        View root = (View) web.getParent();
        root.setBackgroundColor(on ? 0xff000000 : 0xfff4efe6);
        root.setSystemUiVisibility(on ? View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | 0x10);
        setRequestedOrientation(on ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
      } });
    }
    @JavascriptInterface public void begin() {
      try { if (out != null) out.close(); out = new FileOutputStream(ShareProvider.file(MainActivity.this)); } catch (IOException e) { out = null; }
    }
    @JavascriptInterface public boolean append(String part) {
      try { out.write(Base64.decode(part, Base64.DEFAULT)); return true; } catch (Exception e) { return false; }
    }
    @JavascriptInterface public void finish(final String how, final String name) {
      try { out.close(); } catch (Exception e) { js("onSaved(false)"); return; }
      runOnUiThread(new Runnable() { @Override public void run() {
        try {
          if ("share".equals(how)) {
            Uri u = new Uri.Builder().scheme("content").authority(getPackageName() + ".share").appendPath(name).build();
            Intent i = new Intent(Intent.ACTION_SEND).setType(MIME).putExtra(Intent.EXTRA_STREAM, u);
            i.setClipData(ClipData.newRawUri(name, u));
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(i, null));
          } else if ("over".equals(how) && current != null) {
            write(current, false);
          } else {
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(MIME).putExtra(Intent.EXTRA_TITLE, name), SAVE);
          }
        } catch (Exception e) { js("onSaved(false)"); }
      } });
    }
  }

  /** Lets the editor add a picture from the phone. */
  private class Pickers extends android.webkit.WebChromeClient {
    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> done, FileChooserParams p) {
      if (picking != null) picking.onReceiveValue(null);
      picking = done;
      String[] a = p.getAcceptTypes();
      String type = a != null && a.length > 0 && a[0].startsWith("image/") ? "image/*" : "*/*";
      try { startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type), PICK); }
      catch (Exception e) { picking = null; done.onReceiveValue(null); }
      return true;
    }
  }

  /** Serves the app's own files and the open file. Nothing is loaded from the internet. */
  private class Pages extends WebViewClient {
    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
      Uri u = r.getUrl();
      if (!"https".equals(u.getScheme())) return null; // data: and blob:
      try {
        String p = u.getPath();
        if (HOST.equals(u.getHost()) && p != null) {
          if (p.equals("/doc") && current != null) return reply(MIME, getContentResolver().openInputStream(current));
          if (!p.contains("..")) return reply(type(p), getAssets().open("www" + p));
        }
      } catch (Exception ignored) { }
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", new HashMap<String, String>(), null);
    }
    private WebResourceResponse reply(String type, InputStream in) {
      return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, in);
    }
    private String type(String p) {
      if (p.endsWith(".html")) return "text/html";
      if (p.endsWith("js")) return "text/javascript";
      if (p.endsWith(".css")) return "text/css";
      if (p.endsWith(".svg")) return "image/svg+xml";
      if (p.endsWith(".ttf")) return "font/ttf";
      if (p.endsWith(".json")) return "application/json";
      if (p.endsWith(".woff2")) return "font/woff2";
      if (p.endsWith(".wasm")) return "application/wasm";
      return "application/octet-stream";
    }
  }
}
