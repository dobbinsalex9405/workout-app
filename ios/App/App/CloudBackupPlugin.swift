import Foundation
import Capacitor

/// Restore only. Older beta versions stored compressed logs in backup.v1.
@objc(CloudBackupPlugin)
public class CloudBackupPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CloudBackupPlugin"
    public let jsName = "CloudBackup"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise)
    ]

    private let store = NSUbiquitousKeyValueStore.default

    override public func load() {
        NotificationCenter.default.addObserver(
            self, selector: #selector(changedExternally(_:)),
            name: NSUbiquitousKeyValueStore.didChangeExternallyNotification, object: store)
        store.synchronize()
    }

    /// iCloud delivered a newer copy (for example right after reinstalling): tell the web side.
    @objc func changedExternally(_ note: Notification) {
        let reason = note.userInfo?[NSUbiquitousKeyValueStoreChangeReasonKey] as? Int ?? -1
        notifyListeners("changed", data: ["reason": reason])
    }

    @objc func status(_ call: CAPPluginCall) {
        call.resolve(["signedIn": FileManager.default.ubiquityIdentityToken != nil])
    }

    @objc func read(_ call: CAPPluginCall) {
        store.synchronize()
        guard let packed = store.data(forKey: "backup.v1") else {
            call.resolve([:])
            return
        }
        guard let raw = try? (packed as NSData).decompressed(using: .zlib) as Data,
              let text = String(data: raw, encoding: .utf8) else {
            call.reject("The iCloud backup could not be read")
            return
        }
        call.resolve([
            "data": text,
            "at": store.double(forKey: "backup.at"),
            "workouts": store.longLong(forKey: "backup.workouts"),
            "bytes": packed.count
        ])
    }
}
