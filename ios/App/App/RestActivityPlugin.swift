import Foundation
import UIKit
import ActivityKit
import Capacitor

@objc(RestActivityPlugin)
public class RestActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RestActivityPlugin"
    public let jsName = "RestActivity"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name:"sync", returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"pending", returnType:CAPPluginReturnPromise),
        CAPPluginMethod(name:"ack", returnType:CAPPluginReturnPromise)
    ]
    public override func load() {
        NotificationCenter.default.addObserver(self,selector:#selector(didLog),name:Notification.Name("mf.liveSet"),object:nil)
    }
    @objc private func didLog() { notifyListeners("recorded",data:[:]) }
    @objc func pending(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["rows": UserDefaults.standard.array(forKey:"mf.restQueue") ?? []])
        }
    }
    @objc func ack(_ call:CAPPluginCall) {
        DispatchQueue.main.async {
            let prefs=UserDefaults.standard
            let rows=prefs.array(forKey:"mf.restQueue") as? [[String:Any]] ?? []
            prefs.set(rows.filter { ($0["ts"] as? Double) != call.getDouble("ts") },forKey:"mf.restQueue")
            call.resolve()
        }
    }
    @objc func sync(_ call:CAPPluginCall) {
        guard #available(iOS 16.2,*) else { call.resolve(); return }
        Task { @MainActor in
            let live = Activity<RestAttributes>.activities
            let last = call.getDouble("last") ?? 0
            let seconds = max(30,min(600,call.getInt("seconds") ?? 180))
            let state = RestAttributes.ContentState(last:last,seconds:seconds,weight:call.getDouble("weight") ?? 0,
                reps:call.getInt("reps") ?? 1,count:call.getInt("count") ?? 1)
            let attr = RestAttributes(label:call.getString("label") ?? "MyoForge",workout:call.getInt("workout") ?? 0,
                exercise:call.getInt("exercise") ?? 0,unit:call.getString("unit") ?? "kg",canLog:call.getBool("canLog") ?? false,
                done:call.getString("done") ?? "", next:call.getString("next") ?? "", log:call.getString("log") ?? "", rest:call.getString("rest") ?? "")
            var kept=false
            for a in live {
                if last>0 && !kept && a.attributes.exercise==attr.exercise && a.attributes.workout==attr.workout &&
                    a.attributes.canLog==attr.canLog && a.attributes.unit==attr.unit && a.attributes.label==attr.label {
                    var next=state
                    if a.content.state.last == last {
                        next.weight=a.content.state.weight; next.reps=a.content.state.reps
                    }
                    if a.content.state.last <= last && next != a.content.state {
                        await a.update(ActivityContent(state:next,staleDate:next.end))
                    }
                    kept=true
                } else {
                    await a.end(nil,dismissalPolicy:.immediate)
                }
            }
            if !kept && last>0 && state.end > Date() && ActivityAuthorizationInfo().areActivitiesEnabled && UIApplication.shared.applicationState == .active {
                do {
                    _ = try Activity<RestAttributes>.request(attributes:attr,content:ActivityContent(state:state,staleDate:state.end),pushType:nil)
                } catch { call.reject(error.localizedDescription); return }
            }
            call.resolve()
        }
    }
}
