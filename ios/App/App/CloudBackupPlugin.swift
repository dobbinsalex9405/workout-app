import Foundation
import Capacitor

/**
 * Automatic backup to the user's own iCloud (iCloud key-value storage).
 *
 * The workout data is JSON, compressed with zlib and stored under one key. Key-value storage
 * holds at most 1 MB per app, so `write` refuses anything bigger rather than failing silently.
 * It survives deleting the app and moving to a new iPhone signed in to the same Apple Account.
 * Only the user can read it; the developer never sees it.
 *
 * Without the iCloud entitlement (AltStore builds) the store still works, just locally.
 */
@objc(CloudBackupPlugin)
public class CloudBackupPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CloudBackupPlugin"
    public let jsName = "CloudBackup"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise)
    ]

    /// Stay well under Apple's 1 MB key-value quota (the date and count keys need room too).
    static let maxBytes = 1_000_000 - 16_384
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

    @objc func write(_ call: CAPPluginCall) {
        guard let text = call.getString("data"), let raw = text.data(using: .utf8) else {
            call.reject("No data")
            return
        }
        guard let packed = try? (raw as NSData).compressed(using: .zlib) as Data else {
            call.reject("Could not compress the backup")
            return
        }
        if packed.count > CloudBackupPlugin.maxBytes {
            call.reject("Backup is \(packed.count) bytes, over the iCloud limit", "TOO_LARGE")
            return
        }
        store.set(packed, forKey: "backup.v1")
        store.set(call.getDouble("at") ?? Date().timeIntervalSince1970 * 1000, forKey: "backup.at")
        store.set(call.getInt("workouts") ?? 0, forKey: "backup.workouts")
        let synced = store.synchronize()
        call.resolve(["bytes": packed.count, "synced": synced])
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
