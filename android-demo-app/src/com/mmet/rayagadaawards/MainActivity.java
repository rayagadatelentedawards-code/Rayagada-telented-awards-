package com.mmet.rayagadaawards;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.AnimatorSet;
import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.LinearInterpolator;
import android.view.animation.OvershootInterpolator;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TextView;

public class MainActivity extends Activity {
    private static final String LIVE_HOST = "rayagada-talented-awards.onrender.com";
    private static final String LIVE_URL = "https://" + LIVE_HOST;
    private static final int FILE_CHOOSER_REQ = 1001;

    private WebView webView;
    private FrameLayout splashOverlay;
    private View glowRing;
    private FrameLayout logoCard;
    private TextView titleView;
    private TextView subtitleView;
    private TextView statusView;
    private ProgressBar progressBar;
    private LinearLayout offlineGuideCard;
    private ValueCallback<Uri[]> filePathCallback;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean minAnimFinished = false;
    private boolean pageLoaded = false;
    private boolean splashDismissed = false;
    private boolean hasMainError = false;

    public class NativeAppBridge {
        @JavascriptInterface
        public boolean isNativeAndroidApp() {
            return true;
        }

        @JavascriptInterface
        public String getAppVersion() {
            return "2.1";
        }

        @JavascriptInterface
        public void sharePortal(String title, String message) {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_SUBJECT, title != null ? title : "Rayagada Talented Awards");
            send.putExtra(Intent.EXTRA_TEXT, (message != null ? message : "Join Rayagada Talented Awards") + "\n" + LIVE_URL);
            startActivity(Intent.createChooser(send, "Share Rayagada Talented Awards"));
        }

