package com.marwanbarbood.jabndi.hanko;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Hands exactly one file, the PDF being shared, to the app the person picked. */
public class ShareProvider extends ContentProvider {
  static File file(android.content.Context c) { return new File(c.getCacheDir(), "out.pdf"); }
  @Override public boolean onCreate() { return true; }
  @Override public String getType(Uri uri) { return "application/pdf"; }
  @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
    if (!"r".equals(mode)) throw new FileNotFoundException("read only");
    return ParcelFileDescriptor.open(file(getContext()), ParcelFileDescriptor.MODE_READ_ONLY);
  }
  @Override public Cursor query(Uri uri, String[] want, String s, String[] a, String o) {
    if (want == null) want = new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
    MatrixCursor c = new MatrixCursor(want);
    Object[] row = new Object[want.length];
    for (int i = 0; i < want.length; i++) {
      if (OpenableColumns.DISPLAY_NAME.equals(want[i])) row[i] = uri.getLastPathSegment();
      if (OpenableColumns.SIZE.equals(want[i])) row[i] = file(getContext()).length();
    }
    c.addRow(row);
    return c;
  }
  @Override public Uri insert(Uri u, ContentValues v) { return null; }
  @Override public int delete(Uri u, String s, String[] a) { return 0; }
  @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
