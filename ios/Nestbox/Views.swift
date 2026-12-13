// The app's own screens: set-up, "is this your school?", the list of schools, the school-branded bar above the
// Dyson-Nestbox, the offline screen and "About".
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import SwiftUI
import WebKit

struct RootView: View {
    @EnvironmentObject var model: AppModel
    @Environment(\.scenePhase) private var phase

    var body: some View {
        Group {
            switch model.screen {
            case .setup: SetupView()
            case .schools: SchoolsView()
            case .web: WebScreen()
            }
        }
        .sheet(item: $model.sheet) { sheet in
            switch sheet {
            case .scan: ScanSheet()
            case .confirm(let p): ConfirmView(pending: p)
            case .about: AboutView()
            case .capture: CaptureView()
            }
        }
        .onChange(of: phase) { p in
            if p == .background { News.schedule() }
            if p == .active { Task { await model.uploadCaptures() } }
        }
        .onOpenURL { url in model.handleConnectLink(url.absoluteString) }
    }
}

struct SetupView: View {
    @EnvironmentObject var model: AppModel
    @State private var address = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Image("Logo").resizable().frame(width: 84, height: 84).accessibilityLabel(L("nestbox_logo_desc"))
                Text(L("setup_title")).font(.title.bold())
                Text(L("setup_intro"))
                Button { model.sheet = .scan } label: {
                    Label(L("scan_qr"), systemImage: "qrcode.viewfinder").frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent).controlSize(.large)
                VStack(alignment: .leading, spacing: 6) {
                    Text(L("address_label")).font(.subheadline.bold())
                    TextField("nestbox.myschool.lu", text: $address)
                        .keyboardType(.URL).textContentType(.URL)
                        .textInputAutocapitalization(.never).autocorrectionDisabled()
                        .textFieldStyle(.roundedBorder).submitLabel(.go)
                        .onSubmit { model.connectTyped(address) }
                        .accessibilityLabel(L("address_label"))
                    Button(L("connect")) { model.connectTyped(address) }
                        .buttonStyle(.bordered).disabled(model.busy || address.trimmingCharacters(in: .whitespaces).isEmpty)
                }
                if model.busy { ProgressView(L("checking")) }
                if let e = model.error { Text(e).foregroundColor(.red).accessibilityAddTraits(.isStaticText) }
                Button(L("use_default")) { model.useDefault() }.disabled(model.busy)
                if !model.schools.isEmpty {
                    Button(L("schools_title")) { model.screen = .schools }
                }
                Text(L("setup_privacy")).font(.footnote).foregroundColor(.secondary)
            }
            .padding(24)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
    }
}

struct ScanSheet: View {
    @EnvironmentObject var model: AppModel
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            QRScannerView { text in model.handleScanned(text) }
                .ignoresSafeArea()
                .toolbar { ToolbarItem(placement: .cancellationAction) { Button(L("close")) { dismiss() } } }
        }
    }
}

struct SchoolLogo: View {
    let school: School
    var size: CGFloat = 44
    var body: some View {
        if let s = school.logoUrl, let u = URL(string: s) {
            AsyncImage(url: u) { img in img.resizable().scaledToFit() } placeholder: { Image("Logo").resizable() }
                .frame(width: size, height: size)
                .accessibilityHidden(true)
        } else {
            Image("Logo").resizable().frame(width: size, height: size).accessibilityHidden(true)
        }
    }
}

struct ConfirmView: View {
    @EnvironmentObject var model: AppModel
    let pending: Pending
    var body: some View {
        VStack(spacing: 18) {
            Text(L("confirm_title")).font(.title2.bold())
            SchoolLogo(school: pending.school, size: 96)
            Text(pending.school.name).font(.title3.bold()).multilineTextAlignment(.center)
            Text(pending.school.origin.replacingOccurrences(of: "https://", with: "")).foregroundColor(.secondary)
            if let op = pending.school.operatorName { Text(L("run_by", op)).font(.subheadline) }
            if let p = pending.school.privacyUrl, let u = URL(string: p) { Link(L("privacy_link"), destination: u) }
            Button { model.accept(pending) } label: { Text(L("continue_btn")).frame(maxWidth: .infinity) }
                .buttonStyle(.borderedProminent).controlSize(.large)
            Button(L("back")) { model.sheet = nil }
        }
        .padding(28)
        .presentationDetents([.medium, .large])
    }
}

