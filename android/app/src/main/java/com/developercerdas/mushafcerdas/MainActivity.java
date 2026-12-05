package com.developercerdas.mushafcerdas;

import android.media.AudioManager;
import android.os.Bundle;
import android.webkit.WebSettings;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        // Pastikan tombol volume HP selalu mengatur volume media & suara lebih maksimal
        setVolumeControlStream(AudioManager.STREAM_MUSIC);

        // Allow delayed Qari audio & auto-next verse playlists without WebView gesture blocking
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebSettings settings = getBridge().getWebView().getSettings();
            settings.setMediaPlaybackRequiresUserGesture(false);
        }

        // Tangkap tombol Kembali HP Android: langsung matikan suara & mundur layar dengan mulus
        OnBackPressedCallback backCallback = new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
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
                        setEnabled(false);
                        getOnBackPressedDispatcher().onBackPressed();
                        setEnabled(true);
                    }
                );
            }
        };
        getOnBackPressedDispatcher().addCallback(this, backCallback);
    }

    @Override
    public void onPause() {
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().evaluateJavascript(
                "window.__mushafStopAudio && window.__mushafStopAudio();",
                null
            );
        }
        super.onPause();
    }
}
