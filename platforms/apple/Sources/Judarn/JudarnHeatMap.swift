import SwiftUI

/// SwiftUI calendar heat map: days shaded by how much they hold, in five levels from the accent.
///
/// Level 0 is a well, and any value above 0 takes at least the first of four shades. Each shade sets its own lightness,
/// so a day's number and figure stay readable on it whatever the accent, in light, dark and Increase Contrast.
/// A shade is never the only cue: `.months` draws the value under the day's number, and VoiceOver hears each day's date and
/// `describe`. Show the picked day's details beside the map, in a ``JudarnStatusLine``.
///
///     JudarnHeatMap("Training days", days: start...end, selection: $day) { date in
///         counts[date] ?? 0
///     } describe: { count, _ in
///         String(localized: "\(count, format: .number) workouts")
///     }
///
/// Weeks start on the day the environment's calendar starts them. With a keyboard the map is one stop, and the arrow keys,
/// Home and End move the picked day.
public struct JudarnHeatMap: View {
    public enum Layout: Sendable {
        /// A grid per month, with each day's number and figure in a cell of the touch height.
        case months
        /// One narrow column per week, which scrolls sideways and opens at the latest week. It draws no figures, and its
        /// days are smaller than the touch floor, so give the same days another way in, such as a list.
        case weeks
    }

    // Host has none: SwiftUI's calendars (`DatePicker`, `MultiDatePicker`) pick a date and can't shade a day.
    let label: String
    let days: ClosedRange<Date>
    let layout: Layout
    let maximum: Double?
    let selection: Binding<Date?>?
    let value: (Date) -> Double
    let figure: ((Double, Date) -> String?)?
    let describe: (Double, Date) -> String

    @Environment(\.calendar) private var environmentCalendar
    @Environment(\.locale) private var locale
    @Environment(\.judarnAccent) private var accent
    @Environment(\.judarnNeutrals) private var neutrals
    @Environment(\.judarnOnElevatedSurface) private var isOnElevatedSurface
    @Environment(\.self) private var environment
    /// A day that can be picked is 24 pt and one that only shows is 16 pt. Both grow with the text.
    @ScaledMetric(relativeTo: .caption2) private var pickedPitch = JudarnSpacing.space3
    @ScaledMetric(relativeTo: .caption2) private var shownPitch = JudarnSpacing.space2

    /// - Parameters:
    ///   - label: The spoken name of the map. It is not drawn.
    ///   - days: The first and last day. The time of day does not matter.
    ///   - maximum: The value that takes the strongest shade. Set it when two maps are compared; nil takes the highest value.
    ///   - selection: The picked day, at its start in the environment's calendar. Nil makes a map that only shows.
    ///   - value: A day's value, asked with the start of the day.
    ///   - figure: The text under a day's number in `.months`, or nil for none. Left out, it is the value when above 0.
    ///   - describe: What a value means in words, such as "2 workouts". VoiceOver reads it after the date.
    public init(
        _ label: String,
        days: ClosedRange<Date>,
        layout: Layout = .months,
        maximum: Double? = nil,
        selection: Binding<Date?>? = nil,
        value: @escaping (Date) -> Double,
        figure: ((Double, Date) -> String?)? = nil,
        describe: @escaping (Double, Date) -> String
    ) {
        self.label = label
        self.days = days
        self.layout = layout
        self.maximum = maximum
        self.selection = selection
        self.value = value
        self.figure = figure
        self.describe = describe
    }

    public var body: some View {
        let calendar = self.calendar
        let maximum = self.maximum ?? JudarnHeatDays.all(in: days, calendar: calendar).map(value).max() ?? 0
        let fills = Self.fills(accent: accent, well: JudarnTextField.fill(isOnElevatedSurface: isOnElevatedSurface, neutrals: neutrals), in: environment)
        Group {
            switch layout {
            case .months: months(calendar: calendar, maximum: maximum, fills: fills)
            case .weeks: weeks(calendar: calendar, maximum: maximum, fills: fills)
            }
        }
        .modifier(DayKeys(days: days, layout: layout, calendar: calendar, selection: selection))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(label)
    }

    private var calendar: Calendar {
        var calendar = environmentCalendar
        calendar.locale = locale
        calendar.firstWeekday = environmentCalendar.firstWeekday
        return calendar
    }

    // MARK: Months

