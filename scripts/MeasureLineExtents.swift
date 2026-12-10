// Measures the line extent of a font: the top of the tallest of Å Ä Ö É plus the bottom of the
// deepest of g j p q y, as a share of the point size. A role's line height is that extent plus the
// gap in the tokens ($extensions["design.judarn"].lineExtent). It runs on macOS, and on an iOS
// simulator to measure the system fonts iOS ships.
//
//   swift scripts/MeasureLineExtents.swift sf            the system font
//   swift scripts/MeasureLineExtents.swift sfmono        the monospaced system font
//   swift scripts/MeasureLineExtents.swift newyork       the system serif design
//   swift scripts/MeasureLineExtents.swift sfrounded     the system rounded design
//   swift scripts/MeasureLineExtents.swift name Menlo    an installed family
//   swift scripts/MeasureLineExtents.swift file a.ttf …  font files (ttf, otf, ttc, woff2)
//
// On a booted simulator (sf, sfmono, newyork and sfrounded):
//
//   xcrun -sdk iphonesimulator swiftc -target arm64-apple-ios26.0-simulator \
//       scripts/MeasureLineExtents.swift -o /tmp/measure-extents
//   xcrun simctl spawn booted /tmp/measure-extents sf
//
// Every face is measured at every whole size from 6 to 200 pt: a variable font at each weight a
// role uses (400, 500, 800, 900) with width, italic and slant at the font's default, an installed
// family in each of its upright faces. Italic faces are skipped. The output is JSON. `entry` is what a font takes in the tokens
// ($extensions["design.judarn"].lineExtent in tokens/judarn-tokens.json, with a `label`, a
// `match` list and a `note` added): the x-height share, which an adjusted web face needs, and
// the largest extent per role weight in bands of sizes. `sizes` holds every face at every size.

import CoreText
#if canImport(AppKit)
import AppKit
typealias SystemFont = NSFont
typealias SystemFontDescriptor = NSFontDescriptor
#else
import UIKit
typealias SystemFont = UIFont
typealias SystemFontDescriptor = UIFontDescriptor
#endif

let sizes = Array(6...200).map { CGFloat($0) }
let roleWeights: [(css: Int, system: SystemFont.Weight)] = [(400, .regular), (500, .medium), (800, .heavy), (900, .black)]
let topLetters = "ÅÄÖÉ"
let bottomLetters = "gjpqy"
let weightAxis = 0x77676874 // 'wght'
/// Axes a role never varies: width ('wdth'), italic ('ital') and slant ('slnt') are held at the font's default.
let uprightAxes = [0x77647468, 0x6974616C, 0x736C6E74]

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data("MeasureLineExtents: \(message)\n".utf8))
    exit(1)
}

func bounds(_ font: CTFont, _ text: String) -> CGRect {
    var chars = Array(text.utf16)
    var glyphs = [CGGlyph](repeating: 0, count: chars.count)
    guard CTFontGetGlyphsForCharacters(font, &chars, &glyphs, chars.count) else {
        fail("\(CTFontCopyPostScriptName(font)) lacks one of \(text)")
    }
    var rects = [CGRect](repeating: .zero, count: glyphs.count)
    CTFontGetBoundingRectsForGlyphs(font, .horizontal, glyphs, &rects, glyphs.count)
    return rects.reduce(CGRect.null) { $0.union($1) }
}

struct Face {
    let label: String
    /// The CSS weight the face is drawn for.
    let weight: Int
    /// The face at a point size.
    let at: (CGFloat) -> CTFont
}

func variationAxes(_ font: CTFont) -> [Int: (min: Double, max: Double, base: Double)] {
    guard let axes = CTFontCopyVariationAxes(font) as? [[String: Any]] else { return [:] }
    var result: [Int: (Double, Double, Double)] = [:]
    for axis in axes {
        guard let id = axis[kCTFontVariationAxisIdentifierKey as String] as? Int,
              let low = axis[kCTFontVariationAxisMinimumValueKey as String] as? Double,
              let high = axis[kCTFontVariationAxisMaximumValueKey as String] as? Double,
              let base = axis[kCTFontVariationAxisDefaultValueKey as String] as? Double else { continue }
        result[id] = (low, high, base)
    }
    return result
}

