import SwiftUI
import WidgetKit

@main
struct WorkoutWidgets: WidgetBundle {
  var body: some Widget {
    TodayWidget()
    WorkoutLiveActivity()
  }
}

/// The app's pink.
let brand = Color(red: 0.91, green: 0.2, blue: 0.45)
