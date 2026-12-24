import SwiftUI
import WidgetKit

struct PlannedDay: Codable {
  /// YYYY-MM-DD in local time.
  var date: String
  /// Empty on a rest day.
  var name: String
  var detail: String
}

struct TodayEntry: TimelineEntry {
  let date: Date
  /// Missing when the app has not shared its plan.
  let day: PlannedDay?
}

struct TodayProvider: TimelineProvider {
  func placeholder(in context: Context) -> TodayEntry {
    TodayEntry(date: .now, day: nil)
  }

  func getSnapshot(in context: Context, completion: @escaping (TodayEntry) -> Void) {
    completion(TodayEntry(date: .now, day: day(for: .now, in: readWeek())))
  }

  /// One entry a day, so it turns over at midnight without the app.
  func getTimeline(in context: Context, completion: @escaping (Timeline<TodayEntry>) -> Void) {
    let week = readWeek()
    let calendar = Calendar.current
    let midnight = calendar.startOfDay(for: .now)
    var entries = [TodayEntry(date: .now, day: day(for: .now, in: week))]
    for offset in 1..<7 {
      if let next = calendar.date(byAdding: .day, value: offset, to: midnight) {
        entries.append(TodayEntry(date: next, day: day(for: next, in: week)))
      }
    }
    completion(Timeline(entries: entries, policy: .atEnd))
  }

  private func readWeek() -> [PlannedDay] {
    guard
      let group = Bundle.main.object(forInfoDictionaryKey: "WorkoutAppGroup") as? String,
      let text = UserDefaults(suiteName: group)?.string(forKey: "week"),
      let week = try? JSONDecoder().decode([PlannedDay].self, from: Data(text.utf8))
    else { return [] }
    return week
  }

  private func day(for date: Date, in week: [PlannedDay]) -> PlannedDay? {
    let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
    let key = String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    return week.first { $0.date == key }
  }
}

struct TodayView: View {
  let entry: TodayEntry
  private var title: String {
    guard let day = entry.day else { return "Workout" }
    return day.name.isEmpty ? "Rest day" : day.name
  }
  private var detail: String {
    guard let day = entry.day else { return "Tap to start today's workout" }
    return day.name.isEmpty ? "Nothing planned" : day.detail
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Image(systemName: "dumbbell.fill").font(.title3).foregroundStyle(.white)
      Spacer(minLength: 0)
      Text("TODAY").font(.caption2.weight(.bold)).foregroundStyle(.white.opacity(0.8))
      Text(title).font(.headline).foregroundStyle(.white).lineLimit(2).minimumScaleFactor(0.8)
      Text(detail).font(.caption).foregroundStyle(.white.opacity(0.85)).lineLimit(2)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .containerBackground(for: .widget) {
      LinearGradient(
        colors: [brand, Color(red: 0.45, green: 0.08, blue: 0.3)],
        startPoint: .topLeading, endPoint: .bottomTrailing)
    }
    .widgetURL(URL(string: entry.day?.name.isEmpty == true ? "workoutapp://" : "workoutapp://start"))
  }
}

struct TodayWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "Today", provider: TodayProvider()) { entry in
      TodayView(entry: entry)
    }
    .configurationDisplayName("Today's workout")
    .description("Shows what is planned and starts it.")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}