struct SchoolsView: View {
    @EnvironmentObject var model: AppModel
    var body: some View {
        NavigationStack {
            List {
                Section(footer: Text(L("schools_intro"))) {
                    ForEach(model.schools) { s in
                        Button { model.connect(s) } label: {
                            HStack(spacing: 12) {
                                SchoolLogo(school: s)
                                VStack(alignment: .leading) {
                                    Text(s.name).font(.headline).foregroundColor(.primary)
                                    Text(s.origin.replacingOccurrences(of: "https://", with: "")).font(.caption).foregroundColor(.secondary)
                                }
                                Spacer()
                                if s.origin == model.current?.origin { Text(L("now_open")).font(.caption).foregroundColor(.secondary) }
                            }
                        }
                        .swipeActions {
                            Button(role: .destructive) { model.remove(s) } label: { Label(L("remove_school", s.name), systemImage: "trash") }
                        }
                    }
                }
                Section {
                    Button { model.addSchool() } label: { Label(L("add_school"), systemImage: "plus") }
                    Button { model.sheet = .scan } label: { Label(L("scan_qr"), systemImage: "qrcode.viewfinder") }
                }
            }
            .navigationTitle(L("schools_title"))
            .toolbar {
                ToolbarItem(placement: .primaryAction) { Button { model.sheet = .about } label: { Image(systemName: "info.circle") }.accessibilityLabel(L("menu_about")) }
                ToolbarItem(placement: .cancellationAction) {
                    if model.current != nil { Button(L("close")) { model.screen = .web } }
                }
            }
        }
    }
}

/// The school's Dyson-Nestbox, under a thin bar in the school's colour with its name and the app menu.
struct WebScreen: View {
    @EnvironmentObject var model: AppModel
    var body: some View {
        let bar = Color(hex: model.current?.primary) ?? Color(red: 0.12, green: 0.31, blue: 0.84)
        VStack(spacing: 0) {
            HStack(spacing: 10) {
                if let s = model.current { SchoolLogo(school: s, size: 28) }
                Text(model.current?.name ?? "Dyson-Nestbox").font(.headline).foregroundColor(.white).lineLimit(1)
                Spacer()
                Menu {
                    Button { model.openCapture() } label: { Label(L("capture_title"), systemImage: "camera.badge.clock") }
                    Button { model.sheet = .scan } label: { Label(L("menu_scan"), systemImage: "qrcode.viewfinder") }
                    Button { model.web.reload() } label: { Label(L("menu_reload"), systemImage: "arrow.clockwise") }
                    Button {
                        if let u = model.web.webView.url { UIApplication.shared.open(u) }
                    } label: { Label(L("menu_browser"), systemImage: "safari") }
                    Button { model.showSchools() } label: { Label(L("menu_schools"), systemImage: "building.2") }
                    Button { model.sheet = .about } label: { Label(L("menu_about"), systemImage: "info.circle") }
                } label: {
                    Image(systemName: "ellipsis.circle").font(.title2).foregroundColor(.white).frame(minWidth: 44, minHeight: 44)
                }
                .accessibilityLabel(L("menu"))
            }
            .padding(.horizontal, 12)
            .frame(minHeight: 48)
            .background(bar.ignoresSafeArea(edges: .top))
            ZStack {
                WebViewHost(webView: model.web.webView)
                if model.offline { OfflineView() }
            }
        }
    }
}

struct WebViewHost: UIViewRepresentable {
    let webView: WKWebView
    func makeUIView(context: Context) -> WKWebView { webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

struct OfflineView: View {
    @EnvironmentObject var model: AppModel
    var body: some View {
        VStack(spacing: 16) {
            Image(systemName: "wifi.slash").font(.system(size: 48)).foregroundColor(.secondary).accessibilityHidden(true)
            Text(L("offline_title", model.current?.name ?? "")).font(.title3.bold()).multilineTextAlignment(.center)
            Text(L("offline_text")).multilineTextAlignment(.center)
            Button(L("retry")) { model.web.reload() }.buttonStyle(.borderedProminent)
            // No connection is no reason to miss the moment: photos and recordings are sent later.
            Button { model.openCapture() } label: { Label(L("capture_title"), systemImage: "camera") }.buttonStyle(.bordered)
            Button(L("menu_schools")) { model.showSchools() }
        }
        .padding(28)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(.systemBackground))
    }
}

struct AboutView: View {
    @EnvironmentObject var model: AppModel
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Image("Logo").resizable().frame(width: 72, height: 72).accessibilityHidden(true)
                    Text(L("about_text", "\(appVersionName) (\(appVersionCode))"))
                    if let s = model.current { Text(L("connected_to", s.name, s.origin)).font(.subheadline).foregroundColor(.secondary) }
                    Link(L("source_code"), destination: URL(string: "https://codeberg.org/ndovu09/dyson-nestbox")!)
                    if let p = model.current?.privacyUrl, let u = URL(string: p) { Link(L("privacy_link"), destination: u) }
                }
                .padding(24)
            }
            .navigationTitle(L("about_title"))
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button(L("close")) { dismiss() } } }
        }
    }
}
