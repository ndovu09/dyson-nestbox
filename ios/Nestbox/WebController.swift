// The school's Dyson Nestbox in a WKWebView, and window.NestboxApp: what the website may ask the app to do.
// Every request from the page is checked against the school that is open, so a page from anywhere else
// gets nothing. Links to other websites open in Safari.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import UIKit
import WebKit

/// WKUserContentController keeps its handlers alive; this breaks the cycle.
private final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ t: WKScriptMessageHandler) { target = t }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { target?.userContentController(c, didReceive: m) }
}

@MainActor
final class WebController: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKDownloadDelegate {
    weak var model: AppModel?
    let webView: WKWebView
    private(set) var origin: String?
    private var downloads: [ObjectIdentifier: URL] = [:]

    override init() {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .default()
        cfg.applicationNameForUserAgent = userAgentApp
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.defaultWebpagePreferences.preferredContentMode = .mobile
        webView = WKWebView(frame: .zero, configuration: cfg)
        super.init()
        cfg.userContentController.add(WeakHandler(self), name: "nestbox")
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.contentInsetAdjustmentBehavior = .automatic
        let refresh = UIRefreshControl()
        refresh.addTarget(self, action: #selector(pulled(_:)), for: .valueChanged)
        webView.scrollView.refreshControl = refresh
        if #available(iOS 16.4, *) { webView.isInspectable = false }
    }

    @objc private func pulled(_ r: UIRefreshControl) { reload() }

    func open(origin o: String, url: String) {
        if origin != o {
            origin = o
            let ucc = webView.configuration.userContentController
            ucc.removeAllUserScripts()
            ucc.addUserScript(WKUserScript(source: Self.shim(origin: o), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        load(url)
    }

    func load(_ url: String) {
        guard let u = URL(string: url), let o = origin, sameOrigin(u, o) else { return }
        webView.load(URLRequest(url: u))
    }

    func reload() {
        model?.offline = false
        if webView.url == nil, let o = origin { load(o + "/") } else { webView.reload() }
    }

    func close() {
        origin = nil
        webView.configuration.userContentController.removeAllUserScripts()
        webView.loadHTMLString("", baseURL: nil)
    }

    private func sameOrigin(_ u: URL, _ o: String) -> Bool {
        guard let scheme = u.scheme?.lowercased(), scheme == "https", let host = u.host?.lowercased() else { return false }
        let port = (u.port != nil && u.port != 443) ? ":\(u.port!)" : ""
        return "https://\(host)\(port)" == o
    }

    private func openOutside(_ u: URL) {
        guard ["https", "http", "mailto", "tel"].contains(u.scheme?.lowercased() ?? "") else { return }
        UIApplication.shared.open(u)
    }

    // ---- window.NestboxApp ------------------------------------------------------------------------------------
    /// The same functions the Android app offers (see android/…/NestboxBridge.kt), so the website needs no changes.
    /// Answers that must be immediate (is it on?) come from values set when the page loads.
    static func shim(origin: String) -> String {
        let token = NewsStore.token(origin)
        let state: [String: Any] = ["version": appVersionCode, "available": true, "enabled": token != nil, "token": token ?? ""]
        let stateJson = String(data: (try? JSONSerialization.data(withJSONObject: state)) ?? Data("{}".utf8), encoding: .utf8) ?? "{}"
        let originJson = String(data: (try? JSONSerialization.data(withJSONObject: [origin])) ?? Data("[\"\"]".utf8), encoding: .utf8) ?? "[\"\"]"
        return """
        (function () {
          if (location.origin !== \(originJson)[0] || window.NestboxApp) return;
          var st = \(stateJson);
          function post(fn, args) { try { window.webkit.messageHandlers.nestbox.postMessage({ fn: fn, args: args || [] }); } catch (e) {} }
          var app = {
            platform: function () { return 'ios'; },
            appVersion: function () { return st.version; },
            openExternal: function (u) { post('openExternal', [String(u)]); },
            scanQr: function () { post('scanQr'); },
            switchSchool: function () { post('switchSchool'); },
            notificationsAvailable: function () { return st.available; },
            notificationsEnabled: function () { return st.enabled; },
            enableNotifications: function (token, since) { st.enabled = true; st.token = String(token); post('enableNotifications', [String(token), String(since)]); },
            disableNotifications: function () { var t = st.token; st.enabled = false; st.token = ''; post('disableNotifications'); return t; },
            signedOut: function () { return app.disableNotifications(); },
            addToCalendar: function (json) { post('addToCalendar', [String(json)]); return true; },
            setUser: function (id) { post('setUser', [String(id || '')]); },
            openCapture: function () { post('openCapture'); },
            printPage: function (path, title) {
              if (typeof path !== 'string' || path.charAt(0) !== '/' || path.charAt(1) === '/') return false;
              post('printPage', [path, String(title || '')]); return true;
            }
          };
          window.NestboxApp = app;
        })();
        """
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.isMainFrame, let o = origin else { return }
        let so = m.frameInfo.securityOrigin
        let port = (so.port != 0 && so.port != 443) ? ":\(so.port)" : ""
        guard so.protocol == "https", "https://\(so.host)\(port)" == o else { return }
        guard let body = m.body as? [String: Any], let fn = body["fn"] as? String else { return }
        let args = (body["args"] as? [Any])?.compactMap { $0 as? String } ?? []
        switch fn {
        case "openExternal":
            if let s = args.first, s.hasPrefix("https://"), let u = URL(string: s) { openOutside(u) }
        case "scanQr":
            model?.sheet = .scan
        case "switchSchool":
            model?.showSchools()
        case "enableNotifications":
            guard args.count == 2, args[0].count >= 20 else { return }
            NewsStore.enable(o, token: args[0], since: args[1])
            News.requestPermission()
            News.schedule()
        case "disableNotifications":
            NewsStore.disable(o)
            News.schedule()
        case "setUser":
            // The website says who is signed in (a number, or "" after signing out), so captures go to the right person.
            let id = args.first ?? ""
            guard id.count <= 20, id.allSatisfy({ $0.isNumber }) else { return }
            CaptureStore.setUser(o, id.isEmpty ? nil : id)
            if !id.isEmpty { Task { await model?.uploadCaptures() } }
        case "openCapture":
            model?.openCapture()
        case "addToCalendar":
            if let json = args.first, json.count < 20000 { CalendarAdder.shared.add(json) }
        case "printPage":
            if args.count == 2, let u = URL(string: o + args[0]) { Printer.shared.print(u, title: String(args[1].prefix(120))) }
        default:
            break
        }
    }

    // ---- Navigation: stay on the school's own site ------------------------------------------------------------
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, let o = origin else { decisionHandler(.cancel); return }
        let scheme = url.scheme?.lowercased() ?? ""
        if scheme == "dysonnestbox" { model?.handleConnectLink(url.absoluteString); decisionHandler(.cancel); return }
        if ["about", "blob", "data"].contains(scheme) { decisionHandler(.allow); return }
        if action.shouldPerformDownload { decisionHandler(.download); return }
        if sameOrigin(url, o) {
            if action.targetFrame == nil { webView.load(action.request); decisionHandler(.cancel); return } // target=_blank
            decisionHandler(.allow); return
        }
        // Another website: frames inside the page may load it (embedded videos the school allows); the page itself never leaves.
        if let frame = action.targetFrame, !frame.isMainFrame { decisionHandler(.allow); return }
        openOutside(url)
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        let disposition = (response.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition") ?? ""
        if !response.canShowMIMEType || disposition.lowercased().hasPrefix("attachment") { decisionHandler(.download) } else { decisionHandler(.allow) }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.scrollView.refreshControl?.endRefreshing()
        model?.offline = false
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        webView.scrollView.refreshControl?.endRefreshing()
        let e = error as NSError
        if e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled { return }
        if e.domain == "WebKitErrorDomain" && e.code == 102 { return } // "frame load interrupted" by a download
        model?.offline = true
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

    // ---- Downloads (exports, the Hatch pack, files): saved, then offered with the share sheet -----------------
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let safe = suggestedFilename.replacingOccurrences(of: "/", with: "_")
        let url = dir.appendingPathComponent(safe.isEmpty ? "download" : safe)
        downloads[ObjectIdentifier(download)] = url
        completionHandler(url)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let url = downloads.removeValue(forKey: ObjectIdentifier(download)) else { return }
        Share.file(url)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        downloads.removeValue(forKey: ObjectIdentifier(download))
    }

    // ---- Pop-ups, alerts and camera/microphone ------------------------------------------------------------------
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, let o = origin {
            if sameOrigin(url, o) { webView.load(action.request) } else { openOutside(url) }
        }
        return nil
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        if let top = Presenter.top() { top.present(a, animated: true) } else { completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: L("back"), style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        if let top = Presenter.top() { top.present(a, animated: true) } else { completionHandler(false) }
    }

    /// Camera and microphone for recording in the learning journal: only for the school's own pages. iOS then asks
    /// the person once (the texts are in InfoPlist.strings).
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor securityOrigin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        let port = (securityOrigin.port != 0 && securityOrigin.port != 443) ? ":\(securityOrigin.port)" : ""
        decisionHandler(securityOrigin.protocol == "https" && "https://\(securityOrigin.host)\(port)" == origin ? .grant : .deny)
    }
}
