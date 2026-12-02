# Keep the JavaScript bridge used by the website inside the app.
-keepclassmembers class fr.dysonnestbox.app.NestboxBridge {
    @android.webkit.JavascriptInterface <methods>;
}
