// Notifications without Apple's push service: when iOS lets it (usually every hour or so, more often for apps
// people open a lot), the app asks each school it has notifications turned on for "how many new things are
// there?" (server/routes/appnews.js). The key it uses can do nothing else. The notification shows only a number
// and the school's name – never names, pictures or messages.
// For quicker notifications on iPhone, families can also use the Home Screen web app with Web Push (1.13.0).
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import Foundation
import BackgroundTasks
import UserNotifications

enum NewsStore {
    private static let d = UserDefaults.standard
    private static let tokenPrefix = "news.token:"

    static func token(_ origin: String) -> String? { d.string(forKey: tokenPrefix + origin) }
    static func since(_ origin: String) -> String? { d.string(forKey: "news.since:" + origin) }
    static func origins() -> [String] {
        d.dictionaryRepresentation().keys.filter { $0.hasPrefix(tokenPrefix) }.map { String($0.dropFirst(tokenPrefix.count)) }
    }
    static func enable(_ origin: String, token: String, since: String) {
        d.set(token, forKey: tokenPrefix + origin)
        d.set(since, forKey: "news.since:" + origin)
    }
    static func setSince(_ origin: String, _ since: String) { d.set(since, forKey: "news.since:" + origin) }
    static func disable(_ origin: String) {
        d.removeObject(forKey: tokenPrefix + origin)
        d.removeObject(forKey: "news.since:" + origin)
    }
}

enum News {
    static let taskId = "fr.dysonnestbox.app.news"

    /// Must run before the app finishes launching.
    static func register() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: taskId, using: nil) { task in
            guard let refresh = task as? BGAppRefreshTask else { task.setTaskCompleted(success: false); return }
            schedule()
            let work = Task {
                await checkAll()
                refresh.setTaskCompleted(success: true)
            }
            refresh.expirationHandler = { work.cancel() }
        }
    }

    static func schedule() {
        if NewsStore.origins().isEmpty {
            BGTaskScheduler.shared.cancel(taskRequestWithIdentifier: taskId)
            return
        }
        let r = BGAppRefreshTaskRequest(identifier: taskId)
        r.earliestBeginDate = Date(timeIntervalSinceNow: 30 * 60)
        try? BGTaskScheduler.shared.submit(r)
    }

    static func requestPermission() {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in }
    }

    static func checkAll() async {
        for o in NewsStore.origins() {
            if Task.isCancelled { return }
            await check(o)
        }
    }

    private static func check(_ origin: String) async {
        guard let token = NewsStore.token(origin), var c = URLComponents(string: origin + "/api/app/news") else { return }
        if let s = NewsStore.since(origin) { c.queryItems = [URLQueryItem(name: "since", value: s)] }
        guard let url = c.url else { return }
        var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 20)
        req.setValue("NewsKey " + token, forHTTPHeaderField: "Authorization")
        req.setValue(userAgentApp, forHTTPHeaderField: "User-Agent")
        guard let result = try? await URLSession.shared.data(for: req, delegate: NoRedirect()),
              let status = (result.1 as? HTTPURLResponse)?.statusCode else { return }
        let data = result.0
        if status == 401 { NewsStore.disable(origin); return } // turned off on the server, or the account was closed
        guard status == 200, let obj = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return }
        let count = (obj["count"] as? NSNumber)?.intValue ?? 0
        let quiet = (obj["quiet"] as? Bool) ?? false
        if quiet { return } // staff: the school's quiet hours; the news arrives afterwards
        if let now = obj["now"] as? String { NewsStore.setSince(origin, now) }
        if count > 0 {
            let name = SchoolStore.all().first(where: { $0.origin == origin })?.name ?? origin
            show(origin: origin, school: name, count: count)
        }
    }

    private static func show(origin: String, school: String, count: Int) {
        let content = UNMutableNotificationContent()
        content.title = "Dyson-Nestbox"
        content.body = count == 1 ? L("news_one", count, school) : L("news_other", count, school)
        content.sound = .default
        content.threadIdentifier = origin
        content.userInfo = ["origin": origin]
        // One notification per school, replaced by the next one.
        let req = UNNotificationRequest(identifier: "news:" + origin, content: content, trigger: nil)
        UNUserNotificationCenter.current().add(req)
    }
}
