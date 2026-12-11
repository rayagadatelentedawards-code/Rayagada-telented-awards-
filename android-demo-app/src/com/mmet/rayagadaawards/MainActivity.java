package com.mmet.rayagadaawards;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.AnimatorSet;
import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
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
    private Button retryBtn;
    private ValueCallback<Uri[]> filePathCallback;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean minAnimFinished = false;
    private boolean pageLoaded = false;
    private boolean splashDismissed = false;
    private boolean hasMainError = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Match royal purple navigation/status bars cleanly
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

        // Enforce smooth minimum 1.85s opening showcase animation
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                minAnimFinished = true;
                tryDismissSplash();
            }
        }, 1850);

        // Safety cap: if Render takes slightly longer, reveal page once DOM starts rendering
        handler.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (!splashDismissed && !hasMainError) {
                    statusView.setText("Starting live awards server, almost ready...");
                }
            }
        }, 3500);

        webView.loadUrl(LIVE_URL);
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

        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        col.setPadding(dp(28), dp(24), dp(28), dp(24));

        // Emblem stack with animated golden halo ring
        FrameLayout emblemWrap = new FrameLayout(this);
        int ringSize = dp(148);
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

        FrameLayout.LayoutParams cardLp = new FrameLayout.LayoutParams(dp(106), dp(96));
        cardLp.gravity = Gravity.CENTER;
        emblemWrap.addView(logoCard, cardLp);

        LinearLayout.LayoutParams emblemLp = new LinearLayout.LayoutParams(ringSize, ringSize);
        emblemLp.bottomMargin = dp(22);
        col.addView(emblemWrap, emblemLp);

        // Main Title
        titleView = new TextView(this);
        titleView.setText("RAYAGADA\nTALENTED AWARDS");
        titleView.setGravity(Gravity.CENTER);
        titleView.setTextColor(Color.parseColor("#F7D277"));
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 24);
        titleView.setTypeface(Typeface.SERIF, Typeface.BOLD);
        titleView.setLetterSpacing(0.08f);
        titleView.setAlpha(0f);
        titleView.setTranslationY(dp(18));
        col.addView(titleView);

        // Subtitle Pill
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
        subLp.bottomMargin = dp(26);
        col.addView(subtitleView, subLp);

        // Progress Loader
        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setIndeterminate(false);
        progressBar.setMax(100);
        progressBar.setProgress(12);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            progressBar.setProgressTintList(android.content.res.ColorStateList.valueOf(Color.parseColor("#F7D277")));
            progressBar.setProgressBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.argb(65, 216, 180, 254)));
        }
        LinearLayout.LayoutParams pbLp = new LinearLayout.LayoutParams(dp(200), dp(6));
        pbLp.bottomMargin = dp(12);
        col.addView(progressBar, pbLp);

        statusView = new TextView(this);
        statusView.setText("Loading Live Awards Portal...");
        statusView.setGravity(Gravity.CENTER);
        statusView.setTextColor(Color.argb(210, 250, 245, 236));
        statusView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        col.addView(statusView);

        retryBtn = new Button(this);
        retryBtn.setText("Retry Connection");
        retryBtn.setTextColor(Color.parseColor("#1C0B29"));
        retryBtn.setAllCaps(false);
        retryBtn.setTypeface(Typeface.SANS_SERIF, Typeface.BOLD);
        GradientDrawable btnBg = new GradientDrawable();
        btnBg.setCornerRadius(dp(999));
        btnBg.setColor(Color.parseColor("#F7D277"));
        retryBtn.setBackground(btnBg);
        retryBtn.setPadding(dp(24), dp(10), dp(24), dp(10));
        retryBtn.setVisibility(View.GONE);
        retryBtn.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                hasMainError = false;
                pageLoaded = false;
                retryBtn.setVisibility(View.GONE);
                progressBar.setVisibility(View.VISIBLE);
                progressBar.setProgress(15);
                statusView.setText("Reconnecting to Live Awards Portal...");
                webView.loadUrl(LIVE_URL);
            }
        });
        LinearLayout.LayoutParams btnLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
        );
        btnLp.topMargin = dp(18);
        col.addView(retryBtn, btnLp);

        FrameLayout.LayoutParams colLp = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.WRAP_CONTENT
        );
        colLp.gravity = Gravity.CENTER;
        overlay.addView(col, colLp);
        return overlay;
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

        // Pulsing halo ring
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

        // Staggered Title + Subtitle entrance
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
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
            CookieManager.getInstance().setAcceptCookie(true);
            CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
                String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();

                if ((scheme.equals("https") || scheme.equals("http")) &&
                        (host.equals(LIVE_HOST) || host.endsWith(".supabase.co"))) {
                    return false;
                }

                // External intents (UPI payment apps, WhatsApp, Call, Email, Social)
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
                    // Check whether React app mounted vs Render cold-start placeholder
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
                                        // Render waking up or React hydrating: re-check briefly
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
                    hasMainError = true;
                    progressBar.setVisibility(View.GONE);
                    statusView.setText("No internet connection. Please connect to mobile data/Wi-Fi and retry.");
                    retryBtn.setVisibility(View.VISIBLE);
                    splashOverlay.setVisibility(View.VISIBLE);
                    splashOverlay.setAlpha(1f);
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
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