/// `usWeightClass` from the OS/2 table.
func weightClass(_ font: CTFont) -> Int {
    guard let table = CTFontCopyTable(font, CTFontTableTag(kCTFontTableOS2), []) as Data?, table.count >= 6 else {
        fail("\(CTFontCopyPostScriptName(font)) has no OS/2 table")
    }
    return Int(table[table.startIndex + 4]) << 8 | Int(table[table.startIndex + 5])
}

/// A face from a font descriptor; a variable font yields one face per role weight it covers.
func faces(_ descriptor: CTFontDescriptor, label: String) -> [Face] {
    let probe = CTFontCreateWithFontDescriptor(descriptor, 12, nil)
    let name = CTFontCopyPostScriptName(probe) as String
    let axes = variationAxes(probe)
    if let range = axes[weightAxis] {
        return roleWeights.filter { Double($0.css) >= range.min && Double($0.css) <= range.max }.map { weight in
            // A file lists a descriptor per named instance, condensed ones too, so the other axes are set back.
            var varied = CTFontDescriptorCreateCopyWithVariation(descriptor, weightAxis as CFNumber, CGFloat(weight.css))
            for axis in uprightAxes {
                guard let base = axes[axis]?.base else { continue }
                varied = CTFontDescriptorCreateCopyWithVariation(varied, axis as CFNumber, CGFloat(base))
            }
            return Face(label: "\(label) \(weight.css)", weight: weight.css) { CTFontCreateWithFontDescriptor(varied, $0, nil) }
        }
    }
    return [Face(label: "\(label) (\(name))", weight: weightClass(probe)) { CTFontCreateWithFontDescriptor(descriptor, $0, nil) }]
}

/// The weight a host draws for a role weight a family lacks, as CSS font matching picks it.
func matching(_ wanted: Int, in available: [Int]) -> Int {
    let all = Set(available).sorted()
    if (400...500).contains(wanted) {
        if let up = all.first(where: { $0 >= wanted && $0 <= 500 }) { return up }
        if let down = all.last(where: { $0 < wanted }) { return down }
        return all.first(where: { $0 > 500 })!
    }
    return all.first(where: { $0 >= wanted }) ?? all.last!
}

/// The system font in another of its designs, at each role weight.
func designFaces(_ design: SystemFontDescriptor.SystemDesign) -> [Face] {
    roleWeights.map { weight in
        Face(label: "\(weight.css)", weight: weight.css) { size in
            guard let descriptor = SystemFont.systemFont(ofSize: size, weight: weight.system).fontDescriptor.withDesign(design) else {
                fail("no \(design.rawValue) design")
            }
            #if canImport(AppKit)
            guard let font = NSFont(descriptor: descriptor, size: size) else { fail("no \(design.rawValue) design") }
            #else
            let font = UIFont(descriptor: descriptor, size: size)
            #endif
            return font as CTFont
        }
    }
}

/// Band starts for a font whose design changes with size; equal neighbouring bands merge.
let bandStarts = [6, 20, 24, 28, 48, 96]

func isItalic(_ descriptor: CTFontDescriptor) -> Bool {
    CTFontGetSymbolicTraits(CTFontCreateWithFontDescriptor(descriptor, 12, nil)).contains(.traitItalic)
}

/// Up to the next ten-thousandth, so a stored extent never falls short of the glyphs.
func rounded(_ value: CGFloat) -> CGFloat {
    (value * 10000 - 1e-6).rounded(.up) / 10000
}

let arguments = Array(CommandLine.arguments.dropFirst())
guard let mode = arguments.first else { fail("name a mode: sf, sfmono, newyork, sfrounded, name <family>, file <path>…") }

