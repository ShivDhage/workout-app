import ActivityKit
import SwiftUI
import WidgetKit

/// Counts down to the end of the rest by itself. Shows "Go" once iOS marks the state as stale.
struct RestTime: View {
  let state: WorkoutActivityAttributes.ContentState
  let over: Bool

  var body: some View {
    if let start = state.restStart, let end = state.restEnd, end > start, !over {
      Text(
        timerInterval: Date(timeIntervalSince1970: start)...Date(timeIntervalSince1970: end),
        countsDown: true
      )
      .monospacedDigit()
      .multilineTextAlignment(.trailing)
    } else {
      Text("Go")
    }
  }
}

struct WorkoutLockScreen: View {
  let context: ActivityViewContext<WorkoutActivityAttributes>

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack(alignment: .center, spacing: 12) {
        VStack(alignment: .leading, spacing: 2) {
          Text(context.attributes.workout)
            .font(.caption.weight(.semibold))
            .foregroundStyle(.white.opacity(0.7))
          Text(context.state.title)
            .font(.headline)
            .foregroundStyle(.white)
            .lineLimit(1)
          Text(context.state.detail)
            .font(.subheadline)
            .foregroundStyle(.white.opacity(0.8))
            .lineLimit(1)
        }
        Spacer(minLength: 8)
        RestTime(state: context.state, over: context.isStale)
          .font(.system(size: 40, weight: .bold, design: .rounded))
          .foregroundStyle(.white)
          .frame(maxWidth: 120, alignment: .trailing)
      }
      ProgressView(value: Double(context.state.done), total: Double(max(context.state.total, 1)))
        .tint(brand)
        .accessibilityLabel("\(context.state.done) of \(context.state.total) sets done")
    }
    .padding(16)
  }
}

struct WorkoutLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: WorkoutActivityAttributes.self) { context in
      WorkoutLockScreen(context: context)
        .activityBackgroundTint(Color.black.opacity(0.75))
        .activitySystemActionForegroundColor(.white)
        .widgetURL(URL(string: "workoutapp://session"))
    } dynamicIsland: { context in
      DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          VStack(alignment: .leading, spacing: 2) {
            Text(context.state.title).font(.headline).lineLimit(1)
            Text(context.state.detail).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
          }
        }
        DynamicIslandExpandedRegion(.trailing) {
          RestTime(state: context.state, over: context.isStale)
            .font(.system(size: 30, weight: .bold, design: .rounded))
            .frame(maxWidth: 90, alignment: .trailing)
        }
        DynamicIslandExpandedRegion(.bottom) {
          ProgressView(value: Double(context.state.done), total: Double(max(context.state.total, 1)))
            .tint(brand)
        }
      } compactLeading: {
        Image(systemName: "dumbbell.fill").foregroundStyle(brand)
      } compactTrailing: {
        RestTime(state: context.state, over: context.isStale)
          .font(.caption.weight(.semibold))
          .frame(maxWidth: 44)
      } minimal: {
        Image(systemName: "dumbbell.fill").foregroundStyle(brand)
      }
      .widgetURL(URL(string: "workoutapp://session"))
    }
  }
}
