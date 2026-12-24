import AppIntents
internal import ExpoAppIntents

// The app opens the screen that `name` stands for, in src/components/phone-extras.tsx.

struct StartWorkoutIntent: AppIntent {
  static let title: LocalizedStringResource = "Start Today's Workout"
  static let description = IntentDescription("Opens the app and starts the workout planned for today.")
  static let openAppWhenRun = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await AppIntentDispatcher.shared.dispatch(name: "start", params: [:])
    return .result()
  }
}

struct LogMealIntent: AppIntent {
  static let title: LocalizedStringResource = "Log a Meal"
  static let description = IntentDescription("Opens the app where you add food.")
  static let openAppWhenRun = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await AppIntentDispatcher.shared.dispatch(name: "meal", params: [:])
    return .result()
  }
}

struct LogWeightIntent: AppIntent {
  static let title: LocalizedStringResource = "Log Body Weight"
  static let description = IntentDescription("Opens the app where you add your weight.")
  static let openAppWhenRun = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await AppIntentDispatcher.shared.dispatch(name: "weight", params: [:])
    return .result()
  }
}

struct WorkoutShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: StartWorkoutIntent(),
      phrases: ["Start my workout in \(.applicationName)", "Start today's workout in \(.applicationName)"],
      shortTitle: "Start workout",
      systemImageName: "dumbbell.fill"
    )
    AppShortcut(
      intent: LogMealIntent(),
      phrases: ["Log a meal in \(.applicationName)"],
      shortTitle: "Log a meal",
      systemImageName: "fork.knife"
    )
    AppShortcut(
      intent: LogWeightIntent(),
      phrases: ["Log my weight in \(.applicationName)"],
      shortTitle: "Log weight",
      systemImageName: "scalemass.fill"
    )
  }
}
