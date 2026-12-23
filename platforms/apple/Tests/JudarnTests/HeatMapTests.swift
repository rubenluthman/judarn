import SwiftUI
import Testing
@testable import Judarn

@Suite("Judarn heat map")
@MainActor
struct HeatMapTests {
    private func calendar(firstWeekday: Int = 2, zone: String = "Europe/Stockholm") throws -> Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try #require(TimeZone(identifier: zone))
        calendar.firstWeekday = firstWeekday
        return calendar
    }

    private func day(_ text: String, _ calendar: Calendar) throws -> Date {
        let parts = text.split(separator: "-").compactMap { Int($0) }
        return try #require(calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2])))
    }

    private func names(_ weeks: [[Date?]], _ calendar: Calendar) -> [[Int?]] {
        weeks.map { $0.map { $0.map { calendar.component(.day, from: $0) } } }
    }

    @Test("Weeks are whole, start on the calendar's day, and hold each day once across a clock change")
    func weeks() throws {
        let monday = try calendar()
        let period = try day("2027-02-03", monday)...day("2027-02-08", monday)
        #expect(names(JudarnHeatDays.weeks(in: period, calendar: monday), monday) == [[nil, nil, 3, 4, 5, 6, 7], [8, nil, nil, nil, nil, nil, nil]])
        let sunday = try calendar(firstWeekday: 1)
        #expect(names(JudarnHeatDays.weeks(in: period, calendar: sunday), sunday) == [[nil, nil, nil, 3, 4, 5, 6], [7, 8, nil, nil, nil, nil, nil]])
        // Clocks change on 28 March and 31 October in Stockholm, and at midnight in Cairo.
        for zone in ["Europe/Stockholm", "Africa/Cairo"] {
            let local = try calendar(zone: zone)
            let days = try JudarnHeatDays.all(in: day("2027-01-01", local)...day("2027-12-31", local), calendar: local)
            #expect(days.count == 365 && Set(days).count == 365)
            #expect(days.allSatisfy { local.startOfDay(for: $0) == $0 })
        }
    }

    @Test("A month keeps its shape when the period holds only part of it")
    func months() throws {
        let calendar = try calendar()
        let months = try JudarnHeatDays.months(in: day("2026-12-30", calendar)...day("2027-01-02", calendar), calendar: calendar)
        #expect(months.map { calendar.component(.month, from: $0.first) } == [12, 1])
        #expect(months.map(\.weeks.count) == [5, 5])
        #expect(names(months[0].weeks, calendar).joined().compactMap(\.self) == [30, 31])
        #expect(names(months[1].weeks, calendar).joined().compactMap(\.self) == [1, 2])
    }

    @Test("A month's name stands over its first week, and a stretch too narrow for it goes unnamed")
    func monthMarks() throws {
        let calendar = try calendar()
        let weeks = try JudarnHeatDays.weeks(in: day("2027-01-25", calendar)...day("2027-03-28", calendar), calendar: calendar)
        let marks = JudarnHeatDays.monthMarks(of: weeks, calendar: calendar)
        #expect(marks.map { $0.map { calendar.component(.month, from: $0) } } == [nil, 2, nil, nil, nil, 3, nil, nil, nil])
    }

    @Test("Arrow keys, Home and End follow the layout")
    func keys() throws {
        let calendar = try calendar()
        let wednesday = try day("2027-02-10", calendar)
        func moved(_ key: KeyEquivalent, _ layout: JudarnHeatMap.Layout) -> Int? {
            JudarnHeatDays.day(after: key, from: wednesday, layout: layout, calendar: calendar).map { calendar.component(.day, from: $0) }
        }
        let keys: [KeyEquivalent] = [.leftArrow, .rightArrow, .upArrow, .downArrow, .home, .end, .space]
        #expect(keys.map { moved($0, .months) } == [9, 11, 3, 17, 8, 14, nil])
        #expect(keys.map { moved($0, .weeks) } == [3, 17, 9, 11, 8, 14, nil])
    }

    @Test("Any value above 0 shows, and the quarters of the maximum give the levels")
    func levels() {
        #expect([0, -1, .nan, 0.1, 1, 1.1, 2, 3, 4, 9].map { JudarnHeatMap.level($0, maximum: 4) } == [0, 0, 0, 1, 1, 2, 2, 3, 4, 4])
        #expect(JudarnHeatMap.level(1, maximum: 0) == 4)
    }

    @Test("A day's name is whole in both languages, and a month's name starts with a capital")
    func names() throws {
        let calendar = try calendar()
        let date = try day("2027-02-28", calendar)
        #expect(JudarnHeatMap.dayName(date, calendar: calendar, locale: Locale(identifier: "en_US")) == "Sunday, February 28, 2027")
        #expect(JudarnHeatMap.dayName(date, calendar: calendar, locale: Locale(identifier: "sv_SE")) == "söndag 28 februari 2027")
        #expect(JudarnHeatMap.monthName(date, calendar: calendar, locale: Locale(identifier: "sv_SE")) == "Februari 2027")
    }

    @Test("Ink holds its ratio on every shade of every accent")
    func inkOnShades() throws {
        let accents = stride(from: 0.0, to: 360, by: 15).map { Color(oklchL: 0.62, c: 0.22, h: $0) } + [.black, .white, .yellow]
        for isDark in [false, true] {
            var environment = EnvironmentValues()
            environment.colorScheme = isDark ? .dark : .light
            let ink = JudarnColors.ink100.resolve(in: environment)
            let inkLuminance = JudarnContrastVerifier.relativeLuminance(red: Double(ink.red), green: Double(ink.green), blue: Double(ink.blue))
            for accent in accents {
                let fills = JudarnHeatMap.fills(accent: accent, well: JudarnColors.surfaceRecessed, in: environment)
                #expect(fills.count == 5)
                let luminances = fills.map { fill in
                    let c = fill.resolve(in: environment)
                    let clamp = { (value: Float) in min(1, max(0, Double(value))) }
                    return JudarnContrastVerifier.relativeLuminance(red: clamp(c.red), green: clamp(c.green), blue: clamp(c.blue))
                }
                for luminance in luminances {
                    #expect(JudarnContrastVerifier.contrastRatio(luminance1: inkLuminance, luminance2: luminance) >= 4.5)
                }
                #expect(luminances == luminances.sorted(by: isDark ? (<) : (>)), "a higher level stands further from the page")
            }
        }
    }

    @Test("The map draws its days, its figures and the picked day")
    func render() throws {
        let calendar = try calendar()
        let days = try day("2027-02-01", calendar)...day("2027-02-28", calendar)
        let picked = try day("2027-02-10", calendar)
        func pixels(_ selection: Date?, value: Double, layout: JudarnHeatMap.Layout) throws -> Data {
            let map = JudarnHeatMap("Training", days: days, layout: layout, selection: .constant(selection)) { _ in value } describe: { value, _ in "\(value)" }
            let renderer = ImageRenderer(content: map.frame(width: 320).environment(\.calendar, calendar).environment(\.locale, Locale(identifier: "en")))
            return try #require(renderer.cgImage?.dataProvider?.data as Data?)
        }
        for layout in [JudarnHeatMap.Layout.months, .weeks] {
            let empty = try pixels(nil, value: 0, layout: layout)
            // ImageRenderer draws no scroll view, so the weeks layout shows only its frame there.
            guard layout == .months else { #expect(!empty.isEmpty); continue }
            #expect(try pixels(nil, value: 2, layout: layout) != empty)
            #expect(try pixels(picked, value: 0, layout: layout) != empty)
        }
    }

    @Test("The legend keeps both words whole where one line can't hold them")
    func legend() throws {
        func height(width: CGFloat) throws -> Int {
            let legend = JudarnHeatLegend(fills: [.gray, .red, .orange, .yellow, .green], side: 16).environment(\.locale, Locale(identifier: "sv"))
            return try #require(ImageRenderer(content: legend.frame(width: width)).cgImage?.height)
        }
        #expect(try height(width: 120) > height(width: 320))
    }
}
