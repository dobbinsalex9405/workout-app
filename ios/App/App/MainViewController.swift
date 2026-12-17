import UIKit
import Capacitor

/// The app's web view controller. Exists only to register plugins that live in this app
/// (not in an npm package), which Capacitor can't find on its own.
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(CloudBackupPlugin())
        bridge?.registerPluginInstance(RestActivityPlugin())
    }
}
