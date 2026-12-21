import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions
                     launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let host = UIWindow(frame: UIScreen.main.bounds)
        host.rootViewController = UIViewController()
        host.makeKeyAndVisible()
        window = host
        return true
    }
}
