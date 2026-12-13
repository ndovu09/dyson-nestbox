// Dyson Nestbox for iPhone and iPad (1.0.0, with website 1.13.0).
// A home for the school's own Dyson Nestbox: the website in a WKWebView, plus what a phone can add –
// QR set-up, several schools, notifications, the calendar, printing and saving files.
// No adverts, no tracking, no analytics: the app only talks to the school's own server.
// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
import SwiftUI
import UserNotifications

@main
struct NestboxApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @StateObject private var model = AppModel.shared

    var body: some Scene {
        WindowGroup {
            RootView().environmentObject(model)
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        News.register()
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    /// Tapping a notification opens that school.
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        let origin = response.notification.request.content.userInfo["origin"] as? String
        Task { @MainActor in
            if let origin { AppModel.shared.openFromNotification(origin) }
            completionHandler()
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .list])
    }
}
