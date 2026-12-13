#if os(macOS)
import Testing
import SwiftUI
import AppKit
@testable import Judarn

/// Writes before/after renders to the folder named by `JUDARN_SHOTS_DIR`. It does nothing when the variable is unset.
@Suite("Icon item and brand mark renders")
@MainActor
struct IconItemWidthShots {
    private let detail = "Snapshots keep your workouts, programs and settings safe if you lose this phone."

    private func shape(_ w: CGFloat, _ h: CGFloat) -> Image {
        Image(nsImage: NSImage(size: NSSize(width: w, height: h), flipped: false) { rect in
            NSColor.black.setFill(); NSBezierPath(roundedRect: rect, xRadius: h / 4, yRadius: h / 4).fill(); return true
        })
    }

    /// 0.8.69 with an accessory: the width never matters.
    private struct Before<A: View>: View {
        let title: String, detail: String, systemImage: String
        let accessory: A
        var body: some View {
            HStack(alignment: .firstTextBaseline, spacing: JudarnSpacing.space2) {
                Image(systemName: systemImage).font(.system(size: 20)).frame(width: 28)
                VStack(alignment: .leading, spacing: JudarnSpacing.spaceHalf) {
                    Text(title).judarnBody().fontWeight(.semibold)
                    Text(detail).judarnSmall().foregroundStyle(.secondary)
                }.fixedSize(horizontal: false, vertical: true).frame(maxWidth: .infinity, alignment: .leading)
                accessory
            }
        }
    }

