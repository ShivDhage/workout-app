import ActivityKit
import ExpoModulesCore
import Foundation
import WidgetKit

public class LockScreenModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LockScreen")

    // Shows the running workout, or updates it. Returns false when Live Activities are turned off.
    AsyncFunction("show") { (workout: String, started: Double, stateJson: String) async throws -> Bool in
      guard ActivityAuthorizationInfo().areActivitiesEnabled else { return false }
      let state = try JSONDecoder().decode(
        WorkoutActivityAttributes.ContentState.self, from: Data(stateJson.utf8))
      // Going stale is what turns the finished countdown into "Go".
      let stale = state.restEnd.map { Date(timeIntervalSince1970: $0) }
      let content = ActivityContent(state: state, staleDate: stale)
      for activity in Activity<WorkoutActivityAttributes>.activities {
        if activity.attributes.started == started
          && (activity.activityState == .active || activity.activityState == .stale) {
          await activity.update(content)
          return true
        }
        await activity.end(nil, dismissalPolicy: .immediate)
      }
      _ = try Activity<WorkoutActivityAttributes>.request(
        attributes: WorkoutActivityAttributes(workout: workout, started: started),
        content: content,
        pushType: nil)
      return true
    }

    AsyncFunction("hide") { () async -> Void in
      for activity in Activity<WorkoutActivityAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
    }

    // Reaches the widget only when the app was signed with its App Group.
    AsyncFunction("setWeek") { (group: String, weekJson: String) -> Void in
      UserDefaults(suiteName: group)?.set(weekJson, forKey: "week")
      WidgetCenter.shared.reloadAllTimelines()
    }
  }
}
