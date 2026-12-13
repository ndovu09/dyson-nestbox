// Things the website asks the phone to do: add to the calendar, print, and share a downloaded file.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import UIKit
import WebKit
import EventKit
import EventKitUI

enum Presenter {
    /// The screen in front, to show a dialog on.
    static func top() -> UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let window = scenes.flatMap { $0.windows }.first { $0.isKeyWindow } ?? scenes.first?.windows.first
        var vc = window?.rootViewController
        while let next = vc?.presentedViewController { vc = next }
        return vc
    }
}

enum Share {
    /// The share sheet for a downloaded file: save to Files, send by email, open in another app…
    static func file(_ url: URL) {
        guard let top = Presenter.top() else { return }
        let vc = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if let pop = vc.popoverPresentationController { // iPad
            pop.sourceView = top.view
            pop.sourceRect = CGRect(x: top.view.bounds.midX, y: top.view.bounds.midY, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        top.present(vc, animated: true)
    }
}

/// "Add to my calendar": the calendar's own editor, filled in. The person saves it there themselves.
/// On iOS 17 and later the app needs no calendar permission for this and reads nothing from the calendar.
final class CalendarAdder: NSObject, EKEventEditViewDelegate {
    static let shared = CalendarAdder()
    private let store = EKEventStore()

    func add(_ json: String) {
        guard let data = json.data(using: .utf8), let o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return }
        let show = { [self] in
            let ev = EKEvent(eventStore: store)
            ev.title = (o["title"] as? String) ?? ""
            ev.location = o["place"] as? String
            ev.notes = o["details"] as? String
            let start = (o["start"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) } ?? Date()
            let end = (o["end"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) } ?? start.addingTimeInterval(3600)
            ev.startDate = start
            ev.endDate = end > start ? end : start.addingTimeInterval(3600)
            ev.isAllDay = (o["allDay"] as? Bool) ?? false
            let vc = EKEventEditViewController()
            vc.eventStore = store
            vc.event = ev
            vc.editViewDelegate = self
            Presenter.top()?.present(vc, animated: true)
        }
        if #available(iOS 17.0, *) {
            show()
        } else {
            store.requestAccess(to: .event) { ok, _ in DispatchQueue.main.async { if ok { show() } } }
        }
    }

    func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
        controller.dismiss(animated: true)
    }
}

/// Print a page of the open school (the printable journal), or save it as a PDF from the print dialog.
/// The page is loaded with the same sign-in, out of sight, then handed to iOS printing.
final class Printer: NSObject, WKNavigationDelegate {
    static let shared = Printer()
    private var web: WKWebView?
    private var title = ""
    private var host = ""

    func print(_ url: URL, title: String) {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .default() // the same cookies, so the same sign-in
        cfg.applicationNameForUserAgent = userAgentApp
        let w = WKWebView(frame: CGRect(x: 0, y: 0, width: 794, height: 1123), configuration: cfg)
        w.alpha = 0.01
        w.isUserInteractionEnabled = false
        w.navigationDelegate = self
        Presenter.top()?.view.insertSubview(w, at: 0)
        web = w
        self.title = title
        host = url.host ?? ""
        w.load(URLRequest(url: url))
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // Give the page's own script a moment to draw the journal.
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
            guard let self, let w = self.web else { return }
            let info = UIPrintInfo(dictionary: nil)
            info.outputType = .general
            info.jobName = self.title
            let pc = UIPrintInteractionController.shared
            pc.printInfo = info
            pc.printFormatter = w.viewPrintFormatter()
            pc.present(animated: true) { _, _, _ in
                w.removeFromSuperview()
                self.web = nil
            }
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        webView.removeFromSuperview()
        web = nil
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        // Only the page asked for; nothing else may load in the hidden view.
        decisionHandler(action.targetFrame?.isMainFrame == false || action.request.url?.host == host ? .allow : .cancel)
    }
}
