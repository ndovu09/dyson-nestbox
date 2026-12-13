// Saved schools (servers), their branding, and checking that an address really is a Dyson-Nestbox.
// Nothing here leaves the device except the two public look-ups in lookUpSchool().
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import Foundation

/// The API version this app understands (the server's /.well-known/dyson-nestbox.json says the minimum it needs).
let apiVersion = 1
/// The app's version as the website sees it (window.NestboxApp.appVersion()).
let appVersionCode = Int(Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "1") ?? 1
let appVersionName = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"
let defaultServer = (Bundle.main.object(forInfoDictionaryKey: "NestboxDefaultServer") as? String) ?? "https://dyson-nestbox.fr"
let userAgentApp = "DysonNestboxApp/\(apiVersion) (iOS; \(appVersionName))"

/// Localised text from Localizable.strings, with %1$@ / %1$d arguments.
func L(_ key: String, _ args: CVarArg...) -> String {
    let format = NSLocalizedString(key, comment: "")
    return args.isEmpty ? format : String(format: format, arguments: args)
}

/// One Dyson-Nestbox installation the user has connected to, with the school's own branding.
struct School: Codable, Identifiable, Equatable {
    var origin: String          // https://nestbox.myschool.lu – scheme and host only
    var name: String
    var operatorName: String?
    var logoUrl: String?
    var primary: String?        // #RRGGBB chosen by the school
    var privacyUrl: String?
    var id: String { origin }
}

enum SchoolStore {
    private static let key = "schools.v1"
    static func all() -> [School] {
        guard let data = UserDefaults.standard.data(forKey: key) else { return [] }
        return (try? JSONDecoder().decode([School].self, from: data)) ?? []
    }
    static func save(_ list: [School]) {
        if let data = try? JSONEncoder().encode(list) { UserDefaults.standard.set(data, forKey: key) }
    }
    static func upsert(_ s: School) {
        var list = all().filter { $0.origin != s.origin }
        list.insert(s, at: 0)
        save(list)
    }
    static func remove(_ origin: String) { save(all().filter { $0.origin != origin }) }
    static var last: String? {
        get { UserDefaults.standard.string(forKey: "schools.last") }
        set { UserDefaults.standard.set(newValue, forKey: "schools.last") }
    }
}

/// Turns what someone typed or scanned into a server origin, or nil.
/// "nestbox.myschool.lu", "https://nestbox.myschool.lu/#/c/abc" → "https://nestbox.myschool.lu".
/// Only HTTPS is accepted: pupils' work never travels unencrypted.
func normaliseServer(_ input: String) -> String? {
    var s = input.trimmingCharacters(in: .whitespacesAndNewlines)
    if s.isEmpty { return nil }
    if s.lowercased().hasPrefix("dysonnestbox://") {
        guard let c = URLComponents(string: s), let server = c.queryItems?.first(where: { $0.name == "server" })?.value else { return nil }
        s = server
    }
    if !s.contains("://") { s = "https://" + s }
    guard let c = URLComponents(string: s), c.scheme?.lowercased() == "https",
          let host = c.host?.lowercased(), !host.isEmpty, !host.contains(" ") else { return nil }
    if let port = c.port, port != 443, port > 0, port < 65536 { return "https://\(host):\(port)" }
    return "https://\(host)"
}

/// Refuses redirects: a Dyson-Nestbox answers directly, and we never want to be sent somewhere else.
final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

enum Lookup {
    case found(School)
    case notNestbox
    case tooOld
    case unreachable(String)
}

private enum FetchError: Error { case status(Int), notJson }

func getJson(_ url: URL, headers: [String: String] = [:]) async throws -> [String: Any] {
    var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
    req.setValue("application/json", forHTTPHeaderField: "Accept")
    req.setValue(userAgentApp, forHTTPHeaderField: "User-Agent")
    for (k, v) in headers { req.setValue(v, forHTTPHeaderField: k) }
    let (data, response) = try await URLSession.shared.data(for: req, delegate: NoRedirect())
    let status = (response as? HTTPURLResponse)?.statusCode ?? 0
    guard status == 200 else { throw FetchError.status(status) }
    guard data.count < 200_000, let obj = try JSONSerialization.jsonObject(with: data) as? [String: Any] else { throw FetchError.notJson }
    return obj
}

private func absolute(_ origin: String, _ path: String?) -> String? {
    guard let p = path, !p.isEmpty else { return nil }
    if p.hasPrefix("https://") { return p }
    if p.hasPrefix("/") && !p.hasPrefix("//") { return origin + p }
    return nil
}

private func colour(_ theme: [String: Any]?, _ key: String) -> String? {
    guard let c = theme?[key] as? String, c.range(of: "^#[0-9a-fA-F]{6}$", options: .regularExpression) != nil else { return nil }
    return c
}

func lookUpSchool(_ origin: String) async -> Lookup {
    guard let wkUrl = URL(string: origin + "/.well-known/dyson-nestbox.json") else { return .notNestbox }
    let wk: [String: Any]
    do {
        wk = try await getJson(wkUrl)
    } catch FetchError.status(404), FetchError.notJson {
        return .notNestbox
    } catch {
        return .unreachable(error.localizedDescription)
    }
    guard ["Dyson Nestbox", "Dyson-Nestbox"].contains(wk["app"] as? String ?? "") else { return .notNestbox }
    if let min = wk["minAppVersion"] as? Int, min > apiVersion { return .tooOld }
    // The school this address belongs to (one server can host several schools, each on its own address).
    var pub: [String: Any]? = nil
    if let u = URL(string: origin + "/api/public/school") { pub = (try? await getJson(u))?["school"] as? [String: Any] }
    let first = (wk["schools"] as? [[String: Any]])?.first
    let s = pub ?? first
    let theme = s?["theme"] as? [String: Any]
    let name = (s?["name"] as? String) ?? (first?["name"] as? String) ?? origin.replacingOccurrences(of: "https://", with: "")
    return .found(School(origin: origin, name: name, operatorName: s?["operator"] as? String,
                         logoUrl: absolute(origin, s?["logoUrl"] as? String), primary: colour(theme, "primary"),
                         privacyUrl: (s?["privacyUrl"] as? String) ?? origin + "/#/privacy"))
}
