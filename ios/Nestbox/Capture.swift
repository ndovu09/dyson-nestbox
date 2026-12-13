// "Capture now, add later" (website 1.15.0): photos and voice recordings taken in the app with no connection at
// all. They wait in the app's private storage (not in Photos, excluded from iCloud backup) and are uploaded as soon
// as the phone is online and the same person is signed in. On the website (📷 Captured on this phone) they then
// choose the child and add them to the nest. The phone never holds names or class lists – only the pictures and
// sounds, and only until they are uploaded. Same design as android/…/Capture.kt.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import SwiftUI
import UIKit
import AVFoundation
import WebKit

struct Captured: Codable, Identifiable, Equatable {
    var id: String
    var origin: String
    var userId: String
    var kind: String      // "photo" or "audio"
    var file: String
    var createdAt: Date
    var error: String?
}

enum CaptureStore {
    static var dir: URL = {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        var d = base.appendingPathComponent("capture", isDirectory: true)
        try? FileManager.default.createDirectory(at: d, withIntermediateDirectories: true)
        var values = URLResourceValues(); values.isExcludedFromBackup = true
        try? d.setResourceValues(values)
        return d
    }()

    static func userFor(_ origin: String) -> String? { UserDefaults.standard.string(forKey: "capture.user:" + origin) }
    static func setUser(_ origin: String, _ id: String?) {
        if let id, !id.isEmpty { UserDefaults.standard.set(id, forKey: "capture.user:" + origin) } else { UserDefaults.standard.removeObject(forKey: "capture.user:" + origin) }
    }

    static func all() -> [Captured] {
        let files = (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? []
        let dec = JSONDecoder()
        return files.filter { $0.pathExtension == "json" }
            .compactMap { try? dec.decode(Captured.self, from: Data(contentsOf: $0)) }
            .filter { FileManager.default.fileExists(atPath: dir.appendingPathComponent($0.file).path) }
            .sorted { $0.createdAt < $1.createdAt }
    }
    static func forOrigin(_ origin: String) -> [Captured] { all().filter { $0.origin == origin } }

    /** capture-20261204-101500-ab12.jpg: the "capture-" start tells the server it came from here. */
    static func newFile(_ ext: String) -> URL {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyyMMdd-HHmmss"
        return dir.appendingPathComponent("capture-\(f.string(from: Date()))-\(UUID().uuidString.prefix(4).lowercased()).\(ext)")
    }

    @discardableResult
    static func add(origin: String, userId: String, kind: String, file: URL) -> Captured {
        let c = Captured(id: UUID().uuidString, origin: origin, userId: userId, kind: kind, file: file.lastPathComponent, createdAt: Date(), error: nil)
        save(c)
        return c
    }
    static func save(_ c: Captured) {
        if let data = try? JSONEncoder().encode(c) { try? data.write(to: dir.appendingPathComponent(c.id + ".json"), options: .completeFileProtection) }
    }
    static func remove(_ c: Captured) {
        try? FileManager.default.removeItem(at: dir.appendingPathComponent(c.file))
        try? FileManager.default.removeItem(at: dir.appendingPathComponent(c.id + ".json"))
    }

    /** Uploads what is waiting for the person signed in now. Returns how many arrived. */
    @MainActor
    static func upload(origin: String) async -> Int {
        let items = forOrigin(origin).filter { $0.error == nil }
        guard !items.isEmpty, let host = URL(string: origin)?.host else { return 0 }
        let cookies = await WKWebsiteDataStore.default().httpCookieStore.allCookies()
            .filter { c in let d = c.domain.hasPrefix(".") ? String(c.domain.dropFirst()) : c.domain; return host == d || host.hasSuffix("." + d) }
        guard !cookies.isEmpty else { return 0 }
        let cookieHeader = HTTPCookie.requestHeaderFields(with: cookies)["Cookie"] ?? ""
        // Only for the same person who captured it: on a shared tablet, another pupil's photos wait for them.
        guard let meUrl = URL(string: origin + "/api/me"), let me = try? await getJson(meUrl, headers: ["Cookie": cookieHeader]),
              let user = me["user"] as? [String: Any], let uidNum = user["id"] as? NSNumber else { return 0 }
        let uid = uidNum.stringValue
        var sent = 0
        for item in items where item.userId == uid {
            let purpose = item.kind == "photo" ? "post_photo" : "post_audio"
            let name = item.file.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? item.file
            guard let url = URL(string: "\(origin)/api/files?purpose=\(purpose)&name=\(name)") else { continue }
            var req = URLRequest(url: url, timeoutInterval: 120)
            req.httpMethod = "POST"
            req.setValue(cookieHeader, forHTTPHeaderField: "Cookie")
            req.setValue("1", forHTTPHeaderField: "X-Nestbox")
            req.setValue("application/octet-stream", forHTTPHeaderField: "Content-Type")
            req.setValue(userAgentApp, forHTTPHeaderField: "User-Agent")
            guard let result = try? await URLSession.shared.upload(for: req, fromFile: dir.appendingPathComponent(item.file), delegate: NoRedirect()) else { break } // offline again
            let status = (result.1 as? HTTPURLResponse)?.statusCode ?? 0
            if status == 200 { remove(item); sent += 1; continue }
            if status == 401 || status == 429 || status >= 500 || status == 0 { break } // try again later
            // For example consent_voice: the family has not agreed to recordings. Kept so the person can see why.
            var failed = item
            failed.error = ((try? JSONSerialization.jsonObject(with: result.0)) as? [String: Any])?["error"] as? String ?? "HTTP \(status)"
            save(failed)
        }
        return sent
    }
}

/** Voice recordings in AAC (.m4a), up to 5 minutes. */
final class VoiceRecorder: NSObject, ObservableObject {
    @Published var recording = false
    @Published var seconds = 0
    private var rec: AVAudioRecorder?
    private var timer: Timer?