    private func months(calendar: Calendar, maximum: Double, fills: [Color]) -> some View {
        // With a figure on any day, an empty day keeps the line too, so the day numbers of a row stay level.
        let hasFigures = JudarnHeatDays.all(in: days, calendar: calendar).contains { figureText(value($0), $0) != nil }
        return LazyVGrid(columns: [GridItem(.adaptive(minimum: 280, maximum: 480), spacing: JudarnSpacing.space4, alignment: .top)], alignment: .leading, spacing: JudarnSpacing.space4) {
            ForEach(JudarnHeatDays.months(in: days, calendar: calendar), id: \.first) { month in
                VStack(alignment: .leading, spacing: JudarnSpacing.space1) {
                    Text(Self.monthName(month.first, calendar: calendar, locale: locale))
                        .judarnH4()
                        .foregroundStyle(neutrals.ink100)
                        .accessibilityAddTraits(.isHeader)
                    Grid(horizontalSpacing: JudarnSpacing.ruleBold, verticalSpacing: JudarnSpacing.ruleBold) {
                        GridRow {
                            ForEach(JudarnHeatDays.weekdays(calendar: calendar), id: \.self) { weekday in
                                note(weekday).frame(maxWidth: .infinity)
                            }
                        }
                        .accessibilityHidden(true)
                        ForEach(month.weeks, id: \.self) { week in
                            GridRow {
                                ForEach(week.indices, id: \.self) { index in
                                    if let date = week[index] {
                                        day(date, calendar: calendar, maximum: maximum, fills: fills, hasFigures: hasFigures)
                                    } else {
                                        Color.clear.gridCellUnsizedAxes([.horizontal, .vertical])
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
        // Seven columns share a phone's width, so past this size a two-digit day no longer fits its own.
        // The long press that enlarges a tab bar's labels does the same here.
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
    }

    // MARK: Weeks

    private func weeks(calendar: Calendar, maximum: Double, fills: [Color]) -> some View {
        let pitch = selection == nil ? shownPitch : pickedPitch
        let weeks = JudarnHeatDays.weeks(in: days, calendar: calendar)
        let names = JudarnHeatDays.monthMarks(of: weeks, calendar: calendar)
        return VStack(alignment: .leading, spacing: JudarnSpacing.space1) {
            HStack(alignment: .bottom, spacing: JudarnSpacing.space1) {
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(JudarnHeatDays.weekdays(calendar: calendar), id: \.self) { note($0).frame(height: pitch) }
                }
                .accessibilityHidden(true)
                ScrollViewReader { scroller in
                    ScrollView(.horizontal) {
                        HStack(alignment: .bottom, spacing: 0) {
                            ForEach(weeks.indices, id: \.self) { index in
                                VStack(spacing: 0) {
                                    ForEach(weeks[index].indices, id: \.self) { row in
                                        if let date = weeks[index][row] {
                                            day(date, calendar: calendar, maximum: maximum, fills: fills)
                                        } else {
                                            Color.clear
                                        }
                                    }
                                    .frame(width: pitch, height: pitch)
                                }
                                .padding(.top, pitch)
                                // The name is wider than its column, so it lies over the columns after it.
                                .overlay(alignment: .topLeading) {
                                    if let first = names[index] {
                                        note(Self.monthShortName(first, calendar: calendar, locale: locale))
                                            .fixedSize()
                                            .frame(height: pitch)
                                            .accessibilityHidden(true)
                                    }
                                }
                                .id(Self.weekID(index))
                            }
                        }
                    }
                    .defaultScrollAnchor(.trailing)
                    .scrollBounceBehavior(.basedOnSize, axes: .horizontal)
                    .onChange(of: selection?.wrappedValue) { _, picked in
                        guard let picked, let week = weeks.firstIndex(where: { $0.contains(calendar.startOfDay(for: picked)) }) else { return }
                        scroller.scrollTo(Self.weekID(week))
                    }
                }
            }
            JudarnHeatLegend(fills: fills, side: shownPitch - JudarnSpacing.ruleBold)
                .accessibilityHidden(true)
        }
    }

    /// A column's name for the scroll view, which a day's row number must not match.
    private static func weekID(_ index: Int) -> String { "week \(index)" }

    // MARK: A day

    @ViewBuilder private func day(_ date: Date, calendar: Calendar, maximum: Double, fills: [Color], hasFigures: Bool = false) -> some View {
        let value = value(date)
        let isPicked = selection?.wrappedValue.map { calendar.isDate($0, inSameDayAs: date) } ?? false
        let face = face(date, value: value, calendar: calendar, hasFigures: hasFigures)
            .background(fills[Self.level(value, maximum: maximum)], in: Self.shape)
            .overlay { if isPicked { Self.shape.strokeBorder(neutrals.ink100, lineWidth: JudarnSpacing.ruleBold) } }
            .padding(layout == .weeks ? JudarnSpacing.ruleBold / 2 : 0)
            .contentShape(Rectangle())
        Group {
            if let selection {
                Button { selection.wrappedValue = date } label: { face }
                    .buttonStyle(.plain)
                    // The map takes the keyboard as a whole, or Tab would stop at every day.
                    .focusable(false)
                    .accessibilityAddTraits(isPicked ? .isSelected : [])
            } else {
                face.accessibilityElement(children: .ignore)
            }
        }
        .accessibilityLabel(Self.dayName(date, calendar: calendar, locale: locale))
        .accessibilityValue(describe(value, date))
    }

    @ViewBuilder private func face(_ date: Date, value: Double, calendar: Calendar, hasFigures: Bool) -> some View {
        switch layout {
        case .weeks:
            Color.clear
        case .months:
            let figure = figureText(value, date)
            let number = calendar.component(.day, from: date).formatted(.number.locale(locale))
            VStack(spacing: 0) {
                Text(number)
                    .modifier(JudarnTypographyStyle.small.typographyModifier.sansFace())
                if hasFigures {
                    Text(figure ?? " ")
                        .modifier(JudarnTypographyStyle.micro.typographyModifier.casing(.asWritten))
                        .fontWeight(.bold)
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                }
            }
            .monospacedDigit()
            .foregroundStyle(neutrals.ink100)
            .padding(.vertical, JudarnSpacing.ruleBold)
            .frame(maxWidth: .infinity, minHeight: JudarnSpacing.spaceTouch, maxHeight: .infinity)
            .accessibilityShowsLargeContentViewer {
                Text(verbatim: [number, figure].compactMap(\.self).joined(separator: "\n"))
            }
        }
    }

    private func figureText(_ value: Double, _ date: Date) -> String? {
        if let figure { return figure(value, date) }
        return value > 0 ? value.formatted(.number.grouping(.never).locale(locale)) : nil
    }

    private func note(_ text: String) -> some View { JudarnHeatNote(text: text) }

    static let shape = RoundedRectangle(cornerRadius: JudarnRadius.subtle, style: .continuous)

    // MARK: Names

    private static func style(_ calendar: Calendar, _ locale: Locale) -> Date.FormatStyle {
        Date.FormatStyle(locale: locale, calendar: calendar, timeZone: calendar.timeZone)
    }

    static func dayName(_ date: Date, calendar: Calendar, locale: Locale) -> String {
        date.formatted(style(calendar, locale).weekday(.wide).day().month(.wide).year())
    }

    /// "February 2027". A heading starts with a capital also where the language writes months without one.
    static func monthName(_ date: Date, calendar: Calendar, locale: Locale) -> String {
        let name = date.formatted(style(calendar, locale).month(.wide).year())
        return name.prefix(1).uppercased(with: locale) + name.dropFirst()
    }

    /// "Feb", without the dot some languages put after it, because the name stands alone over its weeks.
    static func monthShortName(_ date: Date, calendar: Calendar, locale: Locale) -> String {
        let name = date.formatted(style(calendar, locale).month(.abbreviated))
        return name.hasSuffix(".") ? String(name.dropLast()) : name
    }

    // MARK: Levels

    /// 0 for nothing, else the quarter of the maximum the value reaches, so any value above 0 shows.
    static func level(_ value: Double, maximum: Double) -> Int {
        guard value > 0 else { return 0 }
        guard maximum > 0 else { return 4 }
        return Int(min(4, (value / maximum * 4).rounded(.up)))
    }

    /// The steps of `heatSteps` in `tokens/color-roles.json`; `scripts/compile-tokens.ts` fails when the two differ.
    enum Steps {
        static let light: [Double] = [0.9, 0.81, 0.72, 0.63]
        static let lightHighContrast: [Double] = [0.9, 0.83, 0.76, 0.695]
        static let dark: [Double] = [0.33, 0.4, 0.47, 0.535]
        static let darkHighContrast: [Double] = [0.27, 0.325, 0.38, 0.435]
        static let chroma: [Double] = [0.04, 0.07, 0.09, 0.11]

        static func lightness(isDark: Bool, isHighContrast: Bool) -> [Double] {
            switch (isDark, isHighContrast) {
            case (false, false): light
            case (false, true): lightHighContrast
            case (true, false): dark
            case (true, true): darkHighContrast
            }
        }
    }

    /// The fill of each level, 0 to 4: the well, then the accent's hue at each step's lightness.
    static func fills(accent: Color, well: Color, in environment: EnvironmentValues) -> [Color] {
        let resolved = accent.resolve(in: environment)
        let lab = OKLab(linearRed: Double(resolved.linearRed), green: Double(resolved.linearGreen), blue: Double(resolved.linearBlue))
        let isHighContrast = environment.colorSchemeContrast == .increased
        return [well] + shades(chroma: hypot(lab.a, lab.b), hue: atan2(lab.b, lab.a) * 180 / .pi, isDark: environment.colorScheme == .dark, isHighContrast: isHighContrast)
    }

    /// Steps 1 to 4 of a hue. The chroma is reduced until the color fits sRGB, because a screen that cuts off the channels
    /// it can't show draws a dark teal too light for `ink100`.
    static func shades(chroma: Double, hue: Double, isDark: Bool, isHighContrast: Bool) -> [Color] {
        zip(Steps.lightness(isDark: isDark, isHighContrast: isHighContrast), Steps.chroma).map { lightness, ceiling in
            Color(oklchL: lightness, c: min(chroma, ceiling), h: hue)
        }
    }

    /// One stop for the keyboard, where the arrow keys, Home and End move the picked day.
    private struct DayKeys: ViewModifier {
        let days: ClosedRange<Date>
        let layout: Layout
        let calendar: Calendar
        let selection: Binding<Date?>?

        func body(content: Content) -> some View {
            if let selection {
                content
                    .focusable(interactions: .activate)
                    .onKeyPress(keys: [.leftArrow, .rightArrow, .upArrow, .downArrow, .home, .end]) { press in
                        guard press.modifiers.isDisjoint(with: [.command, .option, .control]) else { return .ignored }
                        if let next = JudarnHeatDays.pick(after: press.key, from: selection.wrappedValue, in: days, layout: layout, calendar: calendar) {
                            selection.wrappedValue = next
                        }
                        return .handled
                    }
            } else {
                content
            }
        }
    }
}

/// A weekday, a month or an end of the legend, in the smallest type.
private struct JudarnHeatNote: View {
    let text: String
    @Environment(\.judarnNeutrals) private var neutrals

    var body: some View {
        Text(text)
            .modifier(JudarnTypographyStyle.micro.typographyModifier.casing(.asWritten))
            .foregroundStyle(neutrals.ink60)
            .lineLimit(1)
    }
}

/// The shades from less to more, on one line, or with the words under the squares where large text needs the width.
struct JudarnHeatLegend: View {
    let fills: [Color]
    let side: CGFloat
    @Environment(\.locale) private var locale

    var body: some View {
        let less = JudarnHeatNote(text: JudarnStrings.less(locale: locale))
        let more = JudarnHeatNote(text: JudarnStrings.more(locale: locale))
        let squares = HStack(spacing: JudarnSpacing.spaceHalf) {
            ForEach(fills.indices, id: \.self) { level in
                JudarnHeatMap.shape.fill(fills[level]).frame(width: side, height: side)
            }
        }
        ViewThatFits(in: .horizontal) {
            HStack(spacing: JudarnSpacing.spaceHalf) { less; squares; more }
            VStack(alignment: .leading, spacing: JudarnSpacing.spaceHalf) {
                squares
                HStack(spacing: JudarnSpacing.space1) { less; Spacer(minLength: 0); more }
            }
            .fixedSize(horizontal: true, vertical: false)
        }
    }
}

/// The days, weeks and months of a heat map. A day is its start in the calendar, and one outside the period is nil.
enum JudarnHeatDays {
    struct Month {
        let first: Date
        let weeks: [[Date?]]
    }

    static func all(in days: ClosedRange<Date>, calendar: Calendar) -> [Date] {
        weeks(in: days, calendar: calendar).joined().compactMap(\.self)
    }

    static func weeks(in days: ClosedRange<Date>, calendar: Calendar) -> [[Date?]] {
        let first = calendar.startOfDay(for: days.lowerBound)
        let last = calendar.startOfDay(for: days.upperBound)
        let offset = (calendar.component(.weekday, from: first) - calendar.firstWeekday + 7) % 7
        var weeks: [[Date?]] = []
        // Days are added to one fixed day, because a day after a clock change is not 24 hours later.
        for start in stride(from: -offset, through: (calendar.dateComponents([.day], from: first, to: last).day ?? 0), by: 7) {
            weeks.append((start..<start + 7).map { index in
                guard index >= 0, let date = calendar.date(byAdding: .day, value: index, to: first).map(calendar.startOfDay), date <= last else { return nil }
                return date
            })
        }
        return weeks
    }

    static func months(in days: ClosedRange<Date>, calendar: Calendar) -> [Month] {
        let period = calendar.startOfDay(for: days.lowerBound)...calendar.startOfDay(for: days.upperBound)
        var months: [Month] = []
        var month = calendar.dateInterval(of: .month, for: period.lowerBound)
        while let interval = month, interval.start <= period.upperBound {
            guard let last = calendar.date(byAdding: .day, value: -1, to: interval.end) else { break }
            let weeks = weeks(in: interval.start...last, calendar: calendar).map { week in
                week.map { date in date.flatMap { period.contains($0) ? $0 : nil } }
            }
            months.append(Month(first: interval.start, weeks: weeks))
            month = calendar.dateInterval(of: .month, for: interval.end)
        }
        return months
    }

    /// The short weekday names from the first day of the week.
    static func weekdays(calendar: Calendar) -> [String] {
        let names = calendar.shortStandaloneWeekdaySymbols
        return (0..<7).map { names[($0 + calendar.firstWeekday - 1) % 7] }
    }

    /// For each week, a day of the month whose name stands over it, or nil. A stretch of one or two weeks goes unnamed, because the
    /// next name would lie on top of it.
    static func monthMarks(of weeks: [[Date?]], calendar: Calendar) -> [Date?] {
        let firsts = weeks.map { $0.compactMap(\.self).first }
        let starts = firsts.indices.filter { index in
            guard index > 0, let day = firsts[index], let before = firsts[index - 1] else { return index == 0 }
            return !calendar.isDate(day, equalTo: before, toGranularity: .month)
        }
        return firsts.indices.map { index in
            guard let position = starts.firstIndex(of: index) else { return nil }
            let end = position + 1 < starts.count ? starts[position + 1] : firsts.count
            return end - index > 2 ? firsts[index] : nil
        }
    }

    /// The day a key picks, or nil when the key moves nowhere inside the period. With no picked day in the period, any key
    /// picks the last one. Home and End stop at the period's own first and last day.
    static func pick(after key: KeyEquivalent, from picked: Date?, in days: ClosedRange<Date>, layout: JudarnHeatMap.Layout, calendar: Calendar) -> Date? {
        let period = calendar.startOfDay(for: days.lowerBound)...calendar.startOfDay(for: days.upperBound)
        guard let picked, period.contains(calendar.startOfDay(for: picked)) else { return period.upperBound }
        guard let next = day(after: key, from: picked, layout: layout, calendar: calendar) else { return nil }
        if key == .home || key == .end { return min(max(next, period.lowerBound), period.upperBound) }
        return period.contains(next) ? next : nil
    }

    /// The day a key moves to, or nil for a key that moves nowhere. A week runs across in `.months` and down in `.weeks`.
    static func day(after key: KeyEquivalent, from date: Date, layout: JudarnHeatMap.Layout, calendar: Calendar) -> Date? {
        let offset = (calendar.component(.weekday, from: date) - calendar.firstWeekday + 7) % 7
        let across = layout == .months ? 1 : 7
        let down = layout == .months ? 7 : 1
        let step: Int
        switch key {
        case .leftArrow: step = -across
        case .rightArrow: step = across
        case .upArrow: step = -down
        case .downArrow: step = down
        case .home: step = -offset
        case .end: step = 6 - offset
        default: return nil
        }
        return calendar.date(byAdding: .day, value: step, to: date).map(calendar.startOfDay)
    }
}
