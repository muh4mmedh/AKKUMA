import CoreLocation
import Flutter
import UIKit
import UserNotifications

/// Watches mosques with iOS region monitoring.
///
/// Apple provides no public API for apps to change the ringer / silent mode,
/// so on iPhone the app sends a reminder notification on arrival instead.
/// iOS relaunches the app in the background for region events, even when it
/// was closed, as long as "Always" location access is granted.
final class MosqueRegionMonitor: NSObject, CLLocationManagerDelegate {
  static let shared = MosqueRegionMonitor()

  // iOS lets one app monitor at most 20 regions.
  private let maxRegions = 20
  private let manager = CLLocationManager()
  private let defaults = UserDefaults.standard

  private override init() {
    super.init()
    manager.delegate = self
  }

  // MARK: Flutter channel

  func register(messenger: FlutterBinaryMessenger) {
    let channel = FlutterMethodChannel(name: "mosque_silent/native", binaryMessenger: messenger)
    channel.setMethodCallHandler { [weak self] call, result in
      guard let self = self else { return }
      switch call.method {
      case "getPermissionStatus":
        self.permissionStatus(result)
      case "requestLocation":
        self.manager.requestWhenInUseAuthorization()
        result(nil)
      case "requestBackgroundLocation":
        if self.manager.authorizationStatus == .authorizedWhenInUse {
          // iOS shows the "Change to Always Allow" prompt only once;
          // after that the user must pick "Always" in Settings.
          if self.defaults.bool(forKey: "askedAlways") {
            self.openSettings()
          } else {
            self.defaults.set(true, forKey: "askedAlways")
            self.manager.requestAlwaysAuthorization()
          }
        } else if self.manager.authorizationStatus == .notDetermined {
          self.manager.requestAlwaysAuthorization()
        } else {
          self.openSettings()
        }
        result(nil)
      case "requestNotifications":
        UNUserNotificationCenter.current().getNotificationSettings { settings in
          DispatchQueue.main.async {
            if settings.authorizationStatus == .notDetermined {
              UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
            } else {
              self.openSettings()
            }
            result(nil)
          }
        }
      case "openDndSettings":
        result(nil)  // Not applicable on iOS.
      case "saveConfig":
        if let args = call.arguments as? [String: Any] {
          self.defaults.set(args["enabled"] as? Bool ?? true, forKey: "ms_enabled")
          self.defaults.set(args["mode"] as? String ?? "vibrate", forKey: "ms_mode")
          self.defaults.set(args["radius"] as? Double ?? 100, forKey: "ms_radius")
        }
        result(nil)
      case "registerMosques":
        let list = call.arguments as? [[String: Any]] ?? []
        result(self.registerMosques(list))
      default:
        result(FlutterMethodNotImplemented)
      }
    }
  }

  private func permissionStatus(_ result: @escaping FlutterResult) {
    let status = manager.authorizationStatus
    UNUserNotificationCenter.current().getNotificationSettings { settings in
      DispatchQueue.main.async {
        result([
          "location": status == .authorizedWhenInUse || status == .authorizedAlways,
          "backgroundLocation": status == .authorizedAlways,
          "notifications": settings.authorizationStatus == .authorized,
          "dndAccess": true,
          "canChangeRinger": false,
        ])
      }
    }
  }

  private func openSettings() {
    if let url = URL(string: UIApplication.openSettingsURLString) {
      UIApplication.shared.open(url)
    }
  }

  // MARK: Regions

  private func registerMosques(_ list: [[String: Any]]) -> Int {
    for region in manager.monitoredRegions {
      manager.stopMonitoring(for: region)
    }
    guard defaults.object(forKey: "ms_enabled") as? Bool ?? true,
          CLLocationManager.isMonitoringAvailable(for: CLCircularRegion.self)
    else { return 0 }

    let radius = min(defaults.object(forKey: "ms_radius") as? Double ?? 100,
                     manager.maximumRegionMonitoringDistance)
    var names: [String: String] = [:]
    var count = 0
    // The list arrives sorted nearest first.
    for item in list.prefix(maxRegions) {
      guard let id = item["id"] as? String,
            let lat = item["latitude"] as? Double,
            let lng = item["longitude"] as? Double
      else { continue }
      let region = CLCircularRegion(
        center: CLLocationCoordinate2D(latitude: lat, longitude: lng),
        radius: radius,
        identifier: id)
      region.notifyOnEntry = true
      region.notifyOnExit = false
      manager.startMonitoring(for: region)
      names[id] = item["name"] as? String ?? "the mosque"
      count += 1
    }
    defaults.set(names, forKey: "ms_names")
    return count
  }

  func locationManager(_ manager: CLLocationManager, didEnterRegion region: CLRegion) {
    guard defaults.object(forKey: "ms_enabled") as? Bool ?? true else { return }
    let names = defaults.dictionary(forKey: "ms_names") as? [String: String] ?? [:]
    let name = names[region.identifier] ?? "the mosque"
    let mode = (defaults.string(forKey: "ms_mode") ?? "vibrate") == "silent" ? "silent" : "vibrate"

    let content = UNMutableNotificationContent()
    content.title = "You're at \(name)"
    content.body = "Please switch your iPhone to \(mode)."
    content.sound = .default
    let request = UNNotificationRequest(
      identifier: "mosque-\(region.identifier)", content: content, trigger: nil)
    UNUserNotificationCenter.current().add(request)
  }

  func locationManager(
    _ manager: CLLocationManager, monitoringDidFailFor region: CLRegion?, withError error: Error
  ) {
    NSLog("Mosque region monitoring failed for \(region?.identifier ?? "?"): \(error)")
  }
}