    func start(onDenied: @escaping () -> Void) {
        AVAudioSession.sharedInstance().requestRecordPermission { ok in
            DispatchQueue.main.async {
                guard ok else { onDenied(); return }
                do {
                    try AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker])
                    try AVAudioSession.sharedInstance().setActive(true)
                    let url = CaptureStore.newFile("m4a")
                    let r = try AVAudioRecorder(url: url, settings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 44100, AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 64000])
                    r.record(forDuration: 300)
                    self.rec = r
                    self.recording = true
                    self.seconds = 0
                    self.timer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in self?.seconds += 1 }
                } catch { onDenied() }
            }
        }
    }

    /** Returns the finished file, or nil if nothing usable was recorded. */
    func stop() -> URL? {
        timer?.invalidate(); timer = nil
        recording = false
        guard let r = rec else { return nil }
        rec = nil
        r.stop()
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        let size = (try? FileManager.default.attributesOfItem(atPath: r.url.path)[.size] as? NSNumber)?.intValue ?? 0
        if size > 0 { return r.url }
        try? FileManager.default.removeItem(at: r.url)
        return nil
    }
}

/** The phone's camera, for one photo. */
struct CameraPicker: UIViewControllerRepresentable {
    var onPicked: (UIImage?) -> Void
    func makeCoordinator() -> Coordinator { Coordinator(onPicked: onPicked) }
    func makeUIViewController(context: Context) -> UIImagePickerController {
        let p = UIImagePickerController()
        p.sourceType = UIImagePickerController.isSourceTypeAvailable(.camera) ? .camera : .photoLibrary
        p.delegate = context.coordinator
        return p
    }
    func updateUIViewController(_ vc: UIImagePickerController, context: Context) {}

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let onPicked: (UIImage?) -> Void
        init(onPicked: @escaping (UIImage?) -> Void) { self.onPicked = onPicked }
        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            onPicked(info[.originalImage] as? UIImage)
        }
        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) { onPicked(nil) }
    }
}