        @JavascriptInterface
        public void callTrustOffice() {
            try {
                startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:+919556578513")));
            } catch (Exception ignored) {
            }
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            Window w = getWindow();
            w.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            w.setStatusBarColor(Color.parseColor("#11061E"));
            w.setNavigationBarColor(Color.parseColor("#10061D"));
        }

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#140820"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#140820"));
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));

        splashOverlay = buildAnimatedSplash();
        root.addView(splashOverlay, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));

        setContentView(root);
        configureWebView();
        startSplashAnimations();

        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                minAnimFinished = true;
                tryDismissSplash();
            }
        }, 1850);

        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (!splashDismissed && !hasMainError) {
                    statusView.setText("Connecting to live awards portal, almost ready...");
                }
            }
        }, 3500);

        if (isNetworkAvailable()) {
            webView.loadUrl(LIVE_URL);
        } else {
            showOfflineGuide();
        }
    }

    private boolean isNetworkAvailable() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkInfo info = cm != null ? cm.getActiveNetworkInfo() : null;
            return info != null && info.isConnected();
        } catch (Exception e) {
            return true;
        }
    }

    private void showOfflineGuide() {
        hasMainError = true;
        progressBar.setVisibility(View.GONE);
        statusView.setText("Offline Mode — Viewing Saved Event Guide & Trust Helpline");
        offlineGuideCard.setVisibility(View.VISIBLE);
        splashOverlay.setVisibility(View.VISIBLE);
        splashOverlay.setAlpha(1f);
    }

    private FrameLayout buildAnimatedSplash() {
        FrameLayout overlay = new FrameLayout(this);
        GradientDrawable bg = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{
                        Color.parseColor("#10041C"),
                        Color.parseColor("#2A0E49"),
                        Color.parseColor("#140622")
                }
        );
        overlay.setBackground(bg);
        overlay.setClickable(true);

        ScrollView scroller = new ScrollView(this);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        col.setPadding(dp(24), dp(28), dp(24), dp(28));

        FrameLayout emblemWrap = new FrameLayout(this);
        int ringSize = dp(144);
        glowRing = new View(this);
        GradientDrawable ringBg = new GradientDrawable();
        ringBg.setShape(GradientDrawable.OVAL);
        ringBg.setColor(Color.argb(26, 247, 210, 119));
        ringBg.setStroke(dp(2), Color.argb(180, 247, 210, 119));
        glowRing.setBackground(ringBg);
        FrameLayout.LayoutParams ringLp = new FrameLayout.LayoutParams(ringSize, ringSize);
        ringLp.gravity = Gravity.CENTER;
        emblemWrap.addView(glowRing, ringLp);

        logoCard = new FrameLayout(this);
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setCornerRadius(dp(26));
        cardBg.setColor(Color.parseColor("#1A0A2A"));
        cardBg.setStroke(dp(2), Color.parseColor("#F7D277"));
        logoCard.setBackground(cardBg);
        logoCard.setPadding(dp(8), dp(8), dp(8), dp(8));

        ImageView logoImg = new ImageView(this);
        logoImg.setImageResource(R.drawable.ic_launcher);
        logoImg.setScaleType(ImageView.ScaleType.CENTER_CROP);
        logoCard.addView(logoImg, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
        ));

        FrameLayout.LayoutParams cardLp = new FrameLayout.LayoutParams(dp(102), dp(102));
        cardLp.gravity = Gravity.CENTER;
        emblemWrap.addView(logoCard, cardLp);

        LinearLayout.LayoutParams emblemLp = new LinearLayout.LayoutParams(ringSize, ringSize);
        emblemLp.bottomMargin = dp(20);
        col.addView(emblemWrap, emblemLp);

        titleView = new TextView(this);
        titleView.setText("RAYAGADA\nTALENTED AWARDS");
        titleView.setGravity(Gravity.CENTER);
        titleView.setTextColor(Color.parseColor("#F7D277"));
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 23);
        titleView.setTypeface(Typeface.SERIF, Typeface.BOLD);
        titleView.setLetterSpacing(0.08f);
        titleView.setAlpha(0f);
        titleView.setTranslationY(dp(18));
        col.addView(titleView);

        subtitleView = new TextView(this);
        subtitleView.setText("MAA MAJHIGARIANI ENTERTAINMENT TRUST");
        subtitleView.setGravity(Gravity.CENTER);
        subtitleView.setTextColor(Color.parseColor("#F4ECF8"));
        subtitleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        subtitleView.setTypeface(Typeface.SANS_SERIF, Typeface.BOLD);
        subtitleView.setLetterSpacing(0.14f);
        subtitleView.setAlpha(0f);
        subtitleView.setTranslationY(dp(14));
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        subLp.topMargin = dp(10);
        subLp.bottomMargin = dp(24);
        col.addView(subtitleView, subLp);

        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setIndeterminate(false);
        progressBar.setMax(100);
        progressBar.setProgress(12);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            progressBar.setProgressTintList(android.content.res.ColorStateList.valueOf(Color.parseColor("#F7D277")));
            progressBar.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.argb(65, 216, 180, 254)));
        }
        LinearLayout.LayoutParams pbLp = new LinearLayout.LayoutParams(dp(210), dp(6));
        pbLp.bottomMargin = dp(12);
        col.addView(progressBar, pbLp);

        statusView = new TextView(this);
        statusView.setText("Loading Live Awards Portal...");
        statusView.setGravity(Gravity.CENTER);
        statusView.setTextColor(Color.argb(215, 250, 245, 236));
        statusView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        col.addView(statusView);

        // Native Offline Event Schedule & Helpline Fallback Card
        offlineGuideCard = new LinearLayout(this);
        offlineGuideCard.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable cardPanel = new GradientDrawable();
        cardPanel.setCornerRadius(dp(16));
        cardPanel.setColor(Color.parseColor("#1D0A32"));
        cardPanel.setStroke(dp(1), Color.argb(120, 247, 210, 119));
        offlineGuideCard.setBackground(cardPanel);
        offlineGuideCard.setPadding(dp(16), dp(16), dp(16), dp(16));
        offlineGuideCard.setVisibility(View.GONE);
        LinearLayout.LayoutParams ogLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        ogLp.topMargin = dp(18);

        TextView guideTitle = new TextView(this);
        guideTitle.setText("Offline Event & Auditorium Quick Guide");
        guideTitle.setTextColor(Color.parseColor("#F7D277"));
        guideTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14.5f);
        guideTitle.setTypeface(Typeface.SANS_SERIF, Typeface.BOLD);
        offlineGuideCard.addView(guideTitle);

        TextView guideBody = new TextView(this);
        guideBody.setText(
                "\n• Season 4 (Upcoming): 1 January 2027 — Rayagada Grand Cultural Stage\n" +
                "• Auditorium: Biju Patnaik Auditorium (550 Seats · 3D & 2D Booking)\n" +
                "• 42 Talent Categories: Dance, Music, Film, Digital & Folk Arts\n" +
                "• Helpline: +91 95565 78513 | mmetrgda@gmail.com\n" +
                "• Office: Kasturi Nagar 6th Line, Rayagada, Odisha 765001"
        );
        guideBody.setTextColor(Color.parseColor("#E6DAF0"));
        guideBody.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        guideBody.setLineSpacing(dp(3), 1f);
        offlineGuideCard.addView(guideBody);

        LinearLayout btnRow = new LinearLayout(this);
        btnRow.setOrientation(LinearLayout.HORIZONTAL);
        btnRow.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        rowLp.topMargin = dp(14);

        Button retryBtn = makePillButton("Retry Portal", "#F7D277", "#1C0B29");
        retryBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                hasMainError = false;
                pageLoaded = false;
                offlineGuideCard.setVisibility(View.GONE);
                progressBar.setVisibility(View.VISIBLE);
                progressBar.setProgress(15);
                statusView.setText("Reconnecting to Live Awards Portal...");
                webView.loadUrl(LIVE_URL);
            }
        });

        Button callBtn = makePillButton("Call Office", "#2E124D", "#F7D277");
        callBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                try {
                    startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:+919556578513")));
                } catch (Exception ignored) {
                }
            }
        });

        LinearLayout.LayoutParams b1Lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        b1Lp.rightMargin = dp(8);
        btnRow.addView(retryBtn, b1Lp);
        btnRow.addView(callBtn, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        offlineGuideCard.addView(btnRow, rowLp);

        col.addView(offlineGuideCard, ogLp);

        FrameLayout.LayoutParams colLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT
        );
        colLp.gravity = Gravity.CENTER;
        scroller.addView(col);
        overlay.addView(scroller, colLp);
        return overlay;
    }

    private Button makePillButton(String text, String bgHex, String textHex) {
        Button b = new Button(this);
        b.setText(text);
        b.setTextColor(Color.parseColor(textHex));
        b.setAllCaps(false);
        b.setTypeface(Typeface.SANS_SERIF, Typeface.BOLD);
        GradientDrawable d = new GradientDrawable();
        d.setCornerRadius(dp(999));
        d.setColor(Color.parseColor(bgHex));
        d.setStroke(dp(1), Color.argb(120, 247, 210, 119));
        b.setBackground(d);
        b.setPadding(dp(16), dp(10), dp(16), dp(10));
        return b;
    }

    private void startSplashAnimations() {
        logoCard.setScaleX(0.68f);
        logoCard.setScaleY(0.68f);
        logoCard.setAlpha(0f);

        ObjectAnimator logoAlpha = ObjectAnimator.ofFloat(logoCard, "alpha", 0f, 1f);
        ObjectAnimator logoSx = ObjectAnimator.ofFloat(logoCard, "scaleX", 0.68f, 1f);
        ObjectAnimator logoSy = ObjectAnimator.ofFloat(logoCard, "scaleY", 0.68f, 1f);
        logoSx.setInterpolator(new OvershootInterpolator(1.4f));
        logoSy.setInterpolator(new OvershootInterpolator(1.4f));

        AnimatorSet logoSet = new AnimatorSet();
        logoSet.playTogether(logoAlpha, logoSx, logoSy);
        logoSet.setDuration(680);
        logoSet.start();

        ValueAnimator pulse = ValueAnimator.ofFloat(0.92f, 1.12f);
        pulse.setDuration(1300);
        pulse.setRepeatCount(ValueAnimator.INFINITE);
        pulse.setRepeatMode(ValueAnimator.REVERSE);
        pulse.setInterpolator(new LinearInterpolator());
        pulse.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() {
            @Override
            public void onAnimationUpdate(ValueAnimator anim) {
                float s = (Float) anim.getAnimatedValue();
                glowRing.setScaleX(s);
                glowRing.setScaleY(s);
                glowRing.setAlpha(1.22f - (s - 0.92f) * 2.2f);
            }
        });
        pulse.start();

        titleView.animate()
                .alpha(1f)
                .translationY(0f)
                .setStartDelay(220)
                .setDuration(620)
                .setInterpolator(new DecelerateInterpolator())
                .start();

        subtitleView.animate()
                .alpha(1f)
                .translationY(0f)
                .setStartDelay(420)
                .setDuration(580)
                .setInterpolator(new DecelerateInterpolator())
                .start();
    }

    private void tryDismissSplash() {
        if (splashDismissed || !minAnimFinished || !pageLoaded || hasMainError) {
            return;
        }
        splashDismissed = true;
        splashOverlay.animate()
                .alpha(0f)
                .scaleX(1.04f)
                .scaleY(1.04f)
                .setDuration(420)
                .setInterpolator(new DecelerateInterpolator())
                .setListener(new AnimatorListenerAdapter() {
                    @Override
                    public void onAnimationEnd(Animator animation) {
                        splashOverlay.setVisibility(View.GONE);
                    }
                })
                .start();
    }

    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMediaPlaybackRequiresUserGesture(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
            CookieManager.getInstance().setAcceptCookie(true);
            CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);
        }

        webView.addJavascriptInterface(new NativeAppBridge(), "MMETNative");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
                String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();

                if (scheme.equals("https") && (host.equals(LIVE_HOST) || host.endsWith(".supabase.co"))) {
                    return false;
                }

                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (!hasMainError && !splashDismissed) {
                    view.evaluateJavascript(
                            "(function(){var r=document.getElementById('root');return r && r.innerHTML.trim().length > 80 ? 'ready' : 'boot';})()",
                            new ValueCallback<String>() {
                                @Override
                                public void onReceiveValue(String value) {
                                    if (value != null && value.contains("ready")) {
                                        pageLoaded = true;
                                        progressBar.setProgress(100);
                                        tryDismissSplash();
                                    } else {
                                        statusView.setText("Preparing live showcase...");
                                        handler.postDelayed(new Runnable() {
                                            @Override
                                            public void run() {
                                                pageLoaded = true;
                                                progressBar.setProgress(100);
                                                tryDismissSplash();
                                            }
                                        }, 2000);
                                    }
                                }
                            }
                    );
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    showOfflineGuide();
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (progressBar != null && !hasMainError) {
                    progressBar.setProgress(Math.max(12, newProgress));
                }
            }

            @Override
            public boolean onShowFileChooser(
                    WebView view,
                    ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    startActivityForResult(intent, FILE_CHOOSER_REQ);
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
                return true;
            }
        });
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                value,
                getResources().getDisplayMetrics()
        ));
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == FILE_CHOOSER_REQ && filePathCallback != null) {
            Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            CookieManager.getInstance().flush();
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
