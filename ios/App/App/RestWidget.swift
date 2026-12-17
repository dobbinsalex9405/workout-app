import SwiftUI
import ActivityKit
import WidgetKit

private let ice = Color(red:0.37,green:0.76,blue:1)
private let ember = Color(red:1,green:0.59,blue:0.27)
private typealias Context = ActivityViewContext<RestAttributes>

private struct ClockFace: View {
    let c: Context
    var body: some View {
        if c.isStale || c.state.end <= Date() {
            Image(systemName:"checkmark.circle.fill").foregroundStyle(ember)
        } else {
            Text(timerInterval:Date(timeIntervalSince1970:c.state.last/1000)...c.state.end, countsDown:true)
                .monospacedDigit().foregroundStyle(ice).multilineTextAlignment(.trailing)
        }
    }
}

private struct Controls: View {
    let c: Context
    @available(iOS 17.0, *)
    func action(_ key:String, _ icon:String) -> some View {
        Button(intent:AdjustRest(c.attributes.token,c.state.last,key)) {
            Image(systemName:icon).font(.system(size:14,weight:.bold)).frame(width:32,height:42)
        }.buttonStyle(.plain)
    }
    var body: some View {
        if #available(iOS 17.0,*), c.attributes.canLog {
            HStack(spacing:5) {
                HStack(spacing:0) {
                    action("w-","minus")
                    Text("\(c.state.weight.formatted(.number.precision(.fractionLength(0...2)))) \(c.attributes.unit)")
                    action("w+","plus")
                }.frame(maxWidth:.infinity).background(.white.opacity(0.1), in:RoundedRectangle(cornerRadius:12))
                HStack(spacing:0) {
                    action("r-","minus")
                    Text("×\(c.state.reps)")
                    action("r+","plus")
                }.background(.white.opacity(0.1), in:RoundedRectangle(cornerRadius:12))
                Button(intent:AdjustRest(c.attributes.token,c.state.last,"log")) {
                    Text(c.attributes.log).padding(.horizontal,9).frame(minWidth:46,minHeight:42)
                        .background(ice, in:RoundedRectangle(cornerRadius:12)).foregroundStyle(.black)
                }.buttonStyle(.plain)
            }.font(.subheadline.bold()).lineLimit(1).minimumScaleFactor(0.65)
        }
    }
}

@main
struct RestWidget: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for:RestAttributes.self) { c in
            VStack(spacing:9) {
                HStack {
                    VStack(alignment:.leading,spacing:3) {
                        Text("MYOFORGE   /   \(c.isStale ? c.attributes.done : c.attributes.rest)")
                            .font(.caption.bold()).italic().foregroundStyle(ice)
                        Text(c.attributes.label + "  ·  #" + String(c.state.count+1)).font(.headline).lineLimit(1)
                    }
                    Spacer()
                    ClockFace(c:c).font(.title.bold()).frame(width:92)
                }
                if !c.isStale {
                    ProgressView(timerInterval:Date(timeIntervalSince1970:c.state.last/1000)...c.state.end,countsDown:true)
                        .labelsHidden().tint(ember)
                }
                Controls(c:c)
            }.padding(14).foregroundStyle(.white).activityBackgroundTint(Color(red:0.06,green:0.08,blue:0.11))
        } dynamicIsland: { c in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text(c.attributes.label).font(.headline).lineLimit(1)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    ClockFace(c:c).font(.title2.bold()).frame(width:86)
                }
                DynamicIslandExpandedRegion(.bottom) { Controls(c:c) }
            } compactLeading: {
                Image(systemName:"dumbbell.fill").foregroundStyle(ice)
            } compactTrailing: {
                ClockFace(c:c).frame(width:48).font(.caption.bold())
            } minimal: {
                Image(systemName:c.isStale ? "checkmark":"timer").foregroundStyle(ice)
            }
        }
    }
}