struct CaptureView: View {
    @EnvironmentObject var model: AppModel
    @Environment(\.dismiss) private var dismiss
    @StateObject private var recorder = VoiceRecorder()
    @State private var camera = false
    @State private var message: String?

    private var origin: String? { model.current?.origin }
    private var signedIn: Bool { origin.flatMap { CaptureStore.userFor($0) } != nil }

    var body: some View {
        NavigationStack {
            List {
                Section(footer: Text(L("capture_after"))) {
                    Text(L("capture_intro"))
                    if !signedIn {
                        Text(L("capture_sign_in_first")).foregroundColor(.orange)
                    } else {
                        Button { camera = true } label: { Label(L("capture_photo"), systemImage: "camera") }.disabled(recorder.recording)
                        if recorder.recording {
                            Button(role: .destructive) { stopRecording() } label: {
                                Label("\(L("capture_stop")) \(recorder.seconds / 60):\(String(format: "%02d", recorder.seconds % 60))", systemImage: "stop.circle.fill")
                            }
                        } else {
                            Button { recorder.start { message = L("mic_denied") } } label: { Label(L("capture_record"), systemImage: "mic") }
                        }
                    }
                    if let message { Text(message).foregroundColor(.secondary) }
                }
                let list = model.captures.filter { $0.origin == origin }
                if !list.isEmpty {
                    Section(header: Text(L("capture_waiting", list.count))) {
                        ForEach(list) { c in
                            HStack(spacing: 12) {
                                if c.kind == "photo", let img = UIImage(contentsOfFile: CaptureStore.dir.appendingPathComponent(c.file).path) {
                                    Image(uiImage: img).resizable().scaledToFill().frame(width: 56, height: 56).clipShape(RoundedRectangle(cornerRadius: 8))
                                } else {
                                    Image(systemName: "waveform").font(.title2).frame(width: 56, height: 56)
                                }
                                VStack(alignment: .leading) {
                                    Text(c.createdAt.formatted(date: .abbreviated, time: .shortened))
                                    Text(c.error == "consent_voice" ? L("capture_err_voice") : c.error.map { L("capture_err_other", $0) } ?? L("capture_status_waiting"))
                                        .font(.caption).foregroundColor(c.error == nil ? .secondary : .red)
                                }
                            }
                            .swipeActions { Button(role: .destructive) { CaptureStore.remove(c); model.refreshCaptures() } label: { Label(L("capture_delete"), systemImage: "trash") } }
                        }
                        Button(L("capture_send_now")) { Task { let n = await model.uploadCaptures(); message = n > 0 ? L("capture_sent", n) : L("capture_not_sent") } }
                    }
                }
            }
            .navigationTitle(L("capture_title"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button(L("close")) { if recorder.recording { stopRecording() }; dismiss() } } }
            .sheet(isPresented: $camera) {
                CameraPicker { image in
                    camera = false
                    guard let image, let o = origin, let user = CaptureStore.userFor(o), let data = image.jpegData(compressionQuality: 0.85) else { return }
                    let url = CaptureStore.newFile("jpg")
                    if (try? data.write(to: url, options: .completeFileProtection)) != nil {
                        CaptureStore.add(origin: o, userId: user, kind: "photo", file: url)
                        model.refreshCaptures()
                        Task { await model.uploadCaptures() }
                    }
                }
                .ignoresSafeArea()
            }
            .onAppear { model.refreshCaptures() }
        }
    }

    private func stopRecording() {
        guard let url = recorder.stop(), let o = origin, let user = CaptureStore.userFor(o) else { return }
        CaptureStore.add(origin: o, userId: user, kind: "audio", file: url)
        model.refreshCaptures()
        Task { await model.uploadCaptures() }
    }
}
