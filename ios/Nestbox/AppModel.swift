// What the app is showing, and the steps between screens: set-up, "is this your school?", the list of schools,
// and the school's Dyson-Nestbox itself.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import SwiftUI
import Network

struct Pending: Identifiable {
    let school: School
    let target: String
    var id: String { school.origin }
}

enum Sheet: Identifiable {
    case scan
    case confirm(Pending)
    case about
    case capture
    var id: String {
        switch self {
        case .capture: return "capture"
        case .scan: return "scan"
        case .confirm(let p): return "confirm:" + p.id
        case .about: return "about"
        }
    }
}

@MainActor
final class AppModel: ObservableObject {
    static let shared = AppModel()

    enum Screen { case setup, schools, web }

    @Published var schools: [School] = SchoolStore.all()
    @Published var current: School?
    @Published var screen: Screen = .setup
    @Published var sheet: Sheet?
    @Published var busy = false
    @Published var error: String?
    @Published var offline = false
    /// "Capture now, add later" (Capture.swift): what is waiting to be uploaded.
    @Published var captures: [Captured] = []
    private let pathMonitor = NWPathMonitor()

    let web: WebController

    init() {
        web = WebController()
        web.model = self
        captures = CaptureStore.all()
        // When the connection comes back, send what was captured offline.
        pathMonitor.pathUpdateHandler = { [weak self] path in
            guard path.status == .satisfied else { return }
            Task { @MainActor in await self?.uploadCaptures() }
        }
        pathMonitor.start(queue: DispatchQueue(label: "nestbox.path"))
        if let last = SchoolStore.last, let s = schools.first(where: { $0.origin == last }) {
            connect(s)
        } else if !schools.isEmpty {
            screen = .schools
        }
    }

    var currentOrigin: String? { current?.origin }

    func connect(_ s: School, url: String? = nil) {
        current = s
        SchoolStore.last = s.origin
        offline = false
        error = nil
        web.open(origin: s.origin, url: url ?? s.origin + "/")
        screen = .web
        refreshBranding(s)
    }

    func connectTyped(_ text: String) {
        guard let origin = normaliseServer(text) else { error = L("err_address"); return }
        lookUpAndConfirm(origin, target: origin + "/")
    }

    func useDefault() { lookUpAndConfirm(defaultServer, target: defaultServer + "/") }

    /// A QR code from the school: a sign-in link, a class link, or just the address.
    func handleScanned(_ text: String) {
        sheet = nil
        guard let origin = normaliseServer(text) else { error = L("err_address"); return }
        let target = text.lowercased().hasPrefix("https://") ? text : origin + "/"
        if origin == current?.origin { web.load(target); screen = .web; return }
        lookUpAndConfirm(origin, target: target)
    }

    /// dysonnestbox://connect?server=… links from the school's website or a letter.
    func handleConnectLink(_ link: String) {
        guard let origin = normaliseServer(link) else { error = L("err_address"); return }
        lookUpAndConfirm(origin, target: origin + "/")
    }

    private func lookUpAndConfirm(_ origin: String, target: String) {
        busy = true
        error = nil
        Task {
            let r = await lookUpSchool(origin)
            busy = false
            switch r {
            case .found(let s):
                if s.origin == current?.origin { connect(s, url: target) } else { sheet = .confirm(Pending(school: s, target: target)) }
            case .notNestbox: error = L("err_not_nestbox")
            case .tooOld: error = L("err_too_old")
            case .unreachable: error = L("err_unreachable")
            }
        }
    }

    func accept(_ p: Pending) {
        sheet = nil
        SchoolStore.upsert(p.school)
        schools = SchoolStore.all()
        connect(p.school, url: p.target)
    }

    func remove(_ s: School) {
        SchoolStore.remove(s.origin)
        NewsStore.disable(s.origin)
        schools = SchoolStore.all()
        if current?.origin == s.origin {
            current = nil
            SchoolStore.last = nil
            web.close()
            screen = schools.isEmpty ? .setup : .schools
        }
    }

    func refreshCaptures() { captures = CaptureStore.all() }
    func openCapture() { refreshCaptures(); sheet = .capture }

    @discardableResult
    func uploadCaptures() async -> Int {
        guard let o = current?.origin, !CaptureStore.forOrigin(o).isEmpty else { return 0 }
        let n = await CaptureStore.upload(origin: o)
        refreshCaptures()
        if n > 0 { web.webView.evaluateJavaScript("window.nestboxCaptured && window.nestboxCaptured(\(n))", completionHandler: nil) }
        return n
    }

    func showSchools() { screen = schools.isEmpty ? .setup : .schools }
    func addSchool() { error = nil; screen = .setup }

    func openFromNotification(_ origin: String) {
        guard let s = schools.first(where: { $0.origin == origin }) else { return }
        if s.origin == current?.origin { web.reload(); screen = .web } else { connect(s) }
    }

    private func refreshBranding(_ s: School) {
        Task {
            guard case .found(let fresh) = await lookUpSchool(s.origin), fresh != s, fresh.origin == current?.origin else { return }
            SchoolStore.upsert(fresh)
            schools = SchoolStore.all()
            current = fresh
        }
    }
}

extension Color {
    /// "#1e4fd6" → Color, or nil.
    init?(hex: String?) {
        guard let h = hex, h.count == 7, h.hasPrefix("#"), let v = UInt32(h.dropFirst(), radix: 16) else { return nil }
        self.init(red: Double((v >> 16) & 0xff) / 255, green: Double((v >> 8) & 0xff) / 255, blue: Double(v & 0xff) / 255)
    }
}