    /// A ready card as it is hand-built: under 600 pt the sentence goes and the label drops under the lines.
    private struct ReadyCard: View {
        let width: CGFloat
        let mark: Image
        let sentence: String
        var body: some View {
            let narrow = width < 600
            let mic = Label("MacBook Pro Microphone", systemImage: "mic").judarnSmall().foregroundStyle(.secondary).lineLimit(1)
            HStack(alignment: .center, spacing: JudarnSpacing.space3) {
                mark.renderingMode(.template).resizable().aspectRatio(490 / 340, contentMode: .fit).frame(height: 30)
                VStack(alignment: .leading, spacing: JudarnSpacing.spaceHalf) {
                    Text("Ready to listen").font(.headline)
                    if !narrow { Text(sentence).judarnSmall().foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true) }
                    Text("Speech engine ready").judarnSmall()
                    Text("Notes engine ready").judarnSmall()
                    if narrow { mic.padding(.top, JudarnSpacing.spaceHalf) }
                }
                if narrow { Spacer(minLength: 0) } else { Spacer(minLength: JudarnSpacing.space2); mic }
            }
            .padding(.horizontal, 20).padding(.vertical, 16)
            .background(RoundedRectangle(cornerRadius: 12).fill(Color.gray.opacity(0.12)))
        }
    }

    private func write(_ view: some View, width: CGFloat, dark: Bool, to url: URL) {
        let framed = view.frame(width: width, alignment: .leading).padding(8)
            .background(dark ? Color.black : Color.white)
            .environment(\.colorScheme, dark ? .dark : .light)
            .foregroundStyle(dark ? Color.white : Color.black)
        let renderer = ImageRenderer(content: framed)
        renderer.scale = 2
        guard let tiff = renderer.nsImage?.tiffRepresentation, let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]) else { return }
        try? png.write(to: url)
    }

    @Test("Write the renders")
    func render() throws {
        guard let dir = ProcessInfo.processInfo.environment["JUDARN_SHOTS_DIR"] else { return }
        let folder = URL(fileURLWithPath: dir)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var rows: [(String, [(String, String)])] = []
        func cell(_ group: inout [(String, String)], _ label: String, _ file: String, _ view: some View, width: CGFloat, dark: Bool = false) {
            write(view, width: width, dark: dark, to: folder.appendingPathComponent(file))
            group.append((label, file))
        }
        let chevron = Image(systemName: "chevron.right")
        let button = Button("Import Key…") {}
        for (name, width) in [("phone 343", CGFloat(343)), ("slide-over 320", 320), ("mac 560", 560)] {
            var g: [(String, String)] = []
            cell(&g, "before, chevron", "chev-before-\(Int(width)).png", Before(title: "Key missing", detail: detail, systemImage: "key", accessory: chevron), width: width)
            cell(&g, "after, chevron", "chev-after-\(Int(width)).png", JudarnIconItem("Key missing", detail: detail, systemImage: "key") { chevron }, width: width)
            cell(&g, "before, button", "btn-before-\(Int(width)).png", Before(title: "Key missing", detail: detail, systemImage: "key", accessory: button), width: width)
            cell(&g, "after, button", "btn-after-\(Int(width)).png", JudarnIconItem("Key missing", detail: detail, systemImage: "key") { button }, width: width)
            rows.append(("Icon item, \(name), light", g))
        }
        var dark: [(String, String)] = []
        cell(&dark, "before, button", "btn-before-dark.png", Before(title: "Key missing", detail: detail, systemImage: "key", accessory: button), width: 343, dark: true)
        cell(&dark, "after, button", "btn-after-dark.png", JudarnIconItem("Key missing", detail: detail, systemImage: "key") { button }, width: 343, dark: true)
        rows.append(("Icon item, phone 343, dark", dark))
        let sentence = "The app listens on this Mac and writes your notes when you stop."
        let mark = shape(490, 340)
        for width in [CGFloat(480), 560, 600, 640, 800] {
            var g: [(String, String)] = []
            cell(&g, "before: hand-built card", "card-before-\(Int(width)).png", ReadyCard(width: width, mark: mark, sentence: sentence), width: width)
            let after = JudarnIconItem("Ready to listen", detail: sentence, icon: {
                Button {} label: { mark.renderingMode(.template).resizable().aspectRatio(490 / 340, contentMode: .fit).frame(height: 30) }.buttonStyle(.plain)
            }, content: {
                VStack(alignment: .leading, spacing: JudarnSpacing.spaceHalf) { Text("Speech engine ready").judarnSmall(); Text("Notes engine ready").judarnSmall() }
            }) { Label("MacBook Pro Microphone", systemImage: "mic").judarnSmall().foregroundStyle(JudarnNeutrals.judarn.ink60).lineLimit(1) }
                .padding(.horizontal, 20).padding(.vertical, 16)
                .background(RoundedRectangle(cornerRadius: 12).fill(Color.gray.opacity(0.12)))
            cell(&g, "after: JudarnIconItem", "card-after-\(Int(width)).png", after, width: width)
            rows.append(("Ready card, mac \(Int(width)), light", g))
        }
        var cardDark: [(String, String)] = []
        cell(&cardDark, "before", "card-before-dark.png", ReadyCard(width: 560, mark: mark, sentence: sentence), width: 560, dark: true)
        rows.append(("Ready card, mac 560, dark", cardDark))
        let wordmark = shape(400, 100)
        for column in [CGFloat(120), 200, 343] {
            var g: [(String, String)] = []
            cell(&g, "width form, maxWidth 200", "mark-width-\(Int(column)).png", JudarnBrandMark(wordmark, name: "Acme", maxWidth: 200).frame(width: column, alignment: .leading), width: column)
            cell(&g, "height form, 30", "mark-height-\(Int(column)).png", JudarnBrandMark(wordmark, name: "Acme", height: 30).frame(width: column, alignment: .leading), width: column)
            rows.append(("Brand mark in a \(Int(column)) pt column (4:1 image)", g))
        }
        var markDark: [(String, String)] = []
        cell(&markDark, "width form, maxWidth 200", "mark-width-dark.png", JudarnBrandMark(wordmark, name: "Acme", maxWidth: 200).frame(width: 343, alignment: .leading), width: 343, dark: true)
        rows.append(("Brand mark, 343 pt, dark", markDark))
        var html = "<!doctype html><meta charset=utf-8><title>judarn-w1</title><body style='font:14px system-ui;margin:24px'><h1>judarn-w1 renders (macOS ImageRenderer)</h1>"
        for (title, cells) in rows {
            html += "<h3>\(title)</h3><div style='display:flex;gap:16px;flex-wrap:wrap'>"
            for (label, file) in cells { html += "<figure style='margin:0'><figcaption>\(label)</figcaption><img src='\(file)' style='border:1px solid #ccc'></figure>" }
            html += "</div>"
        }
        try html.write(to: folder.appendingPathComponent("index.html"), atomically: true, encoding: .utf8)
    }
}
#endif

