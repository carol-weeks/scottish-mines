/*
 * Scottish Mines for Android. Shows the screens (assets/www) in a WebView, and makes the
 * Piper voices on the phone itself with sherpa-onnx. Never uses the internet.
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * Copyright (C) 2026 Carol and Josh (jhdrummer3).
 */
package com.sonagroop.scottishmines;

import android.app.Activity;
import android.content.Context;
import android.os.Bundle;
import android.util.Log;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.k2fsa.sherpa.onnx.GeneratedAudio;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    // The app is served from this made-up https address so it can save progress
    // (localStorage) like a normal web page.
    private static final String HOST = "appassets.scottishmines.local";
    private static final String START = "https://" + HOST + "/www/index.html";
    private static final String TAG = "ScottishMines";

    private WebView web;
    private File sounds;
    private Voices voices;
    private volatile boolean gone = false;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Each window has a sound folder of its own; folders left from before are emptied.
        File all = new File(getCacheDir(), "voice");
        remove(all);
        sounds = new File(all, Long.toString(System.nanoTime()));
        sounds.mkdirs();
        voices = Voices.get(getApplicationContext());
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        // Follow the text size chosen in the phone's own settings.
        s.setTextZoom(Math.round(getResources().getConfiguration().fontScale * 100));
        web.setWebViewClient(new AssetClient());
        web.setWebChromeClient(new android.webkit.WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "AppNative");
        setContentView(web);
        web.loadUrl(START);
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.evaluateJavascript("window.appPause && appPause()", null);
        web.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        gone = true;
        voices.dropAll();
        web.destroy();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // Let the app go back first.
        web.evaluateJavascript("window.appBack ? appBack() : false", value -> {
            if (!"true".equals(value)) finish();
        });
    }

    private static void remove(File f) {
        File[] in = f.listFiles();
        if (in != null) for (File x : in) remove(x);
        f.delete();
    }

    /** Serves files from the APK's assets folder, and the sounds just made. */
    private class AssetClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            if (!HOST.equals(req.getUrl().getHost())) {
                // Everything is inside the app; nothing comes from the internet.
                return new WebResourceResponse("text/plain", "utf-8", 403, "Blocked", null, null);
            }
            String path = req.getUrl().getPath();
            try {
                if (path != null && path.matches("/voice/\\d+\\.wav")) {
                    File f = new File(sounds, path.substring(7));
                    Map<String, String> head = new HashMap<>();
                    head.put("Content-Length", Long.toString(f.length()));
                    head.put("Cache-Control", "no-store");
                    return new WebResourceResponse("audio/wav", null, 200, "OK", head, new FileInputStream(f));
                }
                if (path == null || path.contains("..") || !path.startsWith("/www/")) throw new IOException();
                return new WebResourceResponse(mime(path), "utf-8", getAssets().open(path.substring(1)));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, null);
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            return !HOST.equals(req.getUrl().getHost());
        }

        private String mime(String p) {
            if (p.endsWith(".html")) return "text/html";
            if (p.endsWith(".js")) return "application/javascript";
            if (p.endsWith(".css")) return "text/css";
            return "application/octet-stream";
        }
    }

    private void answer(final int id, final String url, final int ms) {
        runOnUiThread(() -> {
            if (!gone) web.evaluateJavascript("window.appVoice && appVoice(" + id + ",'" + url + "'," + ms + ")", null);
        });
    }

    /** The two voices. They are kept while the app is running, and work one at a time. */
    private static class Voices {
        private static Voices one;
        private final Context app;
        private final ExecutorService line = Executors.newSingleThreadExecutor(r -> {
            Thread t = new Thread(r, "voices");
            t.setPriority(Thread.NORM_PRIORITY - 1);       // never take time from TalkBack
            return t;
        });
        private final Map<String, OfflineTts> made = new HashMap<>();
        private volatile int round = 0;

        static synchronized Voices get(Context app) {
            if (one == null) one = new Voices(app);
            return one;
        }

        private Voices(Context app) {
            this.app = app;
            for (String who : new String[] {"narrator", "man"}) {
                line.execute(() -> {
                    try { voice(who); } catch (Throwable e) { Log.e(TAG, "voice " + who, e); }
                });
            }
        }

        void dropAll() { round++; }

        /** The rules for saying words must be real files, so they are copied out once. */
        private File wordRules() throws IOException {
            File dir = new File(app.getFilesDir(), "espeak-ng-data-1"), ready = new File(dir, "ready");
            if (!ready.exists()) {
                remove(dir);
                copy("voices/espeak-ng-data", dir);
                if (!ready.createNewFile()) throw new IOException("ready");
            }
            return dir;
        }

        private void copy(String from, File to) throws IOException {
            String[] in = app.getAssets().list(from);
            if (in != null && in.length > 0) {
                if (!to.isDirectory() && !to.mkdirs()) throw new IOException(to.toString());
                for (String n : in) copy(from + "/" + n, new File(to, n));
                return;
            }
            try (InputStream i = app.getAssets().open(from); OutputStream o = new FileOutputStream(to)) {
                byte[] b = new byte[65536];
                for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
            }
        }

        private OfflineTts voice(String who) throws IOException {
            OfflineTts t = made.get(who);
            if (t != null) return t;
            OfflineTtsVitsModelConfig v = new OfflineTtsVitsModelConfig();
            v.setModel("voices/" + who + "/voice.onnx");
            v.setTokens("voices/" + who + "/tokens.txt");
            v.setDataDir(wordRules().getAbsolutePath());
            v.setNoiseScale(0.5f);
            v.setNoiseScaleW(0.333f);
            v.setLengthScale(1f);
            OfflineTtsModelConfig m = new OfflineTtsModelConfig();
            m.setVits(v);
            m.setNumThreads(Math.max(1, Math.min(4, Runtime.getRuntime().availableProcessors() / 2)));
            m.setProvider("cpu");
            m.setDebug(false);
            OfflineTtsConfig c = new OfflineTtsConfig();
            c.setModel(m);
            c.setMaxNumSentences(1);
            c.setSilenceScale(1f);
            t = new OfflineTts(app.getAssets(), c);
            made.put(who, t);
            return t;
        }

        /** 16-bit sound, with a very short silence first, so that the first sound is never clipped. */
        private static void wav(GeneratedAudio a, File to) throws IOException {
            float[] x = a.getSamples();
            int rate = a.getSampleRate(), quiet = Math.round(rate * 0.06f), size = (quiet + x.length) * 2;
            ByteBuffer b = ByteBuffer.allocate(44 + size).order(ByteOrder.LITTLE_ENDIAN);
            b.put("RIFF".getBytes("US-ASCII")).putInt(36 + size).put("WAVEfmt ".getBytes("US-ASCII")).putInt(16)
                .putShort((short) 1).putShort((short) 1).putInt(rate).putInt(rate * 2).putShort((short) 2).putShort((short) 16)
                .put("data".getBytes("US-ASCII")).putInt(size);
            b.position(44 + quiet * 2);
            for (float f : x) b.putShort((short) Math.max(-32768, Math.min(32767, Math.round(f * 32767))));
            try (OutputStream o = new FileOutputStream(to)) { o.write(b.array()); }
        }
    }

    /** Functions the app can call as window.AppNative.*. */
    private class Bridge {
        private volatile int dropped = 0;

        /** Make one sentence; window.appVoice(id, address, milliseconds) is called when it is ready. */
        @JavascriptInterface
        public void make(final int id, final String who, final float speed, final String text) {
            final int round = voices.round;
            voices.line.execute(() -> {
                if (id <= dropped || round != voices.round) return;
                try {
                    GeneratedAudio a = voices.voice("man".equals(who) ? who : "narrator")
                        .generate(text, 0, Math.max(0.3f, Math.min(4f, speed)));
                    if (id <= dropped || gone) return;
                    Voices.wav(a, new File(sounds, id + ".wav"));
                    answer(id, "/voice/" + id + ".wav", (int) (1000L * a.getSamples().length / a.getSampleRate()));
                } catch (Throwable e) {
                    Log.e(TAG, "voice", e);
                    answer(id, "", 0);
                }
            });
        }

        /** Forget everything asked for up to this number. */
        @JavascriptInterface
        public void drop(int id) { dropped = Math.max(dropped, id); }

        /** A sound has been played and is not needed any more. */
        @JavascriptInterface
        public void free(String url) {
            if (url != null && url.matches("/voice/\\d+\\.wav")) new File(sounds, url.substring(7)).delete();
        }

        @JavascriptInterface
        public boolean isScreenReaderOn() {
            AccessibilityManager am = (AccessibilityManager) getSystemService(Context.ACCESSIBILITY_SERVICE);
            return am != null && am.isEnabled() && am.isTouchExplorationEnabled();
        }

        @JavascriptInterface
        public void quit() { runOnUiThread(MainActivity.this::finish); }

        /** Keep the screen on. */
        @JavascriptInterface
        public void keepAwake(final boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
    }
}
