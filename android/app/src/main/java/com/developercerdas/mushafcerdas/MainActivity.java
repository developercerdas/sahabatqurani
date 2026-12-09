package com.developercerdas.mushafcerdas;

import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;
import java.util.Set;

public class MainActivity extends BridgeActivity {
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // Pastikan tombol volume HP selalu mengatur volume media & suara maksimal
        setVolumeControlStream(AudioManager.STREAM_MUSIC);

        // Allow delayed Qari audio & auto-next verse playlists without WebView gesture blocking
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebSettings settings = getBridge().getWebView().getSettings();
            settings.setMediaPlaybackRequiresUserGesture(false);
            getBridge().getWebView().addJavascriptInterface(new AndroidSpeechBridge(), "AndroidSpeechBridge");
            getBridge().getWebView().addJavascriptInterface(new AndroidOrientationBridge(), "AndroidOrientationBridge");
        }

        // Inisialisasi Android TTS native di STREAM_MUSIC agar suara pujian & koreksi lantang dan jernih
        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                Locale indo = new Locale("id", "ID");
                int langRes = tts.setLanguage(indo);
                ttsReady = langRes != TextToSpeech.LANG_MISSING_DATA && langRes != TextToSpeech.LANG_NOT_SUPPORTED;
                tts.setAudioAttributes(
                    new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                );
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {}

                    @Override
                    public void onDone(String utteranceId) {
                        notifyTtsFinished();
                    }

                    @Override
                    public void onError(String utteranceId) {
                        notifyTtsFinished();
                    }
                });
            }
        });

        // Tangkap tombol Kembali HP Android: langsung matikan suara & mundur layar dengan mulus
        OnBackPressedCallback backCallback = new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                stopNativeTts();
                if (getBridge() == null || getBridge().getWebView() == null) {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                    return;
                }
                getBridge().getWebView().evaluateJavascript(
                    "(function(){ if (window.__mushafStopAudio) window.__mushafStopAudio(); return window.handleNativeBackPress ? window.handleNativeBackPress() : 'exit'; })()",
                    value -> {
                        if (value != null && value.contains("handled")) {
                            return;
                        }
                        runOnUiThread(() -> {
                            if (!isFinishing() && !isDestroyed()) {
                                finish();
                            }
                        });
                    }
                );
            }
        };
        getOnBackPressedDispatcher().addCallback(this, backCallback);
    }

    private void notifyTtsFinished() {
        runOnUiThread(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(
                    "window.__onNativeTtsDone && window.__onNativeTtsDone();",
                    null
                );
            }
        });
    }

    private void stopNativeTts() {
        if (tts != null) {
            try {
                tts.stop();
            } catch (Exception ignored) {}
        }
    }

    private void selectIndonesianVoice(String gender) {
        if (tts == null || !ttsReady) return;
        try {
            Set<Voice> voices = tts.getVoices();
            if (voices == null) return;
            boolean wantFemale = "perempuan".equals(gender);
            for (Voice v : voices) {
                if (v.getLocale() != null && "id".equalsIgnoreCase(v.getLocale().getLanguage())) {
                    String name = v.getName().toLowerCase(Locale.ROOT);
                    boolean isFemaleVoice = name.contains("idf") || name.contains("female") || name.contains("gadis");
                    boolean isMaleVoice = name.contains("idm") || name.contains("male") || name.contains("ardi");
                    if ((wantFemale && isFemaleVoice) || (!wantFemale && isMaleVoice)) {
                        tts.setVoice(v);
                        return;
                    }
                }
            }
        } catch (Exception ignored) {}
    }

    public class AndroidSpeechBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            return ttsReady;
        }

        @JavascriptInterface
        public void speak(String text, String gender) {
            if (!ttsReady || tts == null || text == null || text.isEmpty()) {
                notifyTtsFinished();
                return;
            }
            runOnUiThread(() -> {
                try {
                    selectIndonesianVoice(gender);
                    tts.setSpeechRate(1.03f);
                    tts.setPitch("perempuan".equals(gender) ? 1.14f : 0.94f);
                    Bundle params = new Bundle();
                    params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC);
                    params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
                    tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, "mushaf_tts_" + System.currentTimeMillis());
                } catch (Exception e) {
                    notifyTtsFinished();
                }
            });
        }

        @JavascriptInterface
        public void stopSpeech() {
            runOnUiThread(() -> stopNativeTts());
        }
    }

    public class AndroidOrientationBridge {
        @JavascriptInterface
        public boolean isLandscape() {
            return getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        }

        @JavascriptInterface
        public void setLandscape(boolean enableLandscape) {
            runOnUiThread(() -> {
                setRequestedOrientation(
                    enableLandscape
                        ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                        : ActivityInfo.SCREEN_ORIENTATION_FULL_USER
                );
            });
        }
    }

    @Override
    public void onPause() {
        stopNativeTts();
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().evaluateJavascript(
                "window.__mushafStopAudio && window.__mushafStopAudio();",
                null
            );
        }
        super.onPause();
    }

    @Override
    public void onDestroy() {
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {}
            tts = null;
        }
        super.onDestroy();
    }
}