#if os(iOS)
import Testing
import SwiftUI
import UIKit
@testable import Judarn

/// Writes the iOS renders to the folder named by the test process's `JUDARN_SHOTS_DIR` (pass `TEST_RUNNER_JUDARN_SHOTS_DIR`
/// to `xcodebuild`). It does nothing when the variable is unset.
@Suite("Icon item iOS renders")
@MainActor
struct IconItemIOSShots {
    private let detail = "Snapshots keep your workouts, programs and settings safe if you lose this phone."

    /// 0.8.69: the width never matters, only the accessibility size.
    private struct Before<A: View>: View {
        let accessory: A
        let detail: String
        @Environment(\.dynamicTypeSize) private var typeSize
        @ScaledMetric(relativeTo: .body) private var iconSize: CGFloat = 20
        var body: some View {
            let stacks = typeSize.isAccessibilitySize
            let layout = stacks ? AnyLayout(VStackLayout(alignment: .leading, spacing: JudarnSpacing.spaceHalf)) : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: JudarnSpacing.space2))
            layout {
                Image(systemName: "key").font(.system(size: iconSize)).frame(width: stacks ? nil : iconSize + 8)
                VStack(alignment: .leading, spacing: JudarnSpacing.spaceHalf) {
                    Text("Key missing").judarnBody().fontWeight(.semibold)
                    Text(detail).judarnSmall().foregroundStyle(.secondary)
                }.fixedSize(horizontal: false, vertical: true).frame(maxWidth: .infinity, alignment: .leading)
                accessory.padding(.top, stacks ? 8 : 0)
            }
        }
    }

    private func write(_ view: some View, width: CGFloat, typeSize: DynamicTypeSize, to url: URL) {
        let framed = view.padding(8).frame(width: width + 16, alignment: .leading).background(Color.white)
            .environment(\.dynamicTypeSize, typeSize).environment(\.colorScheme, .light).foregroundStyle(Color.black)
        let renderer = ImageRenderer(content: framed.fixedSize(horizontal: false, vertical: true))
        renderer.scale = 2
        try? renderer.uiImage?.pngData()?.write(to: url)
    }

    @Test("Write the iOS renders")
    func render() throws {
        guard let dir = ProcessInfo.processInfo.environment["JUDARN_SHOTS_DIR"] else { return }
        let folder = URL(fileURLWithPath: dir)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var html = "<h2>iOS (ImageRenderer), light</h2>"
        let sizes: [(String, DynamicTypeSize)] = [("large", .large), ("xxxLarge", .xxxLarge), ("accessibility5", .accessibility5)]
        for width in [CGFloat(343), 408] {
            for (sizeName, size) in sizes {
                html += "<h3>\(Int(width)) pt, \(sizeName)</h3><div style='display:flex;gap:16px;flex-wrap:wrap'>"
                func cell<A: View>(_ name: String, _ accessory: A) {
                    let beforeFile = "ios-\(name)-before-\(Int(width))-\(sizeName).png", afterFile = "ios-\(name)-after-\(Int(width))-\(sizeName).png"
                    write(Before(accessory: accessory, detail: detail), width: width, typeSize: size, to: folder.appendingPathComponent(beforeFile))
                    write(JudarnIconItem("Key missing", detail: detail, systemImage: "key") { accessory }, width: width, typeSize: size, to: folder.appendingPathComponent(afterFile))
                    html += "<figure style='margin:0'><figcaption>\(name) before</figcaption><img src='\(beforeFile)' style='border:1px solid #ccc;width:\(Int(width)/2 + 8)px;height:auto'></figure><figure style='margin:0'><figcaption>\(name) after</figcaption><img src='\(afterFile)' style='border:1px solid #ccc;width:\(Int(width)/2 + 8)px;height:auto'></figure>"
                }
                cell("button", Button("Import Key…") {})
                cell("chevron", Image(systemName: "chevron.right"))
                cell("toggle", Toggle("", isOn: .constant(true)).labelsHidden())
                html += "</div>"
            }
        }
        try html.write(to: folder.appendingPathComponent("ios.html"), atomically: true, encoding: .utf8)
    }
}
#endif
