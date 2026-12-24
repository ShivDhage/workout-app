import ActivityKit

// Kept word for word in modules/lock-screen/ios and targets/widget. iOS matches the two by name and shape.
struct WorkoutActivityAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    /// The exercise that is next.
    var title: String
    /// Which set it is, with the weight and reps.
    var detail: String
    /// Sets done so far.
    var done: Int
    var total: Int
    /// The rest timer, in seconds since 1970. Both are missing when there is no rest.
    var restStart: Double?
    var restEnd: Double?
  }

  var workout: String
  /// When the workout began, in seconds since 1970.
  var started: Double
}