var measured: [Face] = []
var title = mode
switch mode {
case "sf":
    title = "SF Pro"
    measured = roleWeights.map { weight in
        Face(label: "\(weight.css)", weight: weight.css) { SystemFont.systemFont(ofSize: $0, weight: weight.system) as CTFont }
    }
case "sfmono":
    title = "SF Mono"
    measured = roleWeights.map { weight in
        Face(label: "\(weight.css)", weight: weight.css) { SystemFont.monospacedSystemFont(ofSize: $0, weight: weight.system) as CTFont }
    }
case "newyork":
    title = "New York"
    measured = designFaces(.serif)
case "sfrounded":
    title = "SF Pro Rounded"
    measured = designFaces(.rounded)
case "name":
    guard arguments.count > 1 else { fail("name needs a family") }
    title = arguments[1]
    let query = CTFontDescriptorCreateWithAttributes([kCTFontFamilyNameAttribute: title] as CFDictionary)
    let mandatory = Set([kCTFontFamilyNameAttribute as String]) as CFSet
    let matches = (CTFontDescriptorCreateMatchingFontDescriptors(query, mandatory) as? [CTFontDescriptor]) ?? []
    guard !matches.isEmpty else { fail("no installed family \(title)") }
    measured = matches.filter { !isItalic($0) }.flatMap { faces($0, label: title) }
case "file":
    guard arguments.count > 1 else { fail("file needs at least one path") }
    for path in arguments.dropFirst() {
        guard let data = FileManager.default.contents(atPath: path) else { fail("cannot read \(path)") }
        let descriptors = (CTFontManagerCreateFontDescriptorsFromData(data as CFData) as? [CTFontDescriptor]) ?? []
        guard !descriptors.isEmpty else { fail("CoreText cannot load \(path)") }
        measured += descriptors.filter { !isItalic($0) }.flatMap { faces($0, label: (path as NSString).lastPathComponent) }
    }
    title = (arguments[1] as NSString).lastPathComponent
default:
    fail("unknown mode \(mode)")
}
// The named instances of a variable font come to the same faces once their axes are set.
var labels = Set<String>()
measured = measured.filter { labels.insert($0.label).inserted }
guard !measured.isEmpty else { fail("no upright face to measure") }

var perSize: [[String: Any]] = []
/// The largest extent per role weight at every size, drawn by the face a host picks for that weight.
var byWeight: [Int: [Int: CGFloat]] = [:]
for size in sizes {
    var worst: CGFloat = 0
    var byFace: [String: CGFloat] = [:]
    var ofWeight: [Int: CGFloat] = [:]
    for face in measured {
        let font = face.at(size)
        let extent = bounds(font, topLetters).maxY / size - bounds(font, bottomLetters).minY / size
        byFace[face.label] = rounded(extent)
        ofWeight[face.weight] = max(ofWeight[face.weight] ?? 0, extent)
        worst = max(worst, extent)
    }
    for role in roleWeights {
        byWeight[Int(size), default: [:]][role.css] = ofWeight[matching(role.css, in: Array(ofWeight.keys))]
    }
    perSize.append(["size": Int(size), "extent": rounded(worst), "faces": byFace])
}

/// A band of sizes holds the loosest extent measured anywhere in it.
var bands: [(from: Int, values: [Int: CGFloat])] = []
for (index, start) in bandStarts.enumerated() {
    let end = index + 1 < bandStarts.count ? bandStarts[index + 1] : Int(sizes.last!) + 1
    var values: [Int: CGFloat] = [:]
    for size in start..<end {
        for role in roleWeights { values[role.css] = max(values[role.css] ?? 0, rounded(byWeight[size]![role.css]!)) }
    }
    if bands.last?.values != values { bands.append((start, values)) }
}

let xHeight = CTFontGetXHeight(measured.min { abs($0.weight - 400) < abs($1.weight - 400) }!.at(16)) / 16
let entry: [String: Any] = [
    "xHeight": rounded(xHeight),
    "bands": bands.map { band in
        var item: [String: Any] = ["from": band.from]
        for (weight, value) in band.values { item[String(weight)] = value }
        return item
    },
]

let output: [String: Any] = ["font": title, "faces": measured.map(\.label), "entry": entry, "sizes": perSize]
let data = try JSONSerialization.data(withJSONObject: output, options: [.prettyPrinted, .sortedKeys])
FileHandle.standardOutput.write(data)
print()
