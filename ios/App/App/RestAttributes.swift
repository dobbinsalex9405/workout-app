import Foundation
import ActivityKit
import AppIntents
import UserNotifications

@available(iOS 16.2, *)
struct RestAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var last: Double
        var seconds: Int
        var weight: Double
        var reps: Int
        var count: Int
        var end: Date { Date(timeIntervalSince1970: last / 1000 + Double(seconds)) }
    }
    var token = UUID().uuidString
    let label: String
    let workout: Int
    let exercise: Int
    let unit: String
    let canLog: Bool
    let done: String
    let next: String
    let log: String
    let rest: String
}

// LiveActivityIntent executes in the app process. Never write to WebKit files from Swift.
@available(iOS 17.0, *)
struct AdjustRest: LiveActivityIntent {
    static var title: LocalizedStringResource = "MyoForge"
    static var openAppWhenRun: Bool = false
    static var authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication
    @Parameter(title:"Activity") var activityID: String
    @Parameter(title:"Revision") var revision: Double
    @Parameter(title:"Action") var action: String
    init() {}
    init(_ id:String, _ stamp:Double, _ op:String) {
        activityID=id; revision=stamp; action=op
    }
    @MainActor private static var updating = false
    @MainActor func perform() async throws -> some IntentResult {
        guard !Self.updating, let a = Activity<RestAttributes>.activities.first(where: { $0.attributes.token == activityID }),
              a.attributes.canLog, a.content.state.last == revision,
              Date().timeIntervalSince1970 - revision/1000 < 3600 else { return .result() }
        Self.updating = true
        defer { Self.updating = false }
        var s = a.content.state
        let attr = a.attributes
        let step = attr.unit == "lb" ? 5.0 : 2.5
        switch action {
        case "w+": s.weight = min(9999,s.weight+step)
        case "w-": s.weight = max(0,s.weight-step)
        case "r+": s.reps = min(999,s.reps+1)
        case "r-": s.reps = max(1,s.reps-1)
        case "log":
            let stamp = floor(Date().timeIntervalSince1970*1000)
            let prefs = UserDefaults.standard
            guard stamp-revision > 3000, prefs.double(forKey:"mf.lastConsumed") != revision else { return .result() }
            let row: [String:Any] = ["workout":attr.workout,"exercise":attr.exercise,"weight":s.weight,
              "unit":attr.unit,"reps":s.reps,"ts":stamp,"previous":revision]
            var rows = prefs.array(forKey:"mf.restQueue") as? [[String:Any]] ?? []
            rows.append(row)
            prefs.set(rows,forKey:"mf.restQueue")
            prefs.set(revision,forKey:"mf.lastConsumed")
            s.last = stamp; s.count += 1
            let content = UNMutableNotificationContent()
            content.title = attr.done; content.body = attr.next; content.sound = .default
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval:Double(s.seconds), repeats:false)
            try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier:"7001", content:content, trigger:trigger))
            NotificationCenter.default.post(name:Notification.Name("mf.liveSet"), object:nil)
        default: return .result()
        }
        await a.update(ActivityContent(state:s, staleDate:s.end))
        return .result()
    }
}
